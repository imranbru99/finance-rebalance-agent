import type { Metadata } from "next";
import { ContactForm } from "@/components/forms";
import { getSetting } from "@/lib/settings";

export const metadata: Metadata = { title: "Contact" };

export default async function ContactPage() {
  const supportEmail = await getSetting("supportEmail", "hello@rebalance.test");
  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-4 py-12 md:grid-cols-2">
      <div>
        <h1 className="text-4xl">Contact</h1>
        <p className="mt-3 text-muted">
          Write about the worksheet, a planning-desk label, or a privacy question. Messages are stored for the admin desk. The support address is {supportEmail}.
        </p>
      </div>
      <div className="card">
        <ContactForm />
      </div>
    </div>
  );
}
