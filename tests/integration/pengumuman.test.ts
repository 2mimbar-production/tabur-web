import { beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { resetDemo } from "@/features/demo/seed";
import { ChatError, listMessages, postMessage } from "@/features/chat/service";
import { getClassBySlug } from "@/features/kelas/service";

const noDb = process.env.TABUR_NO_TEST_DB === "1";
const user = async (username: string) => (await db.select().from(s.users).where(eq(s.users.username, username)))[0]!;

describe.skipIf(noDb)("pengumuman host di forum (keputusan #88)", () => {
  beforeAll(async () => {
    await resetDemo(db as never);
  });

  async function kanal(kind: "forum" | "group") {
    const c = (await getClassBySlug("indahkan-lukamu"))!;
    const [ch] = await db
      .select()
      .from(s.channels)
      .where(and(eq(s.channels.classId, c.id), eq(s.channels.kind, kind)))
      .limit(1);
    return { c, ch: ch! };
  }
  const jumlahNotif = async (judul: string) =>
    (await db.select().from(s.notifications).where(eq(s.notifications.title, judul))).length;

  it("host mengirim pengumuman: tersemat, berlabel, push ke semua peserta terbuka dan mentor", async () => {
    const host = await user("host");
    const { c, ch } = await kanal("forum");
    const judul = `Pengumuman ${c.title}`;
    const m = await postMessage(host, ch.id, "Video pekan 3 sudah tayang.", null, { pengumuman: true });
    expect(m.pinned).toBe(true);
    expect(m.announcement).toBe(true);

    const peserta = await db
      .select({ id: s.enrollments.userId })
      .from(s.enrollments)
      .where(and(eq(s.enrollments.classId, c.id), eq(s.enrollments.status, "terbuka")));
    const mentor = await db.select({ id: s.groups.mentorId }).from(s.groups).where(eq(s.groups.classId, c.id));
    const harap = new Set([...peserta, ...mentor].map((r) => r.id));
    harap.delete(host.id);
    expect(m.penerima).toBeGreaterThanOrEqual(harap.size);
    const notif = await db.select().from(s.notifications).where(eq(s.notifications.title, judul));
    const dapat = new Set(notif.map((n) => n.userId));
    for (const id of harap) expect(dapat.has(id)).toBe(true);
    expect(dapat.has(host.id)).toBe(false);
    expect(notif[0]!.url).toBe(`/chat?c=${ch.id}`);

    // Petani melihat label pengumuman dan sematan
    const nadia = await user("nadia");
    const view = await listMessages(nadia, ch.id);
    const msg = view.messages.find((x) => x.id === m.id)!;
    expect(msg.announcement).toBe(true);
    expect(view.pinned[0]).toMatchObject({ id: m.id, announcement: true });
  });

  it("pesan forum biasa tidak mengirim push; petani, mentor, dan kanal grup tidak bisa mengumumkan", async () => {
    const host = await user("host");
    const nadia = await user("nadia");
    const hasan = await user("mentor-hasan");
    const { ch } = await kanal("forum");
    const sebelum = await db.select().from(s.notifications);
    await postMessage(host, ch.id, "Pesan biasa dari host.");
    expect((await db.select().from(s.notifications)).length).toBe(sebelum.length);

    await expect(postMessage(nadia, ch.id, "Halo semua", null, { pengumuman: true })).rejects.toThrow(ChatError);
    await expect(postMessage(hasan, ch.id, "Halo semua", null, { pengumuman: true })).rejects.toThrow(
      /hanya bisa dikirim host/,
    );
    const { ch: grup } = await kanal("group");
    await expect(postMessage(host, grup.id, "Halo grup", null, { pengumuman: true })).rejects.toThrow(ChatError);
    expect(await jumlahNotif("Pengumuman palsu")).toBe(0);
  });
});
