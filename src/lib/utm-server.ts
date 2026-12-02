import "server-only";
import { cookies } from "next/headers";
import { UTM_COOKIE, parseUtmCookie } from "./utm";

export async function getUtm() {
  return parseUtmCookie((await cookies()).get(UTM_COOKIE)?.value);
}
