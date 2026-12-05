import { AppShell } from "@/components/shell";
import { requirePermission, requireUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const metadata = { robots: { index: false, follow: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  requirePermission(user, "desk.view");
  const unread = await prisma.notification.count({ where: { userId: user.id, read: false } });
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <AppShell variant="app" user={user} unread={unread} showAdmin={user.permissions.includes("admin.access")}>
        {children}
      </AppShell>
    </>
  );
}
