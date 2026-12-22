import { NextRequest, NextResponse } from "next/server";
import { identityMask, legacyIdentity, signIdentity, verifyIdentity } from "@/lib/identity/credential";

const TOKEN = "once_anon_token";
const MASK = "once_anon_mask";
const options = { secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge: 31536000 };

export function middleware(req: NextRequest) {
  const existing = req.cookies.get(TOKEN)?.value || "";
  const verified = verifyIdentity(existing);
  const legacy = verified ? null : legacyIdentity(existing);
  const api = req.nextUrl.pathname.startsWith("/api/");
  if (api && !verified && !legacy && existing) {
    return NextResponse.json({ ok: false, error: "INVALID_IDENTITY" }, { status: 401 });
  }
  const raw = verified || legacy || "once_" + crypto.randomUUID().replace(/-/g, "");
  const signed = verified ? existing : signIdentity(raw);
  req.cookies.set(TOKEN, signed);
  req.cookies.set(MASK, identityMask(raw));
  const res = NextResponse.next({ request: { headers: new Headers(req.headers) } });
  if (!verified) res.cookies.set(TOKEN, signed, { ...options, httpOnly: true });
  if (!verified || req.cookies.get(MASK)?.value !== identityMask(raw)) res.cookies.set(MASK, identityMask(raw), { ...options, httpOnly: false });
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
  runtime: "nodejs",
};
