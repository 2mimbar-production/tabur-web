"use server";

import { revalidatePath } from "next/cache";
import { assertCapability } from "@/lib/auth/session";
import { CurationError, decideClass, saveReportNote, sendToPengampu, setMentorPick, setPengampuPick } from "./service";

export type CurState = { ok?: string; error?: string } | null;

async function wrap(fn: () => Promise<unknown>, path: string): Promise<CurState> {
  try {
    await fn();
    revalidatePath(path);
    return { ok: "ok" };
  } catch (e) {
    if (e instanceof CurationError) return { error: e.message };
    throw e;
  }
}

export async function mentorPickAction(_p: CurState, fd: FormData) {
  const mentor = await assertCapability("dashboard.mentor");
  return wrap(() => setMentorPick(mentor, String(fd.get("workId")), fd.get("pick") === "1"), "/mentor");
}

export async function noteAction(_p: CurState, fd: FormData) {
  const mentor = await assertCapability("dashboard.mentor");
  return wrap(() => saveReportNote(mentor, String(fd.get("enrollmentId")), String(fd.get("note") ?? "")), "/mentor");
}

export async function sendToPengampuAction(_p: CurState, fd: FormData) {
  const mentor = await assertCapability("dashboard.mentor");
  return wrap(() => sendToPengampu(mentor, String(fd.get("groupId"))), "/mentor");
}

export async function pengampuPickAction(_p: CurState, fd: FormData) {
  const p = await assertCapability("dashboard.pengampu");
  return wrap(() => setPengampuPick(p, String(fd.get("workId")), fd.get("pick") === "1"), "/pengampu");
}

export async function decideAction(_p: CurState, fd: FormData) {
  const p = await assertCapability("dashboard.pengampu");
  return wrap(() => decideClass(p, String(fd.get("classId"))), "/pengampu");
}
