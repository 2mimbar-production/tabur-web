import "server-only";
import { and, desc, eq, gt, inArray, isNull, lt, ne, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  channelMembers,
  channels,
  classes,
  enrollments,
  groups,
  messageReports,
  messages,
  users,
  type Channel,
  type User,
} from "@/db/schema";
import { program } from "@/config/program";
import { FASE_FORUM_HANYA_BACA, FASE_MEJA_MENTOR } from "@/config/fase";
import { k } from "@/content/kamus";
import { notify, notifyMany } from "@/features/notifikasi/notify";
import { track } from "@/lib/analytics";
import { canDeleteMessage, channelAccess, type ChannelAccess } from "./access";

export class ChatError extends Error {}

export type ChannelSummary = {
  id: string;
  kind: Channel["kind"];
  name: string;
  className: string | null;
  unread: number;
  access: ChannelAccess;
};

export type ChatMessage = {
  id: string;
  body: string;
  createdAt: string;
  pinned: boolean;
  announcement: boolean;
  deleted: boolean;
  author: { id: string; name: string; role: string };
  replyTo: { id: string; body: string; authorName: string } | null;
  canDelete: boolean;
};

async function channelContext(user: User, channelId: string) {
  const [ch] = await db.select().from(channels).where(eq(channels.id, channelId)).limit(1);
  if (!ch) throw new ChatError(k.chat.errors.kanalTidakAda);
  const [m] = await db
    .select()
    .from(channelMembers)
    .where(and(eq(channelMembers.channelId, ch.id), eq(channelMembers.userId, user.id)))
    .limit(1);
  let isGroupMentor = false;
  // Hak mentor mengikuti peran saat ini: mantan mentor tidak lagi memegang grup atau DM (evaluasi C2).
  if (ch.kind === "group" && ch.groupId && user.role === "mentor") {
    const [g] = await db.select().from(groups).where(eq(groups.id, ch.groupId)).limit(1);
    isGroupMentor = g?.mentorId === user.id;
  }
  let isClassMentor = false;
  if (ch.kind === "meja" && ch.classId && user.role === "mentor") {
    const [g] = await db
      .select({ id: groups.id })
      .from(groups)
      .where(and(eq(groups.classId, ch.classId), eq(groups.mentorId, user.id)))
      .limit(1);
    isClassMentor = !!g;
  }
  const isMember = !!m && !(ch.kind === "dm" && m.role === "mentor" && user.role !== "mentor");
  let faseHanyaBaca: string | null = null;
  if (user.role === "petani" && ch.kind !== "dm" && ch.classId) {
    const [c] = await db.select({ phase: classes.phase }).from(classes).where(eq(classes.id, ch.classId)).limit(1);
    const tutup =
      ch.kind === "meja"
        ? !FASE_MEJA_MENTOR.includes(c?.phase ?? "persiapan")
        : FASE_FORUM_HANYA_BACA.includes(c?.phase ?? "persiapan");
    if (c && tutup) faseHanyaBaca = k.fase.nama[c.phase];
  }
  const access = channelAccess({
    kind: ch.kind,
    role: user.role,
    isMember,
    isGroupMentor,
    isClassMentor,
    faseHanyaBaca,
  });
  return { ch, member: m ?? null, access };
}

/** Kanal yang bisa dilihat pengguna, dengan jumlah belum dibaca. */
export async function listChannels(user: User): Promise<ChannelSummary[]> {
  const staff = user.role !== "petani";
  const memberRows = await db
    .select({ channelId: channelMembers.channelId })
    .from(channelMembers)
    .where(eq(channelMembers.userId, user.id));
  const memberIds = memberRows.map((r) => r.channelId);

  const conds = [];
  if (memberIds.length) conds.push(inArray(channels.id, memberIds));
  if (staff) conds.push(eq(channels.kind, "forum"));
  if (user.role === "host" || user.role === "owner" || user.role === "pengampu") conds.push(eq(channels.kind, "meja"));
  if (user.role === "mentor") {
    const myGroups = await db.select({ id: groups.id }).from(groups).where(eq(groups.mentorId, user.id));
    if (myGroups.length)
      conds.push(
        and(
          eq(channels.kind, "group"),
          inArray(
            channels.groupId,
            myGroups.map((g) => g.id),
          ),
        ),
      );
  }
  if (user.role === "host" || user.role === "pengampu" || user.role === "owner") conds.push(eq(channels.kind, "group"));
  if (conds.length === 0) return [];

  const rows = await db
    .select({ ch: channels, cls: classes.title })
    .from(channels)
    .leftJoin(classes, eq(classes.id, channels.classId))
    .where(or(...conds))
    .orderBy(channels.kind, channels.createdAt);

  const out: ChannelSummary[] = [];
  for (const { ch, cls } of rows) {
    const { access, member } = await channelContext(user, ch.id);
    if (!access.read) continue;
    const since = member?.lastReadAt ?? new Date();
    const [u] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(messages)
      .where(
        and(
          eq(messages.channelId, ch.id),
          gt(messages.createdAt, since),
          ne(messages.userId, user.id),
          isNull(messages.deletedAt),
        ),
      );
    let name = ch.name;
    if (ch.kind === "dm") {
      const [other] = await db
        .select({ name: users.name })
        .from(channelMembers)
        .innerJoin(users, eq(users.id, channelMembers.userId))
        .where(and(eq(channelMembers.channelId, ch.id), ne(channelMembers.userId, user.id)))
        .limit(1);
      name = other?.name ?? ch.name;
    }
    out.push({ id: ch.id, kind: ch.kind, name, className: cls, unread: member ? (u?.n ?? 0) : 0, access });
  }
  return out;
}

const replyMsg = alias(messages, "reply_msg");
const replyUser = alias(users, "reply_user");

export async function listMessages(user: User, channelId: string, opts: { before?: string; after?: string } = {}) {
  const { access } = await channelContext(user, channelId);
  if (!access.read) throw new ChatError(k.chat.errors.tidakBoleh);
  const conds = [eq(messages.channelId, channelId)];
  if (opts.before) conds.push(lt(messages.createdAt, new Date(opts.before)));
  if (opts.after) conds.push(gt(messages.createdAt, new Date(opts.after)));
  const rows = await db
    .select({
      m: messages,
      a: { id: users.id, name: users.name, role: users.role },
      r: { id: replyMsg.id, body: replyMsg.body, deletedAt: replyMsg.deletedAt },
      ra: { name: replyUser.name },
    })
    .from(messages)
    .innerJoin(users, eq(users.id, messages.userId))
    .leftJoin(replyMsg, eq(replyMsg.id, messages.replyTo))
    .leftJoin(replyUser, eq(replyUser.id, replyMsg.userId))
    .where(and(...conds))
    .orderBy(desc(messages.createdAt))
    .limit(program.chatPageSize + 1);
  const hasMore = rows.length > program.chatPageSize;
  const list: ChatMessage[] = rows
    .slice(0, program.chatPageSize)
    .reverse()
    .map(({ m, a, r, ra }) => ({
      id: m.id,
      body: m.deletedAt ? "" : m.body,
      createdAt: m.createdAt.toISOString(),
      pinned: m.pinned && !m.deletedAt,
      announcement: m.announcement && !m.deletedAt,
      deleted: !!m.deletedAt,
      author: a,
      replyTo:
        r && r.id
          ? { id: r.id, body: r.deletedAt ? k.chat.dihapus : r.body.slice(0, 120), authorName: ra?.name ?? "" }
          : null,
      canDelete: !m.deletedAt && canDeleteMessage(access, m.userId === user.id),
    }));
  const pinned = await db
    .select({ id: messages.id, body: messages.body, name: users.name, announcement: messages.announcement })
    .from(messages)
    .innerJoin(users, eq(users.id, messages.userId))
    .where(and(eq(messages.channelId, channelId), eq(messages.pinned, true), isNull(messages.deletedAt)))
    .orderBy(desc(messages.createdAt))
    .limit(5);
  return { messages: list, hasMore, access, pinned };
}

export async function postMessage(
  user: User,
  channelId: string,
  body: string,
  replyTo?: string | null,
  opts: { pengumuman?: boolean } = {},
) {
  const text = body.trim();
  if (!text) throw new ChatError(k.chat.errors.kosong);
  if (text.length > 2000) throw new ChatError(k.chat.errors.terlaluPanjang);
  const { ch, access } = await channelContext(user, channelId);
  if (!access.write) throw new ChatError(k.chat.errors.tidakBoleh);
  // Pengumuman (keputusan #88): hanya di forum kelas, oleh yang berhak menyematkan (host/owner).
  const pengumuman = !!opts.pengumuman;
  if (pengumuman && (ch.kind !== "forum" || !access.pin || !ch.classId))
    throw new ChatError(k.chat.errors.pengumumanForum);
  if (replyTo) {
    const [r] = await db.select({ c: messages.channelId }).from(messages).where(eq(messages.id, replyTo)).limit(1);
    if (r?.c !== channelId) replyTo = null;
  }
  const [m] = await db
    .insert(messages)
    .values({
      channelId,
      userId: user.id,
      body: text,
      replyTo: replyTo ?? null,
      pinned: pengumuman,
      announcement: pengumuman,
    })
    .returning();
  // Staf yang menulis di forum otomatis tercatat sebagai anggota (untuk tanda belum dibaca).
  await db
    .insert(channelMembers)
    .values({ channelId, userId: user.id, role: user.role, lastReadAt: new Date() })
    .onConflictDoUpdate({ target: [channelMembers.channelId, channelMembers.userId], set: { lastReadAt: new Date() } });

  let penerima = 0;
  if (pengumuman) {
    const ids = await penerimaPengumuman(ch.classId!);
    ids.delete(user.id);
    const [c] = await db.select({ title: classes.title }).from(classes).where(eq(classes.id, ch.classId!)).limit(1);
    await notifyMany([...ids], { ...k.notif.pengumuman(c?.title ?? "", text), url: `/chat?c=${channelId}` });
    penerima = ids.size;
    await track(
      "announcement.sent",
      { channelId, classId: ch.classId, messageId: m!.id, recipients: penerima },
      user.id,
    );
  } else if (ch.kind === "meja") {
    // Meja mentor: pertanyaan petani memanggil semua mentor kelas; jawaban memberi tahu penanya yang dibalas.
    let tujuan: string[] = [];
    if (user.role === "petani" && ch.classId) {
      const ms = await db.select({ id: groups.mentorId }).from(groups).where(eq(groups.classId, ch.classId));
      tujuan = [...new Set(ms.map((x) => x.id))];
    } else if (replyTo) {
      const [r] = await db.select({ u: messages.userId }).from(messages).where(eq(messages.id, replyTo)).limit(1);
      if (r && r.u !== user.id) tujuan = [r.u];
    }
    if (tujuan.length)
      await notifyMany(tujuan, { ...k.notif.pesanBaru(user.name, ch.name, text), url: `/chat?c=${channelId}` });
  } else if (ch.kind !== "forum") {
    // Notifikasi untuk grup & DM (SPEC §7.5). Pesan forum biasa tidak dikirimi push agar tidak bising.
    const others = await db
      .select({ userId: channelMembers.userId })
      .from(channelMembers)
      .where(and(eq(channelMembers.channelId, channelId), ne(channelMembers.userId, user.id)));
    for (const o of others) {
      await notify(o.userId, {
        ...k.notif.pesanBaru(user.name, ch.kind === "dm" ? null : ch.name, text),
        url: `/chat?c=${channelId}`,
      });
    }
  }
  return { ...m!, penerima };
}

/** Semua peserta kelas yang kelasnya terbuka, mentor kelompoknya, dan staf yang tergabung di forum. */
async function penerimaPengumuman(classId: string) {
  const [peserta, mentor, forum] = await Promise.all([
    db
      .select({ id: enrollments.userId })
      .from(enrollments)
      .where(and(eq(enrollments.classId, classId), eq(enrollments.status, "terbuka"))),
    db.select({ id: groups.mentorId }).from(groups).where(eq(groups.classId, classId)),
    db
      .select({ id: channelMembers.userId })
      .from(channelMembers)
      .innerJoin(channels, eq(channels.id, channelMembers.channelId))
      .where(and(eq(channels.classId, classId), eq(channels.kind, "forum"))),
  ]);
  return new Set([...peserta, ...mentor, ...forum].map((r) => r.id));
}

export async function deleteMessage(user: User, messageId: string) {
  const [m] = await db.select().from(messages).where(eq(messages.id, messageId)).limit(1);
  if (!m) throw new ChatError(k.chat.errors.pesanTidakAda);
  const { access } = await channelContext(user, m.channelId);
  if (!canDeleteMessage(access, m.userId === user.id)) throw new ChatError(k.chat.errors.tidakBoleh);
  await db
    .update(messages)
    .set({ deletedAt: new Date(), deletedBy: user.id, pinned: false })
    .where(eq(messages.id, m.id));
  await db.update(messageReports).set({ resolvedAt: new Date() }).where(eq(messageReports.messageId, m.id));
}

export async function pinMessage(user: User, messageId: string, pinned: boolean) {
  const [m] = await db.select().from(messages).where(eq(messages.id, messageId)).limit(1);
  if (!m) throw new ChatError(k.chat.errors.pesanTidakAda);
  const { access } = await channelContext(user, m.channelId);
  if (!access.pin) throw new ChatError(k.chat.errors.tidakBoleh);
  await db.update(messages).set({ pinned }).where(eq(messages.id, m.id));
}

export async function reportMessage(user: User, messageId: string, reason: string) {
  const [m] = await db.select().from(messages).where(eq(messages.id, messageId)).limit(1);
  if (!m) throw new ChatError(k.chat.errors.pesanTidakAda);
  const { access } = await channelContext(user, m.channelId);
  if (!access.read) throw new ChatError(k.chat.errors.tidakBoleh);
  await db.insert(messageReports).values({ messageId, reporterId: user.id, reason: reason.slice(0, 300) || null });
}

export async function markRead(user: User, channelId: string) {
  await db
    .update(channelMembers)
    .set({ lastReadAt: new Date() })
    .where(and(eq(channelMembers.channelId, channelId), eq(channelMembers.userId, user.id)));
}

export async function totalUnread(user: User) {
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(messages)
    .innerJoin(
      channelMembers,
      and(eq(channelMembers.channelId, messages.channelId), eq(channelMembers.userId, user.id)),
    )
    .where(
      and(gt(messages.createdAt, channelMembers.lastReadAt), ne(messages.userId, user.id), isNull(messages.deletedAt)),
    );
  return r?.n ?? 0;
}

/** Laporan pesan yang belum ditangani (untuk moderasi host). */
export async function openReports() {
  return db
    .select({
      r: messageReports,
      m: { id: messages.id, body: messages.body, deletedAt: messages.deletedAt },
      author: users.name,
      channel: channels.name,
    })
    .from(messageReports)
    .innerJoin(messages, eq(messages.id, messageReports.messageId))
    .innerJoin(users, eq(users.id, messages.userId))
    .innerJoin(channels, eq(channels.id, messages.channelId))
    .where(isNull(messageReports.resolvedAt))
    .orderBy(desc(messageReports.createdAt));
}

export async function dismissReport(reportId: string) {
  await db.update(messageReports).set({ resolvedAt: new Date() }).where(eq(messageReports.id, reportId));
}
