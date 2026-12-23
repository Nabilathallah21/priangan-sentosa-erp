"use server";

import crypto from "crypto";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { requirePermission } from "@/lib/permissions";
import { AppError, toActionError } from "@/lib/errors";
import { ActionResult } from "@/types/action";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { encryptPasswordForBoss, decryptPasswordForBoss } from "@/lib/password-vault";
import { sendBossResetLinkEmail } from "@/lib/mailer";

const requestSchema = z.object({
  identifier: z.string().trim().min(2).max(254),
  reason: z.string().trim().max(300).optional(),
});

const confirmSchema = z.object({
  token: z.string().trim().min(20).max(256),
  newPassword: z.string().min(8, "Password minimal 8 karakter.").max(200),
});

const bossProcessSchema = z.object({
  requestId: z.string().trim().min(1, "ID permintaan tidak valid."),
  newPassword: z.string().min(8, "Password minimal 8 karakter.").max(200),
});

const bossDismissSchema = z.object({
  requestId: z.string().trim().min(1, "ID permintaan tidak valid."),
});

function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function resolveAppUrl(): string {
  const direct = process.env.APP_URL?.trim() || process.env.NEXTAUTH_URL?.trim();
  if (direct) return direct.replace(/\/+$/, "");

  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd) return `https://${vercelProd.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;

  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) return `https://${vercelUrl.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;

  return "http://localhost:3000";
}

function actorIdFromSession(user: { id?: string; username?: string }): string {
  return user.id || user.username || "boss";
}

export async function requestPasswordResetToBossAction(raw: {
  identifier: string;
  reason?: string;
}): Promise<ActionResult<{ message: string; emailDelivered?: boolean }>> {
  try {
    const parsed = requestSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Username atau email tidak valid.");
    }

    const session = await auth();
    const isBossCaller = session?.user?.role === "BOSS";
    const hasApiKey = Boolean(process.env.RESEND_API_KEY?.trim());

    const clean = parsed.data.identifier.toLowerCase();
    const field = clean.includes("@") ? "email" : "username";
    const sb = getSupabaseAdmin();

    const { data: target, error: targetErr } = await sb
      .from("users")
      .select("id, name, username, email, role, is_active")
      .eq(field, clean)
      .eq("is_active", true)
      .maybeSingle();

    if (targetErr) {
      console.error("[requestPasswordResetToBossAction:target]", targetErr);
      throw new AppError("INTERNAL_ERROR", "Gagal memeriksa data akun.");
    }

    let emailDelivered = false;
    let mailError: string | undefined;

    if (target) {
      const { data: bosses } = await sb
        .from("users")
        .select("email")
        .eq("role", "BOSS")
        .eq("is_active", true);

      const bossEmails = Array.from(
        new Set(
          [
            ...(bosses ?? []).map((b) => b.email),
            process.env.BOSS_RESET_EMAIL || "priangansentosa0@gmail.com",
          ]
            .map((e) => (e || "").trim().toLowerCase())
            .filter(Boolean)
        )
      );

      const rawToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = sha256(rawToken);
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

      const { error: expireErr } = await sb
        .from("password_reset_requests")
        .update({ status: "EXPIRED" })
        .eq("user_id", target.id)
        .eq("status", "PENDING");

      if (expireErr) {
        console.error("[requestPasswordResetToBossAction:expire]", expireErr);
      }

      const { error: insertErr } = await sb.from("password_reset_requests").insert({
        user_id: target.id,
        token_hash: tokenHash,
        status: "PENDING",
        reason: parsed.data.reason ?? null,
        expires_at: expiresAt,
      });

      if (insertErr) {
        console.error("[requestPasswordResetToBossAction:insert]", insertErr);
        throw new AppError("INTERNAL_ERROR", "Gagal menyimpan permintaan reset password.");
      }

      revalidatePath("/boss/master/pengguna");
      revalidatePath("/boss", "layout");

      const resetUrl = `${resolveAppUrl()}/reset-password?token=${rawToken}`;
      const mailRes = await sendBossResetLinkEmail({
        bossEmails,
        targetName: target.name,
        targetUsername: target.username,
        targetRole: target.role,
        resetUrl,
        reason: parsed.data.reason,
      });

      emailDelivered = mailRes.delivered;
      mailError = mailRes.error;
    }

    const message = isBossCaller
      ? emailDelivered
        ? "Link reset sudah dikirim ke email BOSS dan tercatat di daftar permintaan."
        : `Permintaan tercatat di dashboard BOSS, namun email belum terkirim${mailError ? ` (${mailError})` : ""}. Anda tetap bisa langsung klik Set Password Baru di daftar permintaan.`
      : hasApiKey
        ? target && !emailDelivered
          ? "Permintaan tercatat di dashboard BOSS, namun pengiriman email sedang terkendala. Silakan konfirmasi langsung ke BOSS."
          : "Jika akun terdaftar dan aktif, permintaan reset password telah dicatat di dashboard BOSS dan dikirim ke email BOSS."
        : "Jika akun terdaftar dan aktif, permintaan reset password telah dicatat di dashboard BOSS. Notifikasi email belum aktif, silakan konfirmasi ke BOSS.";

    return {
      ok: true,
      data: { message, emailDelivered },
    };
  } catch (err) {
    return toActionError(err);
  }
}

export async function confirmPasswordResetAction(raw: {
  token: string;
  newPassword: string;
}): Promise<ActionResult<{ ok: true }>> {
  try {
    const parsed = confirmSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Input tidak valid.");
    }

    const sb = getSupabaseAdmin();
    const tokenHash = sha256(parsed.data.token);
    const nowIso = new Date().toISOString();

    const { data: reqRow, error: findErr } = await sb
      .from("password_reset_requests")
      .select("id, user_id, status, expires_at, used_at")
      .eq("token_hash", tokenHash)
      .eq("status", "PENDING")
      .is("used_at", null)
      .gt("expires_at", nowIso)
      .maybeSingle();

    if (findErr) {
      console.error("[confirmPasswordResetAction:find]", findErr);
      throw new AppError("INTERNAL_ERROR", "Gagal memvalidasi token reset.");
    }

    if (!reqRow) {
      throw new AppError("INVALID_STATE", "Token reset tidak valid atau sudah kedaluwarsa.");
    }

    const passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
    const passwordEnc = encryptPasswordForBoss(parsed.data.newPassword);

    const { error: updErr } = await sb
      .from("users")
      .update({ password_hash: passwordHash, password_enc: passwordEnc })
      .eq("id", reqRow.user_id);

    if (updErr) {
      console.error("[confirmPasswordResetAction:updateUser]", updErr);
      throw new AppError("INTERNAL_ERROR", "Gagal memperbarui password.");
    }

    const { error: completeErr } = await sb
      .from("password_reset_requests")
      .update({ status: "COMPLETED", used_at: nowIso })
      .eq("id", reqRow.id);

    if (completeErr) {
      console.error("[confirmPasswordResetAction:complete]", completeErr);
    }

    const { error: auditErr } = await sb.from("audit_logs").insert({
      actor_id: reqRow.user_id,
      actor_name: "reset-token",
      actor_role: "BOSS",
      module: "master_users",
      action: "PASSWORD_RESET_COMPLETED",
      entity_id: reqRow.user_id,
      new_value: "completed_via_boss_email_token",
      created_at: nowIso,
    });

    if (auditErr) {
      console.error("[confirmPasswordResetAction:audit]", auditErr);
    }

    revalidatePath("/boss/master/pengguna");
    revalidatePath("/boss", "layout");
    return { ok: true, data: { ok: true } };
  } catch (err) {
    return toActionError(err);
  }
}

export async function listPendingPasswordResetRequestsAction(): Promise<
  ActionResult<Array<{
    id: string;
    userId: string;
    name: string;
    username: string;
    email: string;
    role: string;
    reason: string | null;
    createdAt: string;
    expiresAt: string;
  }>>
> {
  try {
    const session = await auth();
    if (!session?.user) throw new AppError("UNAUTHORIZED", "Silakan login terlebih dahulu.");
    requirePermission(session.user.role, "master_users", "view");
    if (session.user.role !== "BOSS") {
      throw new AppError("FORBIDDEN", "Halaman ini khusus BOSS.");
    }

    const sb = getSupabaseAdmin();
    const nowIso = new Date().toISOString();

    const { data: reqs, error } = await sb
      .from("password_reset_requests")
      .select("id, user_id, reason, created_at, expires_at")
      .eq("status", "PENDING")
      .is("used_at", null)
      .gt("expires_at", nowIso)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[listPendingPasswordResetRequestsAction]", error);
      throw new AppError("INTERNAL_ERROR", "Gagal memuat permintaan reset password.");
    }

    if (!reqs || reqs.length === 0) {
      return { ok: true, data: [] };
    }

    const userIds = Array.from(new Set(reqs.map((r) => r.user_id)));
    const { data: users } = await sb
      .from("users")
      .select("id, name, username, email, role")
      .in("id", userIds);

    const userMap = new Map((users ?? []).map((u) => [u.id, u]));

    return {
      ok: true,
      data: reqs.map((r) => {
        const u = userMap.get(r.user_id);
        return {
          id: r.id,
          userId: r.user_id,
          name: u?.name ?? "(akun tidak ditemukan)",
          username: u?.username ?? "-",
          email: u?.email ?? "-",
          role: u?.role ?? "-",
          reason: r.reason ?? null,
          createdAt: r.created_at,
          expiresAt: r.expires_at,
        };
      }),
    };
  } catch (err) {
    return toActionError(err);
  }
}

export async function processPasswordResetByBossAction(raw: {
  requestId: string;
  newPassword: string;
}): Promise<ActionResult<{ ok: true }>> {
  try {
    const session = await auth();
    if (!session?.user) throw new AppError("UNAUTHORIZED", "Silakan login terlebih dahulu.");
    requirePermission(session.user.role, "master_users", "view");
    if (session.user.role !== "BOSS") {
      throw new AppError("FORBIDDEN", "Halaman ini khusus BOSS.");
    }

    const parsed = bossProcessSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Input tidak valid.");
    }

    const sb = getSupabaseAdmin();
    const nowIso = new Date().toISOString();

    const { data: reqRow, error: findErr } = await sb
      .from("password_reset_requests")
      .select("id, user_id, status, expires_at, used_at")
      .eq("id", parsed.data.requestId)
      .eq("status", "PENDING")
      .is("used_at", null)
      .gt("expires_at", nowIso)
      .maybeSingle();

    if (findErr) {
      console.error("[processPasswordResetByBossAction:find]", findErr);
      throw new AppError("INTERNAL_ERROR", "Gagal memeriksa permintaan reset.");
    }

    if (!reqRow) {
      throw new AppError("INVALID_STATE", "Permintaan reset sudah diproses atau kedaluwarsa.");
    }

    const passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
    const passwordEnc = encryptPasswordForBoss(parsed.data.newPassword);

    const { error: updErr } = await sb
      .from("users")
      .update({ password_hash: passwordHash, password_enc: passwordEnc })
      .eq("id", reqRow.user_id);

    if (updErr) {
      console.error("[processPasswordResetByBossAction:updateUser]", updErr);
      throw new AppError("INTERNAL_ERROR", "Gagal memperbarui password pengguna.");
    }

    const { error: completeErr } = await sb
      .from("password_reset_requests")
      .update({ status: "COMPLETED", used_at: nowIso })
      .eq("id", reqRow.id);

    if (completeErr) {
      console.error("[processPasswordResetByBossAction:complete]", completeErr);
    }

    const { error: auditErr } = await sb.from("audit_logs").insert({
      actor_id: actorIdFromSession(session.user),
      actor_name: session.user.name ?? session.user.username,
      actor_role: "BOSS",
      module: "master_users",
      action: "PASSWORD_RESET_BY_BOSS",
      entity_id: reqRow.user_id,
      new_value: "completed_in_boss_dashboard",
      created_at: nowIso,
    });

    if (auditErr) {
      console.error("[processPasswordResetByBossAction:audit]", auditErr);
    }

    revalidatePath("/boss/master/pengguna");
    revalidatePath("/boss", "layout");
    return { ok: true, data: { ok: true } };
  } catch (err) {
    return toActionError(err);
  }
}

export async function dismissPasswordResetRequestAction(raw: {
  requestId: string;
}): Promise<ActionResult<{ ok: true }>> {
  try {
    const session = await auth();
    if (!session?.user) throw new AppError("UNAUTHORIZED", "Silakan login terlebih dahulu.");
    requirePermission(session.user.role, "master_users", "view");
    if (session.user.role !== "BOSS") {
      throw new AppError("FORBIDDEN", "Halaman ini khusus BOSS.");
    }

    const parsed = bossDismissSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Input tidak valid.");
    }

    const sb = getSupabaseAdmin();
    const nowIso = new Date().toISOString();

    const { error } = await sb
      .from("password_reset_requests")
      .update({ status: "EXPIRED" })
      .eq("id", parsed.data.requestId)
      .eq("status", "PENDING");

    if (error) {
      console.error("[dismissPasswordResetRequestAction]", error);
      throw new AppError("INTERNAL_ERROR", "Gagal menutup permintaan reset.");
    }

    const { error: auditErr } = await sb.from("audit_logs").insert({
      actor_id: actorIdFromSession(session.user),
      actor_name: session.user.name ?? session.user.username,
      actor_role: "BOSS",
      module: "master_users",
      action: "PASSWORD_RESET_DISMISSED",
      entity_id: parsed.data.requestId,
      new_value: "dismissed_by_boss",
      created_at: nowIso,
    });

    if (auditErr) {
      console.error("[dismissPasswordResetRequestAction:audit]", auditErr);
    }

    revalidatePath("/boss/master/pengguna");
    revalidatePath("/boss", "layout");
    return { ok: true, data: { ok: true } };
  } catch (err) {
    return toActionError(err);
  }
}

export async function listUsersWithPasswordsForBossAction(): Promise<
  ActionResult<Array<{
    id: string;
    name: string;
    username: string;
    email: string;
    role: string;
    isActive: boolean;
    password: string | null;
  }>>
> {
  try {
    const session = await auth();
    if (!session?.user) throw new AppError("UNAUTHORIZED", "Silakan login terlebih dahulu.");
    requirePermission(session.user.role, "master_users", "view");
    if (session.user.role !== "BOSS") {
      throw new AppError("FORBIDDEN", "Halaman ini khusus BOSS.");
    }

    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from("users")
      .select("id, name, username, email, role, is_active, password_enc")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[listUsersWithPasswordsForBossAction]", error);
      throw new AppError("INTERNAL_ERROR", "Gagal memuat daftar pengguna.");
    }

    return {
      ok: true,
      data: (data ?? []).map((u) => ({
        id: u.id,
        name: u.name,
        username: u.username,
        email: u.email,
        role: u.role,
        isActive: u.is_active,
        password: decryptPasswordForBoss(u.password_enc),
      })),
    };
  } catch (err) {
    return toActionError(err);
  }
}