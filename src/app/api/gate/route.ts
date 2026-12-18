import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createGateToken,
  GATE_COOKIE_NAME,
  verifyAccessCode,
} from "@/lib/site-gate";

const schema = z.object({
  code: z.string().trim().min(4).max(128),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: "Format kode token tidak valid." },
        { status: 400 }
      );
    }

    if (!process.env.SITE_ACCESS_CODE?.trim() || !process.env.SITE_GATE_SECRET?.trim()) {
      return NextResponse.json(
        { ok: false, message: "Konfigurasi gate di server belum lengkap." },
        { status: 500 }
      );
    }

    if (!verifyAccessCode(parsed.data.code)) {
      return NextResponse.json(
        { ok: false, message: "Kode token salah." },
        { status: 401 }
      );
    }

    const token = createGateToken(60 * 60 * 12);
    const res = NextResponse.json({ ok: true });
    res.cookies.set(GATE_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    return res;
  } catch {
    return NextResponse.json(
      { ok: false, message: "Gagal memproses verifikasi token." },
      { status: 400 }
    );
  }
}