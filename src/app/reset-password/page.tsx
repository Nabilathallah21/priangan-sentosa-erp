import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawToken = Array.isArray(params.token) ? params.token[0] : params.token;
  const token = (rawToken ?? "").trim();

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F8FA] p-4 dark:bg-[#0F172A]">
      <div className="fixed right-4 top-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm dark:border-[#334155] dark:bg-[#1E293B]">
        <ResetPasswordForm token={token} />
      </div>
    </div>
  );
}