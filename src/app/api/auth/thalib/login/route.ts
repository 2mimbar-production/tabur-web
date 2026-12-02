import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { thalib } from "@/integrations/thalib";
import { env } from "@/lib/env";

/** Mulai OIDC authorization code flow + PKCE ke Thālib. */
export async function GET(req: Request) {
  if (thalib.kind !== "real") return NextResponse.redirect(new URL("/masuk", req.url));
  const lanjut = new URL(req.url).searchParams.get("lanjut") ?? "/";
  const state = randomBytes(16).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const url = await thalib.authorizeUrl({
    state,
    codeChallenge: challenge,
    redirectUri: `${env.appUrl}/api/auth/thalib/callback`,
  });
  const res = NextResponse.redirect(url);
  res.cookies.set("thalib_oidc", JSON.stringify({ state, verifier, lanjut }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 600,
    path: "/api/auth/thalib",
  });
  return res;
}
