import { Badge } from "@/components/ui/badge";
import { DocumentStatus } from "@/types/dto";

const STATUS_MAP: Record<DocumentStatus, { label: string; className: string }> = {
  DRAFT: { label: "Draft", className: "bg-[#F5E7D4] text-[#C28B50] hover:bg-[#F5E7D4] dark:bg-[#3B2F1D] dark:text-[#E5B87B] dark:hover:bg-[#3B2F1D]" },
  POSTED: { label: "Posted", className: "bg-[#DDEBE3] text-[#638773] hover:bg-[#DDEBE3] dark:bg-[#1E3A2F] dark:text-[#86C7A3] dark:hover:bg-[#1E3A2F]" },
  CANCELLED: { label: "Dibatalkan", className: "bg-[#F4DFDF] text-[#BB6D70] hover:bg-[#F4DFDF] dark:bg-[#3F2326] dark:text-[#EA9B9E] dark:hover:bg-[#3F2326]" },
};

export function StatusBadge({ status }: { status: DocumentStatus }) {
  const cfg = STATUS_MAP[status];
  return <Badge className={`border-none font-medium ${cfg.className}`}>{cfg.label}</Badge>;
}