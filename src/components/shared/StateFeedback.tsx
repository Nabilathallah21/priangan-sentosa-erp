import { AlertCircle, Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";

export function EmptyState({
  title = "Belum ada data",
  description = "Data untuk tampilan ini belum tersedia.",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E5E7EB] bg-white p-10 text-center dark:border-[#334155] dark:bg-[#1E293B]">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#E8EEF8] text-[#526D9B] dark:bg-[#243248] dark:text-[#93B4E6]">
        <Inbox className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-[#1F2937] dark:text-[#F1F5F9]">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-[#6B7280] dark:text-[#94A3B8]">{description}</p>
    </div>
  );
}

export function ErrorState({
  message = "Gagal memuat data dari server.",
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-[#F4DFDF] bg-[#F4DFDF]/30 p-8 text-center dark:border-[#5E3236] dark:bg-[#3F2326]/40">
      <AlertCircle className="h-6 w-6 text-[#BB6D70] dark:text-[#EA9B9E]" />
      <p className="mt-2 text-sm font-semibold text-[#1F2937] dark:text-[#F1F5F9]">Terjadi Kesalahan</p>
      <p className="mt-1 text-xs text-[#6B7280] dark:text-[#94A3B8]">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="mt-3">
          Coba Lagi
        </Button>
      )}
    </div>
  );
}