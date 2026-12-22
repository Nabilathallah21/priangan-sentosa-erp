"use client";

import { useEffect, useState } from "react";
import {
  listUsersWithPasswordsForBossAction,
  requestPasswordResetToBossAction,
} from "@/server/actions/password-reset.actions";

type BossUserRow = {
  id: string;
  name: string;
  username: string;
  email: string;
  role: string;
  isActive: boolean;
  password: string | null;
};

export function BossUsersVaultPanel() {
  const [rows, setRows] = useState<BossUserRow[]>([]);
  const [visibleMap, setVisibleMap] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function loadUsers() {
    setLoading(true);
    setErrorMsg(null);
    const res = await listUsersWithPasswordsForBossAction();
    setLoading(false);
    if (!res.ok) {
      setErrorMsg(res.error?.message || "Gagal memuat data pengguna.");
      return;
    }
    setRows(res.data);
  }

  useEffect(() => {
    void loadUsers();
  }, []);

  function toggleRow(id: string) {
    setVisibleMap((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function toggleAll(show: boolean) {
    const next: Record<string, boolean> = {};
    for (const r of rows) next[r.id] = show;
    setVisibleMap(next);
  }

  async function handleSendResetLink(user: BossUserRow) {
    setBusyId(user.id);
    setNotice(null);
    setErrorMsg(null);

    const res = await requestPasswordResetToBossAction({
      identifier: user.username,
      reason: `Dipicu BOSS untuk ${user.username}`,
    });

    setBusyId(null);
    if (!res.ok) {
      setErrorMsg(res.error?.message || "Gagal mengirim link reset.");
      return;
    }
    setNotice(`Link reset untuk ${user.username} (${user.role}) sudah dikirim ke email BOSS.`);
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#334155] dark:bg-[#1E293B]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
            Vault Password Pengguna (Khusus BOSS)
          </h2>
          <p className="text-xs text-slate-600 dark:text-[#94A3B8]">
            Menampilkan akun Boss, Admin Gudang, Admin Online A, dan Admin Online B.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => toggleAll(true)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#334155] dark:text-[#E2E8F0] dark:hover:bg-[#334155]"
          >
            Tampilkan Semua
          </button>
          <button
            type="button"
            onClick={() => toggleAll(false)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#334155] dark:text-[#E2E8F0] dark:hover:bg-[#334155]"
          >
            Sembunyikan Semua
          </button>
          <button
            type="button"
            onClick={() => void loadUsers()}
            className="rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 dark:bg-[#526D9B] dark:hover:bg-[#6482B5]"
          >
            Refresh
          </button>
        </div>
      </div>

      {errorMsg && (
        <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-[#3F2326] dark:text-[#EA9B9E]">{errorMsg}</p>
      )}
      {notice && (
        <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:bg-[#1E3A2F] dark:text-[#86C7A3]">{notice}</p>
      )}

      <div className="mt-4 overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-[#334155] dark:text-[#94A3B8]">
              <th className="py-2.5 pr-3">Nama</th>
              <th className="py-2.5 pr-3">Username</th>
              <th className="py-2.5 pr-3">Role</th>
              <th className="py-2.5 pr-3">Password</th>
              <th className="py-2.5 pr-3">Status</th>
              <th className="py-2.5 text-right">Reset Email BOSS</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="py-6 text-center text-xs text-slate-500 dark:text-[#94A3B8]">
                  Memuat data pengguna...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 text-center text-xs text-slate-500 dark:text-[#94A3B8]">
                  Belum ada data pengguna.
                </td>
              </tr>
            ) : (
              rows.map((u) => {
                const isShown = Boolean(visibleMap[u.id]);
                return (
                  <tr key={u.id} className="border-b border-slate-100 dark:border-[#334155]/60">
                    <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-[#F1F5F9]">{u.name}</td>
                    <td className="py-2.5 pr-3 text-slate-700 dark:text-[#CBD5E1]">{u.username}</td>
                    <td className="py-2.5 pr-3">
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-800 dark:bg-[#334155] dark:text-[#E2E8F0]">
                        {u.role}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-xs text-slate-900 dark:text-[#E2E8F0]">
                      {u.password ? (isShown ? u.password : "••••••••••••") : "(belum tersimpan)"}
                    </td>
                    <td className="py-2.5 pr-3 text-xs">
                      {u.isActive ? (
                        <span className="text-emerald-700 dark:text-[#86C7A3]">Aktif</span>
                      ) : (
                        <span className="text-slate-400 dark:text-[#64748B]">Nonaktif</span>
                      )}
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        {u.password && (
                          <button
                            type="button"
                            onClick={() => toggleRow(u.id)}
                            className="rounded border border-slate-300 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50 dark:border-[#334155] dark:text-[#E2E8F0] dark:hover:bg-[#334155]"
                          >
                            {isShown ? "Hide" : "Show"}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() => void handleSendResetLink(u)}
                          className="rounded bg-blue-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-800 dark:bg-[#526D9B] dark:hover:bg-[#6482B5] disabled:opacity-60"
                        >
                          {busyId === u.id ? "Mengirim..." : "Kirim Link ke BOSS"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}