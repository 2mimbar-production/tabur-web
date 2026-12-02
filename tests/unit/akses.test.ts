import { describe, expect, it } from "vitest";
import { can } from "@/lib/auth/permissions";
import { canDeleteMessage, channelAccess } from "@/features/chat/access";

describe("hak akses per peran (SPEC §4)", () => {
  it("dashboard hanya untuk peran yang tepat", () => {
    expect(can("petani", "dashboard.mentor.read")).toBe(false);
    expect(can("mentor", "dashboard.mentor")).toBe(true);
    expect(can("host", "dashboard.mentor")).toBe(false);
    expect(can("host", "dashboard.mentor.read")).toBe(true);
    expect(can("pengampu", "dashboard.pengampu")).toBe(true);
    expect(can("owner", "dashboard.pengampu")).toBe(false);
    expect(can("owner", "dashboard.pengampu.read")).toBe(true);
    expect(can("host", "etalase.publish")).toBe(true);
    expect(can("mentor", "etalase.publish")).toBe(false);
    expect(can("host", "roles.manage")).toBe(false);
    expect(can("owner", "roles.manage")).toBe(true);
    expect(can(null, "dashboard.owner")).toBe(false);
  });

  it("forum: semua peserta menulis, host/owner memoderasi", () => {
    expect(channelAccess({ kind: "forum", role: "petani", isMember: true, isGroupMentor: false })).toMatchObject({
      write: true,
      moderate: false,
    });
    expect(channelAccess({ kind: "forum", role: "petani", isMember: false, isGroupMentor: false }).read).toBe(false);
    expect(channelAccess({ kind: "forum", role: "host", isMember: false, isGroupMentor: false })).toMatchObject({
      write: true,
      moderate: true,
    });
    expect(channelAccess({ kind: "forum", role: "mentor", isMember: false, isGroupMentor: false })).toMatchObject({
      write: true,
      moderate: false,
    });
  });

  it("grup mentor: pemilik menulis+moderasi, pengampu/owner baca, host baca+moderasi", () => {
    expect(channelAccess({ kind: "group", role: "mentor", isMember: true, isGroupMentor: true })).toMatchObject({
      write: true,
      moderate: true,
    });
    expect(channelAccess({ kind: "group", role: "mentor", isMember: false, isGroupMentor: false }).read).toBe(false);
    expect(channelAccess({ kind: "group", role: "pengampu", isMember: false, isGroupMentor: false })).toMatchObject({
      read: true,
      write: false,
      moderate: false,
    });
    expect(channelAccess({ kind: "group", role: "owner", isMember: false, isGroupMentor: false })).toMatchObject({
      read: true,
      write: false,
    });
    expect(channelAccess({ kind: "group", role: "host", isMember: false, isGroupMentor: false })).toMatchObject({
      read: true,
      write: false,
      moderate: true,
    });
    expect(channelAccess({ kind: "group", role: "petani", isMember: true, isGroupMentor: false })).toMatchObject({
      write: true,
      moderate: false,
    });
    expect(channelAccess({ kind: "group", role: "petani", isMember: false, isGroupMentor: false }).read).toBe(false);
  });

  it("DM: hanya anggota (petani ↔ mentornya)", () => {
    expect(channelAccess({ kind: "dm", role: "host", isMember: false, isGroupMentor: false }).read).toBe(false);
    expect(channelAccess({ kind: "dm", role: "petani", isMember: true, isGroupMentor: false }).write).toBe(true);
  });

  it("hapus pesan: pemilik pesan atau moderator", () => {
    const a = channelAccess({ kind: "forum", role: "petani", isMember: true, isGroupMentor: false });
    expect(canDeleteMessage(a, true)).toBe(true);
    expect(canDeleteMessage(a, false)).toBe(false);
  });
});
