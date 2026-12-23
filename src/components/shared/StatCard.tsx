import { Card, CardContent } from "@/components/ui/card";
import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type AccentTone = "blue" | "sage" | "amber" | "lavender" | "rose";

const TONE_CLASSES: Record<AccentTone, { bg: string; text: string }> = {
  blue: { bg: "bg-[#E8EEF8] dark:bg-[#243248]", text: "text-[#526D9B] dark:text-[#93B4E6]" },
  sage: { bg: "bg-[#DDEBE3] dark:bg-[#1E3A2F]", text: "text-[#638773] dark:text-[#86C7A3]" },
  amber: { bg: "bg-[#F5E7D4] dark:bg-[#3B2F1D]", text: "text-[#C28B50] dark:text-[#E5B87B]" },
  lavender: { bg: "bg-[#E9E2F3] dark:bg-[#312842]", text: "text-[#8973AA] dark:text-[#C4B2DE]" },
  rose: { bg: "bg-[#F4DFDF] dark:bg-[#3F2326]", text: "text-[#BB6D70] dark:text-[#EA9B9E]" },
};

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  tone?: AccentTone;
}

export function StatCard({ title, value, subtitle, icon: Icon, tone = "blue" }: StatCardProps) {
  const colors = TONE_CLASSES[tone];
  return (
    <Card className="min-w-0 border-[#E5E7EB] bg-white shadow-none dark:border-[#334155] dark:bg-[#1E293B]">
      <CardContent className="p-4 sm:p-5 flex items-start justify-between gap-3 sm:gap-4">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-medium text-[#6B7280] dark:text-[#94A3B8]">{title}</p>
          <p className="text-xl sm:text-2xl font-bold tracking-tight break-words text-[#1F2937] dark:text-[#F1F5F9]">{value}</p>
          {subtitle && <p className="text-xs text-[#6B7280] dark:text-[#94A3B8]">{subtitle}</p>}
        </div>
        <div className={cn("flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-lg", colors.bg, colors.text)}>
          <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
        </div>
      </CardContent>
    </Card>
  );
}