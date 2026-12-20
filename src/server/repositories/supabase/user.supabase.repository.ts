import "server-only";
import bcrypt from "bcryptjs";
import { UserRepository } from "../contracts/user.repository";
import { UserDTO, UserRole } from "@/types/dto";
import { PaginatedQuery, PaginatedResult } from "@/types/pagination";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { AppError } from "@/lib/errors";

const USER_PUBLIC_COLUMNS = "id, name, username, email, role, is_active, created_at";
const USER_AUTH_COLUMNS = `${USER_PUBLIC_COLUMNS}, password_hash`;

interface UserPublicRow {
  id: string;
  name: string;
  username: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

interface UserAuthRow extends UserPublicRow {
  password_hash: string;
}

function mapUser(row: UserPublicRow): UserDTO {
  return {
    id: row.id,
    name: row.name,
    username: row.username,
    email: row.email,
    role: row.role,
    isActive: row.is_active,
    createdAt: row.created_at,
  };
}

function sanitizeSearch(raw: string): string {
  return raw.replace(/[,()"'\\;%_*]/g, " ").trim().slice(0, 100);
}

export class SupabaseUserRepository implements UserRepository {
  async findByIdentifier(identifier: string): Promise<UserDTO | null> {
    const clean = identifier.trim().toLowerCase();
    if (!clean || clean.length > 254) return null;

    const sb = getSupabaseAdmin();
    const field = clean.includes("@") ? "email" : "username";
    const { data, error } = await sb
      .from("users")
      .select(USER_PUBLIC_COLUMNS)
      .eq(field, clean)
      .limit(1)
      .maybeSingle();

    if (error || !data) return null;
    return mapUser(data as unknown as UserPublicRow);
  }

  async verifyCredentials(identifier: string, plainPassword: string): Promise<UserDTO | null> {
    const clean = identifier.trim().toLowerCase();
    if (!clean || clean.length > 254 || !plainPassword || plainPassword.length > 200) {
      return null;
    }

    const sb = getSupabaseAdmin();
    const field = clean.includes("@") ? "email" : "username";
    const { data, error } = await sb
      .from("users")
      .select(USER_AUTH_COLUMNS)
      .eq(field, clean)
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();

    if (error || !data) return null;
    const row = data as unknown as UserAuthRow;
    const valid = await bcrypt.compare(plainPassword, row.password_hash);
    if (!valid) return null;
    return mapUser(row);
  }

  async listUsers(query: PaginatedQuery<{ role?: UserRole; isActive?: boolean }>): Promise<PaginatedResult<UserDTO>> {
    const sb = getSupabaseAdmin();
    const page = Math.max(1, query.page || 1);
    const pageSize = Math.min(Math.max(1, query.pageSize || 20), 100);
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    let req = sb
      .from("users")
      .select(USER_PUBLIC_COLUMNS, { count: "exact" })
      .order("created_at", { ascending: false });

    if (query.search) {
      const s = sanitizeSearch(query.search);
      if (s) {
        req = req.or(`name.ilike.%${s}%,username.ilike.%${s}%,email.ilike.%${s}%`);
      }
    }
    if (query.filters?.role) req = req.eq("role", query.filters.role);
    if (typeof query.filters?.isActive === "boolean") req = req.eq("is_active", query.filters.isActive);

    const { data, count, error } = await req.range(from, to);
    if (error) {
      console.error("[listUsers]", error);
      throw new AppError("INTERNAL_ERROR", "Gagal memuat daftar pengguna.");
    }

    return {
      items: ((data ?? []) as unknown as UserPublicRow[]).map(mapUser),
      total: count ?? 0,
      page,
      pageSize,
    };
  }

  async createUser(data: {
    name: string;
    username: string;
    email: string;
    passwordHash: string;
    role: UserRole;
  }): Promise<UserDTO> {
    const sb = getSupabaseAdmin();
    const { data: inserted, error } = await sb
      .from("users")
      .insert({
        name: data.name.trim(),
        username: data.username.trim().toLowerCase(),
        email: data.email.trim().toLowerCase(),
        password_hash: data.passwordHash,
        role: data.role,
        is_active: true,
      })
      .select(USER_PUBLIC_COLUMNS)
      .single();

    if (error || !inserted) {
      console.error("[createUser]", error);
      throw new AppError(
        "INTERNAL_ERROR",
        error?.code === "23505"
          ? "Username atau email sudah terdaftar."
          : "Gagal membuat pengguna baru."
      );
    }
    return mapUser(inserted as unknown as UserPublicRow);
  }

  async updateUserStatus(id: string, isActive: boolean): Promise<UserDTO> {
    const sb = getSupabaseAdmin();
    const { data: updated, error } = await sb
      .from("users")
      .update({ is_active: isActive })
      .eq("id", id)
      .select(USER_PUBLIC_COLUMNS)
      .single();

    if (error || !updated) {
      console.error("[updateUserStatus]", error);
      throw new AppError("INTERNAL_ERROR", "Gagal memperbarui status pengguna.");
    }
    return mapUser(updated as unknown as UserPublicRow);
  }

  async deleteUser(id: string): Promise<void> {
    const sb = getSupabaseAdmin();
    const { error } = await sb.from("users").delete().eq("id", id);
    if (error) {
      console.error("[deleteUser]", error);
      if (error.code === "23503") {
        throw new AppError("INVALID_STATE", "Pengguna tidak dapat dihapus karena masih terhubung dengan data lain. Nonaktifkan akun saja.");
      }
      throw new AppError("INTERNAL_ERROR", "Gagal menghapus pengguna.");
    }
  }
}