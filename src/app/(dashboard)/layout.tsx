import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { AppHeader } from "@/components/layout/AppHeader";
import { queryStockRequests } from "@/server/queries/erp.queries";
import { StockRequestDTO } from "@/types/dto";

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

  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-background">
      <AppSidebar role={session.user.role} userName={session.user.name ?? session.user.username} />
      <div className="lg:pl-64 flex flex-col min-h-screen">
        <AppHeader
          role={session.user.role}
          userName={session.user.name ?? session.user.username}
          dataSource={process.env.DATA_SOURCE === "supabase" ? "supabase" : "mock"}
          pendingStockRequests={pendingStockRequests}
        />
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}