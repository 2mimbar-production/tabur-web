export const UTM_COOKIE = "tabur_utm";
export const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;

export function parseUtmCookie(v: string | undefined): Record<string, string> {
  if (!v) return {};
  try {
    const o = JSON.parse(decodeURIComponent(v));
    return typeof o === "object" && o ? o : {};
  } catch {
    return {};
  }
}
