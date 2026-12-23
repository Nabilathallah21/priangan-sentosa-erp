"use client";

import { useState } from "react";
import Link from "next/link";
import { confirmPasswordResetAction } from "@/server/actions/password-reset.actions";

export function ResetPasswordForm({ token }: { token: string }) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (!token) {
    return (
      <div className="space-y-4">
        <h1 className="text-lg font-bold text-slate-900 dark:text-[#F1F5F9]">Link Reset Tidak Valid</h1>
        <p className="text-sm text-slate-600 dark:text-[#94A3B8]">
          Token reset password tidak ditemukan di URL. Silakan ajukan permintaan reset baru dari halaman login.
        </p>
        <Link
          href="/login"
          className="inline-flex w-full items-center justify-center rounded-lg bg-[#526D9B] px-4 py-2 text-sm font-medium text-white hover:bg-[#425B87]"
        >
          Kembali ke Login
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="space-y-4">
        <h1 className="text-lg font-bold text-slate-900 dark:text-[#F1F5F9]">Password Berhasil Diperbarui</h1>
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-[#1E3A2F] dark:text-[#86C7A3]">
          Password baru sudah aktif. Silakan masuk menggunakan password tersebut.
        </p>
        <Link
          href="/login"
          className="inline-flex w-full items-center justify-center rounded-lg bg-[#526D9B] px-4 py-2 text-sm font-medium text-white hover:bg-[#425B87]"
        >
          Ke Halaman Login
        </Link>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (newPassword.length < 8) {
      setErrorMsg("Password minimal 8 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("Konfirmasi password tidak sama.");
      return;
    }

    setLoading(true);
    const res = await confirmPasswordResetAction({ token, newPassword });
    setLoading(false);

    if (!res.ok) {
      setErrorMsg(res.error?.message || "Gagal memperbarui password.");
      return;
    }

    setDone(true);
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-bold text-slate-900 dark:text-[#F1F5F9]">Buat Password Baru</h1>
        <p className="mt-1 text-xs text-slate-600 dark:text-[#94A3B8]">
          Masukkan password baru minimal 8 karakter. Link ini hanya bisa dipakai satu kali.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-[#CBD5E1]">
            Password Baru
          </label>
          <input
            type={showPassword ? "text" : "password"}
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Minimal 8 karakter"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-[#CBD5E1]">
            Konfirmasi Password Baru
          </label>
          <input
            type={showPassword ? "text" : "password"}
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Ulangi password baru"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9]"
          />
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-[#94A3B8]">
          <input
            type="checkbox"
            checked={showPassword}
            onChange={(e) => setShowPassword(e.target.checked)}
          />
          Tampilkan password
        </label>

        {errorMsg && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-[#3F2326] dark:text-[#EA9B9E]">
            {errorMsg}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-[#526D9B] px-4 py-2 text-sm font-medium text-white hover:bg-[#425B87] disabled:opacity-60"
        >
          {loading ? "Menyimpan..." : "Simpan Password Baru"}
        </button>
      </form>

      <div className="text-center">
        <Link href="/login" className="text-xs font-medium text-[#526D9B] hover:underline dark:text-[#93B4E6]">
          Kembali ke halaman login
        </Link>
      </div>
    </div>
  );
}