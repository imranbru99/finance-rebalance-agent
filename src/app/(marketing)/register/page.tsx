import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { RegisterForm } from "@/components/forms";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Create account", robots: { index: false, follow: false } };

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) redirect("/desk");
  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <h1 className="text-4xl">Create a worksheet</h1>
      <p className="mt-2 text-muted">A new account starts as a household user with a target mix that already sums to 10000 basis points.</p>
      <div className="card mt-6">
        <RegisterForm />
      </div>
      <p className="mt-4 text-sm">Already registered? <Link href="/login">Log in</Link></p>
    </div>
  );
}
