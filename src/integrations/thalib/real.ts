import type { ThalibAuth, ThalibProfile } from "./types";

/**
 * TODO(kursi-hikmah): spesifikasi teknis Thālib belum ada.
 * Asumsi sementara (SPEC §7.1): OIDC standar dengan discovery di
 * `${THALIB_ISSUER}/.well-known/openid-configuration`, scope `openid profile email phone`.
 * Bila ternyata berbeda, hanya berkas ini yang berubah.
 */
type Discovery = { authorization_endpoint: string; token_endpoint: string; userinfo_endpoint: string };
let cached: Discovery | null = null;

async function discovery(): Promise<Discovery> {
  if (cached) return cached;
  const issuer = process.env.THALIB_ISSUER;
  if (!issuer) throw new Error("THALIB_ISSUER belum diisi");
  const res = await fetch(`${issuer.replace(/\/$/, "")}/.well-known/openid-configuration`);
  if (!res.ok) throw new Error(`Discovery Thālib gagal (${res.status})`);
  cached = (await res.json()) as Discovery;
  return cached;
}

export const thalibReal: ThalibAuth = {
  kind: "real",
  async authorizeUrl({ state, codeChallenge, redirectUri }) {
    const d = await discovery();
    const u = new URL(d.authorization_endpoint);
    u.searchParams.set("response_type", "code");
    u.searchParams.set("client_id", process.env.THALIB_CLIENT_ID ?? "");
    u.searchParams.set("redirect_uri", redirectUri);
    u.searchParams.set("scope", "openid profile email phone");
    u.searchParams.set("state", state);
    u.searchParams.set("code_challenge", codeChallenge);
    u.searchParams.set("code_challenge_method", "S256");
    return u.toString();
  },
  async exchangeCode({ code, codeVerifier, redirectUri }) {
    const d = await discovery();
    const res = await fetch(d.token_endpoint, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        code_verifier: codeVerifier,
        client_id: process.env.THALIB_CLIENT_ID ?? "",
        client_secret: process.env.THALIB_CLIENT_SECRET ?? "",
      }),
    });
    if (!res.ok) throw new Error(`Penukaran kode Thālib gagal (${res.status})`);
    const json = (await res.json()) as { access_token: string };
    return { accessToken: json.access_token };
  },
  async getProfile(accessToken) {
    const d = await discovery();
    const res = await fetch(d.userinfo_endpoint, { headers: { authorization: `Bearer ${accessToken}` } });
    if (!res.ok) throw new Error(`Profil Thālib gagal diambil (${res.status})`);
    const c = (await res.json()) as Record<string, string | undefined>;
    // TODO(kursi-hikmah): sesuaikan nama klaim gender/tanggal lahir/kota.
    const profile: ThalibProfile = {
      thalibId: c.sub!,
      name: c.name ?? "",
      email: c.email ?? "",
      phone: c.phone_number,
      gender: c.gender === "akhwat" || c.gender === "female" ? "akhwat" : c.gender ? "ikhwan" : undefined,
      birthDate: c.birthdate,
      city: c.locality ?? c.city,
    };
    return profile;
  },
};
