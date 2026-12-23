"use client";

import { useState } from "react";
import { requestPasswordResetToBossAction } from "@/server/actions/password-reset.actions";

export function BossResetRequestModal() {
  const [open, setOpen] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setErrorMsg(null);
    setLoading(true);

    const res = await requestPasswordResetToBossAction({
      identifier,
      reason: reason.trim() || undefined,
    });

    setLoading(false);
    if (!res.ok) {
      setErrorMsg(res.error?.message || "Gagal mengirim permintaan reset.");
      return;
    }

    setFeedback(res.data.message);
    setIdentifier("");
    setReason("");
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setFeedback(null);
          setErrorMsg(null);
          setOpen(true);
        }}
        className="text-sm font-medium text-blue-900 hover:underline dark:text-[#93B4E6]"
      >
        Lupa password? Minta reset ke BOSS
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-3 sm:p-4 dark:bg-black/60">
          <div className="my-auto max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 sm:p-6 shadow-lg dark:border-[#334155] dark:bg-[#1E293B]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">Request Reset Password</h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-[#94A3B8]">
                  Permintaan akan masuk ke dashboard BOSS (dan dikirim ke email BOSS jika layanan email aktif).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded px-2 py-1 text-xs text-slate-500 hover:bg-slate-100 dark:text-[#94A3B8] dark:hover:bg-[#334155]"
              >
                Tutup
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-[#CBD5E1]">
                  Username atau Email Akun
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="contoh: gudang1 atau gudang@pt.co.id"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:placeholder:text-[#64748B]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-[#CBD5E1]">
                  Alasan (opsional)
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="contoh: lupa password setelah ganti HP"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:placeholder:text-[#64748B]"
                />
              </div>

              {errorMsg && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-[#3F2326] dark:text-[#EA9B9E]">{errorMsg}</p>
              )}
              {feedback && (
                <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:bg-[#1E3A2F] dark:text-[#86C7A3]">{feedback}</p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#334155] dark:text-[#E2E8F0] dark:hover:bg-[#334155]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-lg bg-blue-900 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 dark:bg-[#526D9B] dark:hover:bg-[#6482B5] disabled:opacity-60"
                >
                  {loading ? "Mengirim..." : "Kirim Permintaan Reset"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}