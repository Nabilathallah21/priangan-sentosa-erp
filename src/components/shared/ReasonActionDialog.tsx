"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

interface ReasonActionDialogProps {
  open: boolean;
  title: string;
  description: string;
  noteHint?: string;
  confirmLabel: string;
  confirmVariant?: "danger" | "primary" | "success";
  requireReason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<boolean>;
}

export function ReasonActionDialog({
  open,
  title,
  description,
  noteHint,
  confirmLabel,
  confirmVariant = "danger",
  requireReason = true,
  reasonLabel = "Alasan",
  reasonPlaceholder = "Tuliskan alasan secara singkat dan jelas (minimal 3 karakter)...",
  onClose,
  onConfirm,
}: ReasonActionDialogProps) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setReason("");
      setError(null);
      setSubmitting(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const confirmClass =
    confirmVariant === "success"
      ? "bg-[#638773] hover:bg-[#527361] text-white"
      : confirmVariant === "primary"
      ? "bg-[#526D9B] hover:bg-[#435b84] text-white"
      : "bg-[#BB6D70] hover:bg-[#a35a5d] text-white";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = reason.trim();
    if (requireReason && clean.length < 3) {
      setError("Alasan wajib diisi minimal 3 karakter.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const ok = await onConfirm(clean);
      if (ok) onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-3 sm:p-4 dark:bg-black/60"
      role="dialog"
      aria-modal="true"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="my-auto max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-[#E5E7EB] bg-white p-4 sm:p-5 shadow-lg dark:border-[#334155] dark:bg-[#1E293B]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-[#1F2937] dark:text-[#F1F5F9]">{title}</h3>
            <p className="text-sm text-[#6B7280] dark:text-[#94A3B8]">{description}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-md p-1 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#1F2937] dark:text-[#94A3B8] dark:hover:bg-[#334155] dark:hover:text-[#F1F5F9] disabled:opacity-50"
            aria-label="Tutup dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {noteHint && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-[#F5E7D4] bg-[#FDF8F1] p-3 text-xs text-[#9A6B38] dark:border-[#5C462A] dark:bg-[#3B2F1D]/60 dark:text-[#E5B87B]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C28B50] dark:text-[#E5B87B]" />
            <span>{noteHint}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="reason-action-input" className="text-xs font-medium text-[#374151] dark:text-[#CBD5E1]">
              {reasonLabel} {requireReason ? <span className="text-[#BB6D70] dark:text-[#EA9B9E]">*</span> : "(Opsional)"}
            </Label>
            <textarea
              id="reason-action-input"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (error) setError(null);
              }}
              rows={3}
              maxLength={300}
              placeholder={reasonPlaceholder}
              autoFocus
              className="w-full rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-[#1F2937] placeholder:text-[#9CA3AF] focus:border-[#526D9B] focus:outline-none focus:ring-1 focus:ring-[#526D9B] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:placeholder:text-[#64748B] dark:focus:border-[#7C9CD1] dark:focus:ring-[#7C9CD1]"
            />
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#BB6D70] dark:text-[#EA9B9E]">{error ?? ""}</span>
              <span className="text-[#9CA3AF] dark:text-[#64748B]">{reason.length}/300</span>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
              Batal
            </Button>
            <Button type="submit" disabled={submitting} className={confirmClass}>
              {submitting ? "Memproses..." : confirmLabel}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
