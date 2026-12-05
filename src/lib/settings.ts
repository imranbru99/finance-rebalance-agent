import { prisma } from "./prisma";

export async function getSetting(key: string, fallback = "") {
  const row = await prisma.setting.findUnique({ where: { key } });
  return row?.value ?? fallback;
}

export async function setSetting(key: string, value: string) {
  await prisma.setting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
}

export async function flagEnabled(key: string, fallback = false) {
  const raw = await getSetting(key, fallback ? "true" : "false");
  return raw === "true";
}

export async function getToleranceBps() {
  const raw = await getSetting("toleranceBps", "100");
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0 || value > 10_000) return 100;
  return value;
}
