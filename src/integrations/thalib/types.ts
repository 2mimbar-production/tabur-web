export type ThalibProfile = {
  thalibId: string;
  name: string;
  email: string;
  phone?: string;
  gender?: "ikhwan" | "akhwat";
  birthDate?: string;
  city?: string;
};

export interface ThalibAuth {
  readonly kind: "mock" | "real";
  /** real: OIDC authorization code flow; mock: pilih akun demo */
  getProfile(accessToken: string): Promise<ThalibProfile>;
  /** URL untuk memulai login (real). Mock mengembalikan /masuk. */
  authorizeUrl(input: { state: string; codeChallenge: string; redirectUri: string }): Promise<string>;
  /** Tukar authorization code dengan access token (real). */
  exchangeCode(input: { code: string; codeVerifier: string; redirectUri: string }): Promise<{ accessToken: string }>;
}
