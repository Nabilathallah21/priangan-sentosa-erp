"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  dismissPasswordResetRequestAction,
  listPendingPasswordResetRequestsAction,
  listUsersWithPasswordsForBossAction,
  processPasswordResetByBossAction,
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

type PendingResetRow = {
  id: string;
  userId: string;
  name: string;
  username: string;
  email: string;
  role: string;
  reason: string | null;
  createdAt: string;
  expiresAt: string;
};

function formatWaktu(iso: string): string {
  try {
    return new Date(iso).toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function BossUsersVaultPanel() {
  const router = useRouter();
  const [rows, setRows] = useState<BossUserRow[]>([]);
  const [pendingResets, setPendingResets] = useState<PendingResetRow[]>([]);
  const [visibleMap, setVisibleMap] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busyReqId, setBusyReqId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeRequest, setActiveRequest] = useState<PendingResetRow | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [savingReset, setSavingReset] = useState(false);

  async function loadAll() {
    setLoading(true);
    setErrorMsg(null);
    const [usersRes, resetsRes] = await Promise.all([
      listUsersWithPasswordsForBossAction(),
      listPendingPasswordResetRequestsAction(),
    ]);
    setLoading(false);

    if (!usersRes.ok) {
      setErrorMsg(usersRes.error?.message || "Gagal memuat data pengguna.");
    } else {
      setRows(usersRes.data);
    }

    if (!resetsRes.ok) {
      setErrorMsg((prev) => prev ?? (resetsRes.error?.message || "Gagal memuat permintaan reset password."));
    } else {
      setPendingResets(resetsRes.data);
    }
  }

  useEffect(() => {
    void loadAll();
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
      setErrorMsg(res.error?.message || "Gagal membuat permintaan reset.");
      return;
    }

    setNotice(res.data.message);
    await loadAll();
    router.refresh();
  }

  function openResetModal(req: PendingResetRow) {
    setActiveRequest(req);
    setNewPassword("");
    setConfirmPassword("");
    setShowNewPassword(false);
    setModalError(null);
  }

  async function handleProcessReset(e: React.FormEvent) {
    e.preventDefault();
    if (!activeRequest) return;
    setModalError(null);

    if (newPassword.length < 8) {
      setModalError("Password minimal 8 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setModalError("Konfirmasi password tidak sama.");
      return;
    }

    setSavingReset(true);
    const res = await processPasswordResetByBossAction({
      requestId: activeRequest.id,
      newPassword,
    });
    setSavingReset(false);

    if (!res.ok) {
      setModalError(res.error?.message || "Gagal menyimpan password baru.");
      return;
    }

    const targetUsername = activeRequest.username;
    setActiveRequest(null);
    setNotice(`Password baru untuk ${targetUsername} berhasil disimpan.`);
    await loadAll();
    router.refresh();
  }

  async function handleDismiss(req: PendingResetRow) {
    if (!window.confirm(`Tutup permintaan reset password untuk ${req.username}?`)) return;
    setBusyReqId(req.id);
    setNotice(null);
    setErrorMsg(null);

    const res = await dismissPasswordResetRequestAction({ requestId: req.id });
    setBusyReqId(null);

    if (!res.ok) {
      setErrorMsg(res.error?.message || "Gagal menutup permintaan reset.");
      return;
    }

    setNotice(`Permintaan reset untuk ${req.username} telah ditutup.`);
    await loadAll();
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm dark:border-[#334155] dark:bg-[#1E293B]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
                Permintaan Reset Password Masuk
              </h2>
              {pendingResets.length > 0 && (
                <span className="rounded-full bg-[#F4DFDF] px-2 py-0.5 text-[11px] font-semibold text-[#BB6D70] dark:bg-[#3F2326] dark:text-[#EA9B9E]">
                  {pendingResets.length} Menunggu
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-[#94A3B8]">
              Daftar permintaan reset password aktif (berlaku 30 menit) yang bisa langsung diproses BOSS.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#334155] dark:text-[#E2E8F0] dark:hover:bg-[#334155]"
          >
            Muat Ulang
          </button>
        </div>

        {loading ? (
          <p className="mt-4 text-xs text-slate-500 dark:text-[#94A3B8]">Memuat permintaan reset...</p>
        ) : pendingResets.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-500 dark:border-[#334155] dark:text-[#94A3B8]">
            Tidak ada permintaan reset password yang menunggu.
          </p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {pendingResets.map((req) => (
              <div
                key={req.id}
                className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-[#F7F8FA] p-3 sm:flex-row sm:items-center sm:justify-between dark:border-[#334155] dark:bg-[#0F172A]/60"
              >
                <div className="min-w-0 space-y-0.5 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900 dark:text-[#F1F5F9]">
                      {req.name} ({req.username})
                    </span>
                    <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-800 dark:bg-[#334155] dark:text-[#E2E8F0]">
                      {req.role}
                    </span>
                  </div>
                  {req.reason && (
                    <p className="text-slate-700 dark:text-[#CBD5E1]">Alasan: {req.reason}</p>
                  )}
                  <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                    Diajukan: {formatWaktu(req.createdAt)} {"\u2022"} Berlaku s.d. {formatWaktu(req.expiresAt)}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openResetModal(req)}
                    className="rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 dark:bg-[#526D9B] dark:hover:bg-[#6482B5]"
                  >
                    Set Password Baru
                  </button>
                  <button
                    type="button"
                    disabled={busyReqId === req.id}
                    onClick={() => void handleDismiss(req)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#334155] dark:text-[#E2E8F0] dark:hover:bg-[#334155] disabled:opacity-60"
                  >
                    {busyReqId === req.id ? "Menutup..." : "Tutup"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm dark:border-[#334155] dark:bg-[#1E293B]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
              Vault Password Pengguna (Khusus BOSS)
            </h2>
            <p className="text-xs text-slate-600 dark:text-[#94A3B8]">
              Menampilkan akun Boss, Admin Gudang, Admin Online A, dan Admin Online B.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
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
              onClick={() => void loadAll()}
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
                            {busyId === u.id ? "Memproses..." : "Buat Reset"}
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

      {activeRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-3 sm:p-4 dark:bg-black/60">
          <div className="my-auto max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 sm:p-6 shadow-lg dark:border-[#334155] dark:bg-[#1E293B]">
            <h3 className="text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
              Set Password Baru
            </h3>
            <p className="mt-1 text-xs text-slate-600 dark:text-[#94A3B8]">
              Akun: <b>{activeRequest.name}</b> ({activeRequest.username} {"\u2022"} {activeRequest.role})
            </p>

            <form onSubmit={handleProcessReset} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-[#CBD5E1]">
                  Password Baru
                </label>
                <input
                  type={showNewPassword ? "text" : "password"}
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
                  type={showNewPassword ? "text" : "password"}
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
                  checked={showNewPassword}
                  onChange={(e) => setShowNewPassword(e.target.checked)}
                />
                Tampilkan password
              </label>

              {modalError && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-[#3F2326] dark:text-[#EA9B9E]">
                  {modalError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveRequest(null)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#334155] dark:text-[#E2E8F0] dark:hover:bg-[#334155]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingReset}
                  className="rounded-lg bg-blue-900 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 dark:bg-[#526D9B] dark:hover:bg-[#6482B5] disabled:opacity-60"
                >
                  {savingReset ? "Menyimpan..." : "Simpan Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}