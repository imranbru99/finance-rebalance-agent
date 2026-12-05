import { AppError } from "./errors";

export const PERMISSIONS = [
  ["desk.view", "Open the portfolio desk"],
  ["portfolio.read", "View worksheets, targets, and holdings"],
  ["portfolio.write", "Edit worksheet names, targets, and holdings"],
  ["runs.read", "View rebalance proposals"],
  ["runs.write", "Propose, accept, and dismiss rebalance records"],
  ["notifications.read", "View notifications"],
  ["profile.write", "Update profile and password"],
  ["admin.access", "Open the admin desk"],
  ["users.read", "View users"],
  ["users.write", "Create and edit users"],
  ["users.delete", "Delete users"],
  ["users.roles", "Change user roles"],
  ["roles.write", "Edit role permissions"],
  ["audit.read", "View the audit log"],
  ["jobs.read", "View the job queue"],
  ["jobs.run", "Queue and run rebalance jobs"],
  ["settings.write", "Change workspace settings"],
  ["blog.write", "Publish and edit journal posts"],
  ["notifications.write", "Create and delete notifications"],
  ["media.write", "Upload and delete files"],
  ["contacts.read", "Read contact messages"],
  ["contacts.write", "Update contact messages"],
  ["export.csv", "Export holdings, runs, and trades"],
  ["catalog.write", "Edit testimonials and pricing plans"],
] as const;

export type PermissionKey = (typeof PERMISSIONS)[number][0];

export const USER_PERMISSION_KEYS: PermissionKey[] = [
  "desk.view",
  "portfolio.read",
  "portfolio.write",
  "runs.read",
  "runs.write",
  "notifications.read",
  "profile.write",
];

const STAFF_EXCLUDED = new Set<PermissionKey>(["users.delete", "users.roles", "roles.write"]);

export function keysForRole(role: "ADMIN" | "STAFF" | "USER"): PermissionKey[] {
  const all = PERMISSIONS.map(([key]) => key);
  if (role === "ADMIN") return [...all];
  if (role === "STAFF") return all.filter((key) => !STAFF_EXCLUDED.has(key));
  return [...USER_PERMISSION_KEYS];
}

export type CurrentUser = {
  id: string;
  email: string;
  name: string;
  householdName: string;
  planKey: string;
  role: string;
  permissions: string[];
};

export function can(user: CurrentUser, key: string) {
  return user.permissions.includes(key);
}

export function assertPerm(user: CurrentUser, key: string) {
  if (!can(user, key)) {
    throw new AppError("You do not have permission to do that.", "FORBIDDEN");
  }
}

export function assertAdminRole(user: CurrentUser, message: string) {
  if (user.role !== "ADMIN") {
    throw new AppError(message, "FORBIDDEN");
  }
}
