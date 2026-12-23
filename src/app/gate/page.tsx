"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

export default function AccessGatePage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    const res = await fetch("/api/gate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });

    const data = (await res.json().catch(() => null)) as { ok?: boolean; message?: string } | null;
    setLoading(false);

    if (!res.ok || !data?.ok) {
      setErrorMsg(data?.message || "Kode token tidak valid.");
      return;
    }

    setCode("");
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4 dark:bg-background">
      <div className="fixed right-4 top-4"><ThemeToggle /></div>
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm dark:border-[#334155] dark:bg-[#1E293B]">
        <h1 className="text-lg font-semibold text-slate-900 dark:text-[#F1F5F9]">Verifikasi Akses ERP</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-[#94A3B8]">
          Masukkan kode token akses internal sebelum membuka halaman login.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-[#CBD5E1]">Kode Token</label>
            <input
              type="password"
              required
              autoComplete="off"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Masukkan kode token"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:placeholder:text-[#64748B]"
            />
          </div>

          {errorMsg && (
            <p className="rounded-lg bg-red-50 p-2.5 text-sm text-red-700 dark:bg-[#3F2326] dark:text-[#EA9B9E]">{errorMsg}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-900 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 dark:bg-[#526D9B] dark:hover:bg-[#6482B5] disabled:opacity-60"
          >
            {loading ? "Memverifikasi..." : "Lanjut ke Login"}
          </button>
        </form>
      </div>
    </div>
  );
}