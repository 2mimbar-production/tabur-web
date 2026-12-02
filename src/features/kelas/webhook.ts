import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { classActivity, classes, curation, enrollments, integrationEvents, users, works } from "@/db/schema";
import type { KhEvent } from "@/integrations/kursi-hikmah";
import { track } from "@/lib/analytics";
import { kebunConfig } from "@/config/kebun";
import { addSeedFromIdea, attachWorkToPlant, waterLatestPlant } from "@/features/kebun/service";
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
        case "video.progress": {
          await tx
            .update(enrollments)
            .set({ lastVideo: { videoId: ev.data.videoId, percent: ev.data.percent, at: ev.occurredAt } })
            .where(eq(enrollments.id, e.id));
          await track("video.progress", { classId: e.classId, ...ev.data }, u.id, tx);
          if (
            kebunConfig.wateringActivities.includes("video.progress") &&
            ev.data.percent >= kebunConfig.wateringVideoPercent
          ) {
            await waterLatestPlant(u.id, tx);
          }
          break;
        }
        case "stage.changed":
          await tx.update(enrollments).set({ stage: ev.data.stage }).where(eq(enrollments.id, e.id));
          await track("stage.changed", { classId: e.classId, stage: ev.data.stage }, u.id, tx);
          break;
        case "live.attended":
          await track("live.attended", { classId: e.classId, ...ev.data }, u.id, tx);
          if (kebunConfig.wateringActivities.includes("live.attended")) await waterLatestPlant(u.id, tx);
          break;
        case "idea.submitted":
          await addSeedFromIdea(
            {
              userId: u.id,
              enrollmentId: e.id,
              ideaId: ev.data.ideaId,
              ayatRef: ev.data.ayatRef,
              bidang: ev.data.bidang,
              text: ev.data.text,
            },
            tx,
          );
          await track("idea.submitted", { classId: e.classId, bidang: ev.data.bidang }, u.id, tx);
          break;
        case "work.submitted": {
          const seedId = await attachWorkToPlant(u.id, ev.data.seedId, tx);
          const [w] = await tx
            .insert(works)
            .values({
              enrollmentId: e.id,
              userId: u.id,
              seedId,
              externalId: ev.data.workId,
              title: ev.data.title.slice(0, 200),
              body: ev.data.body,
              submittedAt: occurredAt,
            })
            .onConflictDoUpdate({
              target: works.externalId,
              set: { title: ev.data.title.slice(0, 200), body: ev.data.body },
            })
            .returning();
          await tx.insert(curation).values({ workId: w!.id }).onConflictDoNothing();
          await track("work.submitted", { classId: e.classId, workId: w!.id }, u.id, tx);
          break;
        }
      }
    });
  }

  await db.update(integrationEvents).set({ processedAt: new Date() }).where(eq(integrationEvents.id, stored.id));
  return { status: "processed" };
}
