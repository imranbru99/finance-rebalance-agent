"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/guards";
import { actionError, rethrowIfRedirect, type ActionState } from "@/lib/action-state";
import { parseDollarsToCents, slugify } from "@/lib/parse";
import { safeNext } from "@/lib/site";
import { assertPerm } from "@/lib/permissions";
import { enqueueJob, processPendingJobs } from "@/lib/jobs";
import { readUpload } from "@/lib/files";
import {
  createAdminNotification,
  createManagedUser,
  deleteBlog,
  deleteManagedUser,
  deleteMedia,
  deleteMessage,
  deleteNotification,
  deletePlan,
  deleteTestimonial,
  readTolerance,
  replaceRolePermissions,
  retryJob,
  saveBlog,
  savePlan,
  saveTestimonial,
  saveWorkspaceSettings,
  setMessageStatus,
  updateManagedUser,
  uploadMedia,
} from "@/lib/admin";

function go(path: string, kind: "error" | "success", message: string): never {
  const params = new URLSearchParams();
  params.set(kind, message.slice(0, 240));
  redirect(`${path}?${params.toString()}`);
}

export async function createUserAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  try {
    const user = await createManagedUser(actor, {
      name: String(formData.get("name") || ""),
      email: String(formData.get("email") || ""),
      password: String(formData.get("password") || ""),
      householdName: String(formData.get("householdName") || ""),
      roleId: String(formData.get("roleId") || ""),
      planKey: String(formData.get("planKey") || ""),
    });
    go(`/admin/users/${user.id}`, "success", "User created.");
  } catch (error) {
    rethrowIfRedirect(error);
    return actionError(error);
  }
}

export async function updateUserAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  const id = String(formData.get("id") || "");
  try {
    const roleField = formData.get("roleId");
    await updateManagedUser(actor, id, {
      name: String(formData.get("name") || ""),
      householdName: String(formData.get("householdName") || ""),
      roleId: typeof roleField === "string" && roleField ? roleField : undefined,
      planKey: String(formData.get("planKey") || ""),
    });
    return { success: "User saved." };
  } catch (error) {
    return actionError(error);
  }
}

export async function deleteUserAction(formData: FormData) {
  const actor = await requireUser();
  const id = String(formData.get("id") || "");
  try {
    await deleteManagedUser(actor, id);
  } catch (error) {
    const message = error instanceof Error ? error.message : "The user could not be deleted.";
    go(`/admin/users/${id}`, "error", message);
  }
  go("/admin/users", "success", "User deleted.");
}

export async function rolePermissionsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  try {
    const roleId = String(formData.get("roleId") || "");
    const permissionIds = formData.getAll("permissionId").map(String);
    await replaceRolePermissions(actor, roleId, permissionIds);
    return { success: "Role permissions saved." };
  } catch (error) {
    return actionError(error);
  }
}

export async function queueRebalanceAction(formData: FormData) {
  const actor = await requireUser();
  try {
    assertPerm(actor, "jobs.run");
    const portfolioId = String(formData.get("portfolioId") || "");
    if (portfolioId) await enqueueJob("REBALANCE", { portfolioId });
    else await enqueueJob("REBALANCE", { scope: "all" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not queue the job.";
    go("/admin/jobs", "error", message);
  }
  go("/admin/jobs", "success", "REBALANCE job queued. Run the queue to process it.");
}

export async function runJobsAction(formData: FormData) {
  const actor = await requireUser();
  const returnTo = safeNext(formData.get("returnTo"), "/admin/jobs");
  try {
    assertPerm(actor, "jobs.run");
    const results = await processPendingJobs(50);
    const failed = results.filter((result) => result.status === "failed").length;
    const params = new URLSearchParams();
    params.set("jobs", String(results.length));
    params.set("failed", String(failed));
    if (results[0]) params.set("success", results.map((result) => result.detail).join(" ").slice(0, 220));
    redirect(`${returnTo}?${params.toString()}`);
  } catch (error) {
    rethrowIfRedirect(error);
    const message = error instanceof Error ? error.message : "The queue could not run.";
    go(returnTo, "error", message);
  }
}

export async function retryJobAction(formData: FormData) {
  const actor = await requireUser();
  try {
    await retryJob(actor, String(formData.get("id") || ""));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not requeue the job.";
    go("/admin/jobs", "error", message);
  }
  go("/admin/jobs", "success", "Job requeued.");
}

export async function settingsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  try {
    await saveWorkspaceSettings(actor, {
      companyName: String(formData.get("companyName") || ""),
      supportEmail: String(formData.get("supportEmail") || ""),
      rebalanceEnabled: formData.get("rebalanceEnabled") === "on",
      toleranceBps: readTolerance(String(formData.get("toleranceBps") || "")),
    });
    return { success: "Settings saved." };
  } catch (error) {
    return actionError(error);
  }
}

export async function saveBlogAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  try {
    const title = String(formData.get("title") || "");
    const slugInput = String(formData.get("slug") || "");
    const post = await saveBlog(actor, {
      id: String(formData.get("id") || "") || undefined,
      title,
      slug: slugInput || slugify(title),
      excerpt: String(formData.get("excerpt") || ""),
      content: String(formData.get("content") || ""),
      published: formData.get("published") === "on",
    });
    go(`/admin/blog/${post.id}`, "success", "Post saved.");
  } catch (error) {
    rethrowIfRedirect(error);
    return actionError(error);
  }
}

export async function deleteBlogAction(formData: FormData) {
  const actor = await requireUser();
  try {
    await deleteBlog(actor, String(formData.get("id") || ""));
  } catch (error) {
    const message = error instanceof Error ? error.message : "The post could not be deleted.";
    go("/admin/blog", "error", message);
  }
  go("/admin/blog", "success", "Post deleted.");
}

export async function saveTestimonialAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  try {
    await saveTestimonial(actor, {
      id: String(formData.get("id") || "") || undefined,
      quote: String(formData.get("quote") || ""),
      author: String(formData.get("author") || ""),
      role: String(formData.get("role") || ""),
      company: String(formData.get("company") || ""),
      published: formData.get("published") === "on",
      sortOrder: Number(formData.get("sortOrder") || "0"),
    });
    go("/admin/testimonials", "success", "Testimonial saved.");
  } catch (error) {
    rethrowIfRedirect(error);
    return actionError(error);
  }
}

export async function deleteTestimonialAction(formData: FormData) {
  const actor = await requireUser();
  try {
    await deleteTestimonial(actor, String(formData.get("id") || ""));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not delete the testimonial.";
    go("/admin/testimonials", "error", message);
  }
  go("/admin/testimonials", "success", "Testimonial deleted.");
}

export async function savePlanAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  try {
    const cents = parseDollarsToCents(String(formData.get("price") || ""));
    if (cents === null) return { error: "Enter a monthly price like 12.00." };
    await savePlan(actor, {
      id: String(formData.get("id") || "") || undefined,
      key: String(formData.get("key") || ""),
      name: String(formData.get("name") || ""),
      priceCents: cents,
      description: String(formData.get("description") || ""),
      features: String(formData.get("features") || ""),
      highlighted: formData.get("highlighted") === "on",
      sortOrder: Number(formData.get("sortOrder") || "0"),
    });
    go("/admin/pricing", "success", "Plan saved.");
  } catch (error) {
    rethrowIfRedirect(error);
    return actionError(error);
  }
}

export async function deletePlanAction(formData: FormData) {
  const actor = await requireUser();
  try {
    await deletePlan(actor, String(formData.get("id") || ""));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not delete the plan.";
    go("/admin/pricing", "error", message);
  }
  go("/admin/pricing", "success", "Plan deleted.");
}

export async function notifyAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  try {
    await createAdminNotification(actor, {
      userId: String(formData.get("userId") || ""),
      title: String(formData.get("title") || ""),
      body: String(formData.get("body") || ""),
      href: String(formData.get("href") || ""),
    });
    return { success: "Notification sent." };
  } catch (error) {
    return actionError(error);
  }
}

export async function deleteNotificationAction(formData: FormData) {
  const actor = await requireUser();
  try {
    await deleteNotification(actor, String(formData.get("id") || ""));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not delete the notification.";
    go("/admin/notifications", "error", message);
  }
  go("/admin/notifications", "success", "Notification deleted.");
}

export async function messageStatusAction(formData: FormData) {
  const actor = await requireUser();
  try {
    await setMessageStatus(actor, String(formData.get("id") || ""), String(formData.get("status") || ""));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update the message.";
    go("/admin/messages", "error", message);
  }
  go("/admin/messages", "success", "Message updated.");
}

export async function deleteMessageAction(formData: FormData) {
  const actor = await requireUser();
  try {
    await deleteMessage(actor, String(formData.get("id") || ""));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not delete the message.";
    go("/admin/messages", "error", message);
  }
  go("/admin/messages", "success", "Message deleted.");
}

export async function uploadMediaAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  try {
    const file = await readUpload(formData.get("file"));
    if (!file) return { error: "Choose a file." };
    await uploadMedia(actor, String(formData.get("userId") || actor.id), file);
    go("/admin/media", "success", "File uploaded.");
  } catch (error) {
    rethrowIfRedirect(error);
    return actionError(error);
  }
}

export async function deleteMediaAction(formData: FormData) {
  const actor = await requireUser();
  try {
    await deleteMedia(actor, String(formData.get("id") || ""));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not delete the file.";
    go("/admin/media", "error", message);
  }
  go("/admin/media", "success", "File deleted.");
}

