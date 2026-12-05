import { prisma } from "./prisma";
import { AppError } from "./errors";
import { assertAdminRole, assertPerm, type CurrentUser } from "./permissions";
import { writeAudit } from "./audit";
import { hashPassword } from "./auth";
import { parseBpsInteger, validatePassword } from "./parse";
import { removeStoredFile, storeMediaAsset } from "./files";
import { setSetting } from "./settings";
import { PAGE_SIZE } from "./site";
import { STARTER_TARGETS } from "./rebalance";

function assertCanChangeRoles(actor: CurrentUser) {
  assertAdminRole(actor, "Only an admin can change roles.");
  assertPerm(actor, "users.roles");
}

function assertCanDeleteUsers(actor: CurrentUser) {
  assertAdminRole(actor, "Only an admin can delete users.");
  assertPerm(actor, "users.delete");
}

export async function listUsers(actor: CurrentUser, query: string, page: number) {
  assertPerm(actor, "users.read");
  const q = query.trim();
  const where = q
    ? {
        OR: [{ name: { contains: q } }, { email: { contains: q } }, { householdName: { contains: q } }],
      }
    : {};
  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      include: { role: true, _count: { select: { portfolios: true } } },
      orderBy: { createdAt: "asc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function getManagedUser(actor: CurrentUser, id: string) {
  assertPerm(actor, "users.read");
  const user = await prisma.user.findUnique({ where: { id }, include: { role: true } });
  if (!user) throw new AppError("User not found.", "NOT_FOUND");
  return user;
}

export async function createManagedUser(
  actor: CurrentUser,
  input: { name: string; email: string; password: string; householdName: string; roleId: string; planKey: string },
) {
  assertPerm(actor, "users.write");
  const role = await prisma.role.findUnique({ where: { id: input.roleId } });
  if (!role) throw new AppError("Choose a role.");
  if (role.name !== "USER") assertCanChangeRoles(actor);
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const householdName = input.householdName.trim();
  if (name.length < 1 || name.length > 80) throw new AppError("Enter a name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError("Enter a valid email.");
  if (householdName.length > 120) throw new AppError("Household name must be 120 characters or fewer.");
  const passwordProblem = validatePassword(input.password);
  if (passwordProblem) throw new AppError(passwordProblem);
  const plan = await prisma.pricingPlan.findUnique({ where: { key: input.planKey } });
  if (!plan) throw new AppError("Choose a plan.");
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new AppError("That email is already registered.");
  const user = await prisma.user.create({
    data: {
      name,
      email,
      householdName,
      planKey: plan.key,
      roleId: role.id,
      passwordHash: await hashPassword(input.password),
      portfolios: {
        create: {
          name: householdName || "Household worksheet",
          note: "Created from the admin desk. Targets start at a mix that sums to 10000 basis points.",
          targets: { create: STARTER_TARGETS.map((slice) => ({ ...slice })) },
        },
      },
    },
  });
  await writeAudit(actor.id, "user.create", "User", user.id, `Created ${email} as ${role.name}.`);
  return user;
}

export async function updateManagedUser(
  actor: CurrentUser,
  id: string,
  input: { name: string; householdName: string; roleId?: string; planKey: string },
) {
  assertPerm(actor, "users.write");
  const user = await prisma.user.findUnique({ where: { id }, include: { role: true } });
  if (!user) throw new AppError("User not found.", "NOT_FOUND");
  const roleId = input.roleId || user.roleId;
  const role = await prisma.role.findUnique({ where: { id: roleId } });
  if (!role) throw new AppError("Choose a role.");
  if (role.id !== user.roleId) {
    assertCanChangeRoles(actor);
    if (user.role.name === "ADMIN" && role.name !== "ADMIN") {
      const admins = await prisma.user.count({ where: { role: { name: "ADMIN" } } });
      if (admins <= 1) throw new AppError("Assign another admin before changing this role.");
    }
  }
  const name = input.name.trim();
  const householdName = input.householdName.trim();
  if (name.length < 1 || name.length > 80) throw new AppError("Enter a name.");
  if (householdName.length > 120) throw new AppError("Household name must be 120 characters or fewer.");
  const plan = await prisma.pricingPlan.findUnique({ where: { key: input.planKey } });
  if (!plan) throw new AppError("Choose a plan.");
  await prisma.user.update({
    where: { id },
    data: { name, householdName, roleId: role.id, planKey: plan.key },
  });
  await writeAudit(actor.id, "user.update", "User", id, `Updated ${user.email}. Role is ${role.name}.`);
}

export async function deleteManagedUser(actor: CurrentUser, id: string) {
  assertCanDeleteUsers(actor);
  if (actor.id === id) throw new AppError("You cannot delete your own login.");
  const user = await prisma.user.findUnique({ where: { id }, include: { role: true } });
  if (!user) throw new AppError("User not found.", "NOT_FOUND");
  if (user.role.name === "ADMIN") {
    const admins = await prisma.user.count({ where: { role: { name: "ADMIN" } } });
    if (admins <= 1) throw new AppError("The last admin account cannot be deleted.");
  }
  const media = await prisma.$transaction(async (tx) => {
    await tx.portfolio.deleteMany({ where: { userId: id } });
    await tx.notification.deleteMany({ where: { userId: id } });
    const assets = await tx.mediaAsset.findMany({ where: { userId: id } });
    await tx.mediaAsset.deleteMany({ where: { userId: id } });
    await tx.auditLog.updateMany({ where: { actorId: id }, data: { actorId: null } });
    await tx.rebalanceRun.updateMany({ where: { createdById: id }, data: { createdById: null } });
    await tx.user.delete({ where: { id } });
    return assets;
  });
  for (const asset of media) await removeStoredFile(asset.url);
  await writeAudit(actor.id, "user.delete", "User", id, `Deleted ${user.email} and that worksheet.`);
}

export async function listRoles(actor: CurrentUser) {
  assertPerm(actor, "admin.access");
  return prisma.role.findMany({
    include: { permissions: true, _count: { select: { users: true } } },
    orderBy: { name: "asc" },
  });
}

export async function replaceRolePermissions(actor: CurrentUser, roleId: string, permissionIds: string[]) {
  assertAdminRole(actor, "Only an admin can edit role permissions.");
  assertPerm(actor, "roles.write");
  const role = await prisma.role.findUnique({ where: { id: roleId } });
  if (!role) throw new AppError("Role not found.", "NOT_FOUND");
  const permissions = await prisma.permission.findMany({ where: { id: { in: permissionIds } } });
  if (role.name === "ADMIN") {
    const keys = new Set(permissions.map((permission) => permission.key));
    for (const required of ["admin.access", "users.roles", "users.delete", "roles.write"]) {
      if (!keys.has(required)) throw new AppError(`The admin role must keep ${required}.`);
    }
  }
  if (role.name === "STAFF") {
    const keys = new Set(permissions.map((permission) => permission.key));
    for (const blocked of ["users.delete", "users.roles", "roles.write"]) {
      if (keys.has(blocked)) throw new AppError(`Staff cannot hold ${blocked}.`);
    }
  }
  await prisma.$transaction(async (tx) => {
    await tx.rolePermission.deleteMany({ where: { roleId } });
    if (permissions.length > 0) {
      await tx.rolePermission.createMany({
        data: permissions.map((permission) => ({ roleId, permissionId: permission.id })),
      });
    }
  });
  await writeAudit(actor.id, "role.permissions", "Role", roleId, `Updated permissions for ${role.name}.`);
}

export async function saveBlog(
  actor: CurrentUser,
  input: { id?: string; title: string; slug: string; excerpt: string; content: string; published: boolean },
) {
  assertPerm(actor, "blog.write");
  const title = input.title.trim();
  const slug = input.slug.trim().toLowerCase();
  const excerpt = input.excerpt.trim();
  const content = input.content.trim();
  if (title.length < 3 || title.length > 160) throw new AppError("Title must be 3 to 160 characters.");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new AppError("Use a lowercase slug with hyphens.");
  if (excerpt.length < 20 || excerpt.length > 300) throw new AppError("Excerpt must be 20 to 300 characters.");
  if (content.length < 80 || content.length > 20000) throw new AppError("Write a full post, up to 20000 characters.");
  const clash = await prisma.blogPost.findUnique({ where: { slug } });
  if (clash && clash.id !== input.id) throw new AppError("That slug is already used.");
  if (input.id) {
    const post = await prisma.blogPost.update({
      where: { id: input.id },
      data: { title, slug, excerpt, content, published: input.published },
    });
    await writeAudit(actor.id, "blog.update", "BlogPost", post.id, `Updated ${title}.`);
    return post;
  }
  const post = await prisma.blogPost.create({
    data: { title, slug, excerpt, content, published: input.published, publishedAt: new Date() },
  });
  await writeAudit(actor.id, "blog.create", "BlogPost", post.id, `Created ${title}.`);
  return post;
}

export async function deleteBlog(actor: CurrentUser, id: string) {
  assertPerm(actor, "blog.write");
  const post = await prisma.blogPost.findUnique({ where: { id } });
  if (!post) throw new AppError("Post not found.", "NOT_FOUND");
  await prisma.blogPost.delete({ where: { id } });
  await writeAudit(actor.id, "blog.delete", "BlogPost", id, `Deleted ${post.title}.`);
}

export async function saveTestimonial(
  actor: CurrentUser,
  input: { id?: string; quote: string; author: string; role: string; company: string; published: boolean; sortOrder: number },
) {
  assertPerm(actor, "catalog.write");
  const quote = input.quote.trim();
  const author = input.author.trim();
  const role = input.role.trim();
  const company = input.company.trim();
  if (quote.length < 12 || quote.length > 400) throw new AppError("Quote must be 12 to 400 characters.");
  if (author.length < 2 || author.length > 80) throw new AppError("Enter the author name.");
  if (role.length < 2 || role.length > 80) throw new AppError("Enter the author role.");
  if (company.length < 2 || company.length > 80) throw new AppError("Enter the company.");
  if (!Number.isInteger(input.sortOrder) || input.sortOrder < 0 || input.sortOrder > 99) {
    throw new AppError("Sort order must be 0 to 99.");
  }
  const data = { quote, author, role, company, published: input.published, sortOrder: input.sortOrder };
  const row = input.id
    ? await prisma.testimonial.update({ where: { id: input.id }, data })
    : await prisma.testimonial.create({ data });
  await writeAudit(actor.id, input.id ? "testimonial.update" : "testimonial.create", "Testimonial", row.id, `Saved testimonial by ${author}.`);
  return row;
}

export async function deleteTestimonial(actor: CurrentUser, id: string) {
  assertPerm(actor, "catalog.write");
  const row = await prisma.testimonial.findUnique({ where: { id } });
  if (!row) throw new AppError("Testimonial not found.", "NOT_FOUND");
  await prisma.testimonial.delete({ where: { id } });
  await writeAudit(actor.id, "testimonial.delete", "Testimonial", id, `Deleted testimonial by ${row.author}.`);
}

export async function savePlan(
  actor: CurrentUser,
  input: {
    id?: string;
    key: string;
    name: string;
    priceCents: number;
    description: string;
    features: string;
    highlighted: boolean;
    sortOrder: number;
  },
) {
  assertPerm(actor, "catalog.write");
  const key = input.key.trim().toLowerCase();
  const name = input.name.trim();
  const description = input.description.trim();
  const features = input.features.trim();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key)) throw new AppError("Plan key must be lowercase letters, numbers, and hyphens.");
  if (name.length < 2 || name.length > 40) throw new AppError("Enter the plan name.");
  if (!Number.isInteger(input.priceCents) || input.priceCents < 0 || input.priceCents > 100_000_000) {
    throw new AppError("Enter a monthly price of $0.00 or more.");
  }
  if (description.length < 10 || description.length > 240) throw new AppError("Description must be 10 to 240 characters.");
  if (features.length < 5 || features.length > 2000) throw new AppError("Add the feature list.");
  if (!Number.isInteger(input.sortOrder) || input.sortOrder < 0 || input.sortOrder > 99) {
    throw new AppError("Sort order must be 0 to 99.");
  }
  const clash = await prisma.pricingPlan.findUnique({ where: { key } });
  if (clash && clash.id !== input.id) throw new AppError("That plan key is already used.");
  const data = {
    key,
    name,
    priceCents: input.priceCents,
    description,
    features,
    highlighted: input.highlighted,
    sortOrder: input.sortOrder,
  };
  const plan = input.id
    ? await prisma.pricingPlan.update({ where: { id: input.id }, data })
    : await prisma.pricingPlan.create({ data });
  await writeAudit(actor.id, input.id ? "plan.update" : "plan.create", "PricingPlan", plan.id, `Saved plan ${name}.`);
  return plan;
}

export async function deletePlan(actor: CurrentUser, id: string) {
  assertPerm(actor, "catalog.write");
  const count = await prisma.pricingPlan.count();
  if (count <= 1) throw new AppError("Keep at least one pricing plan.");
  const plan = await prisma.pricingPlan.findUnique({ where: { id } });
  if (!plan) throw new AppError("Plan not found.", "NOT_FOUND");
  const holders = await prisma.user.count({ where: { planKey: plan.key } });
  if (holders > 0) throw new AppError("Move users off this plan before deleting it.");
  await prisma.pricingPlan.delete({ where: { id } });
  await writeAudit(actor.id, "plan.delete", "PricingPlan", id, `Deleted plan ${plan.name}.`);
}

export async function saveWorkspaceSettings(
  actor: CurrentUser,
  input: { companyName: string; supportEmail: string; rebalanceEnabled: boolean; toleranceBps: number },
) {
  assertPerm(actor, "settings.write");
  const companyName = input.companyName.trim();
  const supportEmail = input.supportEmail.trim().toLowerCase();
  if (companyName.length < 2 || companyName.length > 80) throw new AppError("Enter the company name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail)) throw new AppError("Enter a valid support email.");
  if (!Number.isInteger(input.toleranceBps) || input.toleranceBps < 0 || input.toleranceBps > 10_000) {
    throw new AppError("Tolerance must be an integer from 0 to 10000 basis points.");
  }
  await setSetting("companyName", companyName);
  await setSetting("supportEmail", supportEmail);
  await setSetting("rebalanceEnabled", input.rebalanceEnabled ? "true" : "false");
  await setSetting("toleranceBps", String(input.toleranceBps));
  await writeAudit(actor.id, "settings.update", "Setting", "workspace", "Updated workspace settings and the rebalance flag.");
}

export async function createAdminNotification(
  actor: CurrentUser,
  input: { userId: string; title: string; body: string; href: string },
) {
  assertPerm(actor, "notifications.write");
  const user = await prisma.user.findUnique({ where: { id: input.userId } });
  if (!user) throw new AppError("Choose a user.");
  const title = input.title.trim();
  const body = input.body.trim();
  const href = input.href.trim();
  if (title.length < 2 || title.length > 120) throw new AppError("Enter a title.");
  if (body.length < 2 || body.length > 500) throw new AppError("Enter the message.");
  if (href && (!href.startsWith("/") || href.startsWith("//"))) throw new AppError("Link must start with a single slash.");
  const row = await prisma.notification.create({ data: { userId: user.id, title, body, href } });
  await writeAudit(actor.id, "notification.create", "Notification", row.id, `Notified ${user.email}: ${title}.`);
  return row;
}

export async function deleteNotification(actor: CurrentUser, id: string) {
  assertPerm(actor, "notifications.write");
  const row = await prisma.notification.findUnique({ where: { id } });
  if (!row) throw new AppError("Notification not found.", "NOT_FOUND");
  await prisma.notification.delete({ where: { id } });
  await writeAudit(actor.id, "notification.delete", "Notification", id, "Deleted a notification.");
}

export async function markNotificationRead(actor: CurrentUser, id: string) {
  assertPerm(actor, "notifications.read");
  const row = await prisma.notification.findUnique({ where: { id } });
  if (!row || row.userId !== actor.id) throw new AppError("Notification not found.", "NOT_FOUND");
  await prisma.notification.update({ where: { id }, data: { read: true } });
}

export async function setMessageStatus(actor: CurrentUser, id: string, status: string) {
  assertPerm(actor, "contacts.write");
  if (!["new", "read", "archived"].includes(status)) throw new AppError("Choose a status.");
  const message = await prisma.contactMessage.update({ where: { id }, data: { status } });
  await writeAudit(actor.id, "contact.status", "ContactMessage", id, `${message.email} marked ${status}.`);
}

export async function deleteMessage(actor: CurrentUser, id: string) {
  assertPerm(actor, "contacts.write");
  const message = await prisma.contactMessage.findUnique({ where: { id } });
  if (!message) throw new AppError("Message not found.", "NOT_FOUND");
  await prisma.contactMessage.delete({ where: { id } });
  await writeAudit(actor.id, "contact.delete", "ContactMessage", id, "Deleted a contact message.");
}

export async function uploadMedia(actor: CurrentUser, userId: string, file: { fileName: string; mimeType: string; bytes: Buffer }) {
  assertPerm(actor, "media.write");
  const owner = await prisma.user.findUnique({ where: { id: userId } });
  if (!owner) throw new AppError("Choose a user.");
  const asset = await storeMediaAsset({ userId, ...file });
  await writeAudit(actor.id, "media.create", "MediaAsset", asset.id, `Uploaded ${asset.fileName}.`);
  return asset;
}

export async function deleteMedia(actor: CurrentUser, id: string) {
  assertPerm(actor, "media.write");
  const asset = await prisma.mediaAsset.findUnique({ where: { id } });
  if (!asset) throw new AppError("File not found.", "NOT_FOUND");
  await prisma.mediaAsset.delete({ where: { id } });
  await removeStoredFile(asset.url);
  await writeAudit(actor.id, "media.delete", "MediaAsset", id, `Deleted ${asset.fileName}.`);
}

export async function retryJob(actor: CurrentUser, id: string) {
  assertPerm(actor, "jobs.run");
  const job = await prisma.job.findUnique({ where: { id } });
  if (!job) throw new AppError("Job not found.", "NOT_FOUND");
  if (job.status === "running") throw new AppError("That job is already running.");
  await prisma.job.update({
    where: { id },
    data: { status: "pending", error: "", result: "", startedAt: null, finishedAt: null },
  });
  await writeAudit(actor.id, "job.retry", "Job", id, `Requeued ${job.type}.`);
}

export async function listAudit(actor: CurrentUser, entityType: string, page: number) {
  assertPerm(actor, "audit.read");
  const where = entityType && entityType !== "all" ? { entityType } : {};
  const [total, rows] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      include: { actor: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export function readTolerance(input: string) {
  const value = parseBpsInteger(input);
  if (value === null) throw new AppError("Tolerance must be a whole number of basis points.");
  return value;
}
