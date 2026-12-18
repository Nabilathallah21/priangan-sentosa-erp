import "server-only";
import crypto from "crypto";
import { cookies } from "next/headers";

export const GATE_COOKIE_NAME = "ps_erp_gate";

function getSecret(): string {
  const secret =
    process.env.SITE_GATE_SECRET?.trim() ||
    process.env.AUTH_SECRET?.trim() ||
    process.env.NEXTAUTH_SECRET?.trim();
  if (!secret) {
    throw new Error("SITE_GATE_SECRET atau AUTH_SECRET belum dikonfigurasi.");
  }
  return secret;
}

export function createGateToken(ttlSeconds = 60 * 60 * 12): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = Buffer.from(JSON.stringify({ exp, v: 1 })).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyGateToken(token: string | undefined | null): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;

  try {
    const expectedSig = crypto
      .createHmac("sha256", getSecret())
      .update(payload)
      .digest("base64url");

    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return false;
    }

    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      exp?: number;
    };
    if (!parsed.exp || typeof parsed.exp !== "number") return false;
    return Math.floor(Date.now() / 1000) < parsed.exp;
  } catch {
    return false;
  }
}

export function verifyAccessCode(inputCode: string): boolean {
  const configured = process.env.SITE_ACCESS_CODE?.trim();
  if (!configured) return false;
  const a = Buffer.from(inputCode.trim(), "utf8");
  const b = Buffer.from(configured, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function hasValidGateCookie(): Promise<boolean> {
  const store = await cookies();
  return verifyGateToken(store.get(GATE_COOKIE_NAME)?.value);
}