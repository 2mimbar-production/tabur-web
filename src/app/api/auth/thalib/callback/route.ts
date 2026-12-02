import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { thalib } from "@/integrations/thalib";
import { env } from "@/lib/env";
import { signIn } from "@/features/akun/login";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const jar = await cookies();
  const raw = jar.get("thalib_oidc")?.value;
  jar.delete("thalib_oidc");
  try {
    const saved = raw ? (JSON.parse(raw) as { state: string; verifier: string; lanjut: string }) : null;
    const code = url.searchParams.get("code");
    if (!saved || !code || url.searchParams.get("state") !== saved.state) throw new Error("state tidak cocok");
    const { accessToken } = await thalib.exchangeCode({
      code,
      codeVerifier: saved.verifier,
      redirectUri: `${env.appUrl}/api/auth/thalib/callback`,
    });
    const profile = await thalib.getProfile(accessToken);
    await signIn(profile, "thalib");
    const next = saved.lanjut.startsWith("/") && !saved.lanjut.startsWith("//") ? saved.lanjut : "/";
    return NextResponse.redirect(new URL(next, env.appUrl));
  } catch (e) {
    console.error("[thalib] callback gagal", e);
    return NextResponse.redirect(new URL("/masuk?galat=1", env.appUrl));
  }
}
