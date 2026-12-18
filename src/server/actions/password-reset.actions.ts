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

function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export async function requestPasswordResetToBossAction(raw: {
  identifier: string;
  reason?: string;
}): Promise<ActionResult<{ message: string }>> {
  try {
    const parsed = requestSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Username atau email tidak valid.");
    }

    const clean = parsed.data.identifier.toLowerCase();
    const field = clean.includes("@") ? "email" : "username";
    const sb = getSupabaseAdmin();

    const { data: target } = await sb
      .from("users")
      .select("id, name, username, email, role, is_active")
      .eq(field, clean)
      .eq("is_active", true)
      .maybeSingle();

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

      await sb
        .from("password_reset_requests")
        .update({ status: "EXPIRED" })
        .eq("user_id", target.id)
        .eq("status", "PENDING");

      await sb.from("password_reset_requests").insert({
        user_id: target.id,
        token_hash: tokenHash,
        status: "PENDING",
        reason: parsed.data.reason ?? null,
        expires_at: expiresAt,
      });

      const appUrl = (process.env.APP_URL || process.env.NEXTAUTH_URL || "http://localhost:3000").replace(/\/+$/, "");
      const resetUrl = `${appUrl}/reset-password?token=${rawToken}`;

      await sendBossResetLinkEmail({
        bossEmails,
        targetName: target.name,
        targetUsername: target.username,
        targetRole: target.role,
        resetUrl,
        reason: parsed.data.reason,
      });
    }

    return {
      ok: true,
      data: { message: "Permintaan reset password telah dikirim ke email BOSS untuk diproses." },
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

    const { data: reqRow } = await sb
      .from("password_reset_requests")
      .select("id, user_id, status, expires_at, used_at")
      .eq("token_hash", tokenHash)
      .eq("status", "PENDING")
      .is("used_at", null)
      .gt("expires_at", nowIso)
      .maybeSingle();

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
      console.error("[confirmPasswordResetAction]", updErr);
      throw new AppError("INTERNAL_ERROR", "Gagal memperbarui password.");
    }

    await sb
      .from("password_reset_requests")
      .update({ status: "COMPLETED", used_at: nowIso })
      .eq("id", reqRow.id);

    await sb.from("audit_log").insert({
      actor_id: reqRow.user_id,
      actor_name: "reset-token",
      actor_role: "BOSS",
      module: "master_users",
      action: "PASSWORD_RESET_COMPLETED",
      entity_id: reqRow.user_id,
      new_value: "completed_via_boss_email_token",
      created_at: nowIso,
    });

    revalidatePath("/boss/master/pengguna");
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