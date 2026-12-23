import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { AppHeader } from "@/components/layout/AppHeader";
import { queryStockRequests } from "@/server/queries/erp.queries";
import { listPendingPasswordResetRequestsAction } from "@/server/actions/password-reset.actions";
import { StockRequestDTO } from "@/types/dto";
import type { PasswordResetNotifItem } from "@/components/layout/AppHeader";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  let pendingStockRequests: StockRequestDTO[] = [];
  if (session.user.role === "BOSS" || session.user.role === "ADMIN_GUDANG") {
    try {
      const res = await queryStockRequests({ status: "PENDING" });
      pendingStockRequests = res.items;
    } catch {
      pendingStockRequests = [];
    }
  }

  let pendingPasswordResets: PasswordResetNotifItem[] = [];
  if (session.user.role === "BOSS") {
    try {
      const resetRes = await listPendingPasswordResetRequestsAction();
      if (resetRes.ok) {
        pendingPasswordResets = resetRes.data.map((r) => ({
          id: r.id,
          name: r.name,
          username: r.username,
          role: r.role,
          reason: r.reason,
          createdAt: r.createdAt,
        }));
      }
    } catch {
      pendingPasswordResets = [];
    }
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F7F8FA] dark:bg-background">
      <AppSidebar role={session.user.role} userName={session.user.name ?? session.user.username} />
      <div className="lg:pl-64 flex flex-col min-h-screen min-w-0">
        <AppHeader
          role={session.user.role}
          userName={session.user.name ?? session.user.username}
          dataSource={process.env.DATA_SOURCE === "supabase" ? "supabase" : "mock"}
          pendingStockRequests={pendingStockRequests}
          pendingPasswordResets={pendingPasswordResets}
        />
        <main className="flex-1 min-w-0 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}