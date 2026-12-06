import "server-only";
import { tautkanBerkas } from "@/features/kebun/berkas";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { classActivity, classes, curation, enrollments, integrationEvents, users, works } from "@/db/schema";
import { createWorkAndTree } from "@/features/kebun/service";
import type { KhEvent } from "@/integrations/kursi-hikmah";
import { track } from "@/lib/analytics";
import { markEnrollmentOpen } from "./service";

export type ProcessResult = { status: "processed" | "duplicate" | "ignored"; reason?: string };

/**
 * Proses kejadian dari Kursi Hikmah (SPEC §6.3, §7.2).
 * Idempoten berdasarkan `id`; kejadian mentah disimpan di integration_events.
 */
export async function processKhEvent(ev: KhEvent, raw: unknown): Promise<ProcessResult> {
  const [stored] = await db
    .insert(integrationEvents)
    .values({ source: "kursi-hikmah", externalId: ev.id, type: ev.type, payload: raw as object })
    .onConflictDoNothing({ target: integrationEvents.externalId })
    .returning();
  if (!stored) return { status: "duplicate" };

  const [row] = await db
    .select({ e: enrollments, u: users })
    .from(enrollments)
    .innerJoin(users, eq(users.id, enrollments.userId))
    .innerJoin(classes, eq(classes.id, enrollments.classId))
    .where(and(eq(users.thalibId, ev.thalibId), eq(classes.slug, ev.classSlug)))
    .limit(1);
  if (!row) {
    await db
      .update(integrationEvents)
      .set({ error: "enrollment tidak ditemukan", processedAt: new Date() })
      .where(eq(integrationEvents.id, stored.id));
    return { status: "ignored", reason: "enrollment tidak ditemukan" };
  }
  const { e, u } = row;
  const occurredAt = new Date(ev.occurredAt);

  if (ev.type === "enrollment.opened") {
    await markEnrollmentOpen(e.id, { khEnrollmentId: ev.data.khEnrollmentId });
  } else {
    await db.transaction(async (tx) => {
      await tx.insert(classActivity).values({ enrollmentId: e.id, type: ev.type, data: ev.data, occurredAt });
      switch (ev.type) {
        case "video.progress":
          await tx
            .update(enrollments)
            .set({ lastVideo: { videoId: ev.data.videoId, percent: ev.data.percent, at: ev.occurredAt } })
            .where(eq(enrollments.id, e.id));
          await track("video.progress", { classId: e.classId, ...ev.data }, u.id, tx);
          break;
        case "stage.changed":
          await tx.update(enrollments).set({ stage: ev.data.stage }).where(eq(enrollments.id, e.id));
          await track("stage.changed", { classId: e.classId, stage: ev.data.stage }, u.id, tx);
          break;
        case "live.attended":
          await track("live.attended", { classId: e.classId, ...ev.data }, u.id, tx);
          break;
        case "idea.submitted":
          // Tahap ide hanya dicatat; pohon baru tumbuh saat karya dikumpulkan (SPEC §7.2).
          await track("idea.submitted", { classId: e.classId, bidang: ev.data.bidang }, u.id, tx);
          break;
        case "work.submitted": {
          const [existing] = await tx.select().from(works).where(eq(works.externalId, ev.data.workId)).limit(1);
          if (existing) {
            // Revisi karya yang sama: perbarui isi, pohon tetap.
            await tx
              .update(works)
              .set({ title: ev.data.title.slice(0, 200), body: ev.data.body })
              .where(eq(works.id, existing.id));
            await tautkanBerkas(tx, existing.id, ev.data.fileId, u.id);
            break;
          }
          const { work } = await createWorkAndTree(
            {
              userId: u.id,
              source: "kelas",
              enrollmentId: e.id,
              externalId: ev.data.workId,
              title: ev.data.title,
              body: ev.data.body,
              ayatRef: ev.data.ayatRef,
              bidang: ev.data.bidang,
              methods: ev.data.methods,
              submittedAt: occurredAt,
            },
            tx,
          );
          await tx.insert(curation).values({ workId: work.id }).onConflictDoNothing();
          await tautkanBerkas(tx, work.id, ev.data.fileId, u.id);
          break;
        }
      }
    });
  }

  await db.update(integrationEvents).set({ processedAt: new Date() }).where(eq(integrationEvents.id, stored.id));
  return { status: "processed" };
}
