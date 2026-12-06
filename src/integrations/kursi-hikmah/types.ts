import { z } from "zod";

/** Tabur → Kursi Hikmah (SPEC §7.2, kontrak usulan, perlu disepakati). */
export interface KursiHikmahClient {
  readonly kind: "mock" | "real";
  openEnrollment(input: { thalibId: string; classSlug: string; orderId: string }): Promise<{
    khEnrollmentId: string;
    classUrl: string;
  }>;
}

/** Kursi Hikmah → Tabur: tipe kejadian webhook. */
export const KH_EVENT_TYPES = [
  "enrollment.opened",
  "video.progress",
  "stage.changed",
  "live.attended",
  "idea.submitted",
  "work.submitted",
] as const;
export type KhEventType = (typeof KH_EVENT_TYPES)[number];

const base = {
  id: z.string().min(1).max(200),
  occurredAt: z.string().datetime({ offset: true }),
  thalibId: z.string().min(1),
  classSlug: z.string().min(1),
};

// TODO(kursi-hikmah): daftar tipe kejadian dan bentuk data perlu disepakati.
export const khEventSchema = z.discriminatedUnion("type", [
  z.object({ ...base, type: z.literal("enrollment.opened"), data: z.object({ khEnrollmentId: z.string() }) }),
  z.object({
    ...base,
    type: z.literal("video.progress"),
    data: z.object({ videoId: z.string(), percent: z.number().min(0).max(100) }),
  }),
  z.object({ ...base, type: z.literal("stage.changed"), data: z.object({ stage: z.string() }) }),
  z.object({ ...base, type: z.literal("live.attended"), data: z.object({ sessionId: z.string() }) }),
  z.object({
    ...base,
    type: z.literal("idea.submitted"),
    data: z.object({ ideaId: z.string(), ayatRef: z.string(), bidang: z.string(), text: z.string().default("") }),
  }),
  z.object({
    ...base,
    type: z.literal("work.submitted"),
    data: z.object({
      workId: z.string(),
      title: z.string().min(1),
      body: z.string(),
      ayatRef: z.string().min(1),
      bidang: z.string().min(1),
      /** Cara tanam (boleh lebih dari satu). */
      methods: z.array(z.string()).default([]),
      /**
       * Berkas asli yang diunggah di tiruan KH (id berkas Tabur).
       * TODO(kursi-hikmah): KH sungguhan perlu mengirim berkasnya (mis. URL bertanda tangan); kontrak belum ada.
       */
      fileId: z.string().uuid().optional(),
    }),
  }),
]);
export type KhEvent = z.infer<typeof khEventSchema>;
