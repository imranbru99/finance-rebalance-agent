"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/guards";
import { actionError, rethrowIfRedirect, type ActionState } from "@/lib/action-state";
import { parseDollarsToCents, parsePercentToBps, validatePassword } from "@/lib/parse";
import { safeNext } from "@/lib/site";
import { ASSET_CLASSES } from "@/lib/rebalance";
import { hashPassword, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import {
  deleteHolding,
  ensurePortfolio,
  getPortfolioForActor,
  renamePortfolio,
  saveHolding,
  saveTargets,
  setRunStatus,
} from "@/lib/portfolio";
import { enqueueJob, processPendingJobs } from "@/lib/jobs";
import { assertPerm } from "@/lib/permissions";
import { markNotificationRead } from "@/lib/admin";

function go(path: string, kind: "error" | "success", message: string): never {
  const params = new URLSearchParams();
  params.set(kind, message.slice(0, 240));
  redirect(`${path}?${params.toString()}`);
}

export async function renamePortfolioAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  try {
    const portfolio = await ensurePortfolio(actor.id);
    await renamePortfolio(actor, portfolio.id, String(formData.get("name") || ""), String(formData.get("note") || ""));
    return { success: "Worksheet name saved." };
  } catch (error) {
    return actionError(error);
  }
}

export async function saveTargetsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  try {
    const portfolioId = String(formData.get("portfolioId") || "");
    const slices = ASSET_CLASSES.map((assetClass) => {
      const parsed = parsePercentToBps(String(formData.get(assetClass) || ""));
      if (parsed === null) throw new Error(`Enter a percent for ${assetClass}.`);
      return { assetClass, targetBps: parsed };
    });
    await saveTargets(actor, portfolioId, slices);
  } catch (error) {
    if (error instanceof Error && error.name !== "AppError") {
      return { error: error.message };
    }
    return actionError(error);
  }
  const returnTo = safeNext(formData.get("returnTo"), "/targets");
  go(returnTo, "success", "Targets saved. They sum to 10000 basis points.");
}

export async function saveHoldingAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  const returnTo = safeNext(formData.get("returnTo"), "/holdings");
  try {
    const cents = parseDollarsToCents(String(formData.get("dollars") || ""));
    if (cents === null) return { error: "Enter a dollar value with at most two decimals, up to $20,000,000.00." };
    const id = String(formData.get("id") || "");
    const holding = await saveHolding(actor, {
      id: id || undefined,
      portfolioId: String(formData.get("portfolioId") || ""),
      assetClass: String(formData.get("assetClass") || ""),
      name: String(formData.get("name") || ""),
      valueCents: cents,
    });
    go(id ? returnTo : `/holdings/${holding.id}`, "success", id ? "Holding updated." : "Holding added.");
  } catch (error) {
    rethrowIfRedirect(error);
    return actionError(error);
  }
}

export async function deleteHoldingAction(formData: FormData) {
  const actor = await requireUser();
  const returnTo = safeNext(formData.get("returnTo"), "/holdings");
  try {
    await deleteHolding(actor, String(formData.get("id") || ""));
  } catch (error) {
    const message = error instanceof Error ? error.message : "The holding could not be removed.";
    go(returnTo, "error", message);
  }
  go(returnTo, "success", "Holding removed.");
}

export async function proposeRebalanceAction(formData: FormData) {
  const actor = await requireUser();
  const returnTo = safeNext(formData.get("returnTo"), "/desk");
  try {
    assertPerm(actor, "runs.write");
    const portfolioId = String(formData.get("portfolioId") || "");
    if (!portfolioId) throw new Error("Choose a worksheet.");
    await getPortfolioForActor(actor, portfolioId);
    await enqueueJob("REBALANCE", { portfolioId });
    const results = await processPendingJobs(25);
    const failed = results.filter((result) => result.status === "failed").length;
    const detail = results.map((result) => result.detail).join(" ").slice(0, 220);
    go(returnTo, failed ? "error" : "success", detail || "Rebalance job finished.");
  } catch (error) {
    rethrowIfRedirect(error);
    const message = error instanceof Error ? error.message : "The rebalance job could not run.";
    go(returnTo, "error", message);
  }
}

export async function runStatusAction(formData: FormData) {
  const actor = await requireUser();
  const runId = String(formData.get("runId") || "");
  const status = String(formData.get("status") || "");
  const returnTo = safeNext(formData.get("returnTo"), `/runs/${runId}`);
  try {
    if (status !== "accepted" && status !== "dismissed") throw new Error("Choose accept or dismiss.");
    await setRunStatus(actor, runId, status);
  } catch (error) {
    const message = error instanceof Error ? error.message : "The proposal could not be updated.";
    go(returnTo, "error", message);
  }
  go(returnTo, "success", status === "accepted" ? "Proposal accepted as a worksheet record." : "Proposal dismissed.");
}

export async function markReadAction(formData: FormData) {
  const actor = await requireUser();
  try {
    await markNotificationRead(actor, String(formData.get("id") || ""));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update the notification.";
    go("/notifications", "error", message);
  }
  redirect("/notifications");
}

export async function profileAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  try {
    assertPerm(actor, "profile.write");
    const name = String(formData.get("name") || "").trim();
    const householdName = String(formData.get("householdName") || "").trim();
    if (name.length < 1 || name.length > 80) return { error: "Enter your name." };
    if (householdName.length > 120) return { error: "Household name must be 120 characters or fewer." };
    const currentPassword = String(formData.get("currentPassword") || "");
    const nextPassword = String(formData.get("nextPassword") || "");
    const data: { name: string; householdName: string; passwordHash?: string } = { name, householdName };
    if (nextPassword) {
      const problem = validatePassword(nextPassword);
      if (problem) return { error: problem };
      const user = await prisma.user.findUnique({ where: { id: actor.id } });
      if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
        return { error: "Current password is incorrect." };
      }
      data.passwordHash = await hashPassword(nextPassword);
    }
    await prisma.user.update({ where: { id: actor.id }, data });
    await writeAudit(actor.id, "profile.update", "User", actor.id, "Updated profile.");
    return { success: "Profile saved." };
  } catch (error) {
    return actionError(error);
  }
}
