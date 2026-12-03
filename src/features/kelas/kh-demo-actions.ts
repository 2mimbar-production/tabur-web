"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { env } from "@/lib/env";
import { assertUser } from "@/lib/auth/session";
import { sendMockKhEvent } from "@/integrations/kursi-hikmah/mock";
import { k } from "@/content/kamus";
import { getClassBySlug, getEnrollment } from "./service";

export type KhState = { ok?: string; error?: string } | null;

/**
 * Aksi tiruan ruang kelas Kursi Hikmah. Setiap aksi memanggil webhook Tabur
 * yang sama dengan Kursi Hikmah sungguhan (bertanda tangan HMAC).
 */
async function guard(slug: string) {
  if (!env.demoMode) throw new Error("Hanya mode demo");
  const user = await assertUser();
  const c = await getClassBySlug(slug);
  const e = c ? await getEnrollment(c.id, user.id) : null;
  if (!c || !e || e.status !== "terbuka") throw new Error(k.kh.belumTerdaftar);
  return { user, c };
}

const s = (v: FormDataEntryValue | null) => String(v ?? "").trim();

export async function khAction(_prev: KhState, fd: FormData): Promise<KhState> {
  const slug = s(fd.get("slug"));
  try {
    const { user } = await guard(slug);
    const base = { thalibId: user.thalibId, classSlug: slug };
    const kind = s(fd.get("kind"));
    switch (kind) {
      case "video": {
        const percent = z.coerce.number().min(0).max(100).parse(fd.get("percent"));
        await sendMockKhEvent({
          ...base,
          type: "video.progress",
          data: { videoId: s(fd.get("videoId")) || "v1", percent },
        });
        break;
      }
      case "live":
        await sendMockKhEvent({
          ...base,
          type: "live.attended",
          data: { sessionId: s(fd.get("sessionId")) || "live-1" },
        });
        break;
      case "stage":
        await sendMockKhEvent({ ...base, type: "stage.changed", data: { stage: s(fd.get("stage")) } });
        break;
      case "idea": {
        const ayatRef = s(fd.get("ayatRef"));
        const bidang = s(fd.get("bidang"));
        if (!ayatRef || !bidang) return { error: k.tiket.errors.wajib(`${k.kh.ayat} & ${k.kh.bidang}`) };
        await sendMockKhEvent({
          ...base,
          type: "idea.submitted",
          data: { ideaId: `idea_${crypto.randomUUID()}`, ayatRef, bidang, text: s(fd.get("text")) },
        });
        break;
      }
      case "work": {
        const title = s(fd.get("title"));
        if (!title) return { error: k.tiket.errors.wajib(k.kh.judulKarya) };
        const ayatRef = s(fd.get("ayatRef"));
        const bidang = s(fd.get("bidang"));
        if (!ayatRef || !bidang) return { error: k.tiket.errors.wajib(`${k.kh.ayat} & ${k.kh.bidang}`) };
        await sendMockKhEvent({
          ...base,
          type: "work.submitted",
          data: {
            workId: `work_${crypto.randomUUID()}`,
            title,
            body: s(fd.get("body")),
            ayatRef,
            bidang,
            methods: fd.getAll("methods").map(String),
          },
        });
        break;
      }
      default:
        return { error: k.app.gagal };
    }
    revalidatePath(`/demo/kursi-hikmah/${slug}`);
    return { ok: k.kh.terkirim };
  } catch (e) {
    return { error: (e as Error).message || k.app.gagal };
  }
}
