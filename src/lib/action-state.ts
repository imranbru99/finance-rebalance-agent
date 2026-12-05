export type ActionState = {
  error?: string;
  success?: string;
};

export function rethrowIfRedirect(error: unknown): void {
  const digest = typeof error === "object" && error !== null && "digest" in error ? (error as { digest?: unknown }).digest : undefined;
  if (typeof digest === "string" && digest.startsWith("NEXT_REDIRECT")) {
    throw error;
  }
}

export function actionError(error: unknown): ActionState {
  rethrowIfRedirect(error);
  if (error instanceof Error && error.name === "AppError") {
    return { error: error.message };
  }
  console.error(error);
  return { error: "The worksheet could not save that change." };
}
