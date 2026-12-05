"use server";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/auth";
import { headers } from "next/headers";
import { CONTACT_TOPICS } from "@/lib/site";
import type { ActionState } from "@/lib/action-state";

const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80),
  email: z.string().trim().email("Enter a valid email.").max(160),
  company: z.string().trim().max(80),
  topic: z.enum(CONTACT_TOPICS),
  message: z.string().trim().min(20, "Write at least 20 characters.").max(4000),
});

export async function contactAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (String(formData.get("website") || "").trim()) {
    return { success: "Message received. We will reply from the support address on the site." };
  }
  const headerList = await headers();
  const ip = headerList.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(`contact:${ip}`, 5)) {
    return { error: "Too many messages. Wait 15 minutes and try again." };
  }
  const parsed = contactSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    company: formData.get("company") || "",
    topic: formData.get("topic"),
    message: formData.get("message"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Check the form and try again." };
  await prisma.contactMessage.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email.toLowerCase(),
      company: parsed.data.company,
      topic: parsed.data.topic,
      message: parsed.data.message,
    },
  });
  return { success: "Message received. We will reply from the support address on the site." };
}
