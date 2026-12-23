import { NextRequest, NextResponse } from "next/server";

const GATE_COOKIE_NAME = "ps_erp_gate";

function getEdgeSecret(): string | null {
  return (
    process.env.SITE_GATE_SECRET?.trim() ||
    process.env.AUTH_SECRET?.trim() ||
    process.env.NEXTAUTH_SECRET?.trim() ||
    null
  );
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function isValidGateCookieEdge(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const secret = getEdgeSecret();
  if (!secret) return false;

  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;

  try {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const mac = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
    const expected = toBase64Url(new Uint8Array(mac));
    if (sig !== expected) return false;

    const norm = payload.replace(/-/g, "+").replace(/_/g, "/");
    const json = atob(norm);
    const data = JSON.parse(json) as { exp?: number };
    return typeof data.exp === "number" && Math.floor(Date.now() / 1000) < data.exp;
  } catch {
    return false;
  }
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (
    pathname.startsWith("/gate") ||
    pathname.startsWith("/api/gate") ||
    pathname.startsWith("/reset-password") ||
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico"
  ) {
    return NextResponse.next();
  }

  const cookieVal = req.cookies.get(GATE_COOKIE_NAME)?.value;
  const ok = await isValidGateCookieEdge(cookieVal);

  if (!ok) {
    const gateUrl = new URL("/gate", req.url);
    return NextResponse.redirect(gateUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};