"use server";

import { revalidatePath } from "next/cache";
import { assertCapability } from "@/lib/auth/session";
import {
  CurationError,
  decideClass,
  publishWork,
  saveReportNote,
  sendToPengampu,
  setClassification,
  setMentorPick,
  setPengampuPick,
  withdrawWork,
} from "./service";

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

export async function classificationAction(_p: CurState, fd: FormData) {
  const viewer = await assertCapability("classification.edit");
  const v = String(fd.get("classification") ?? "");
  const value = v === "simpatisan" || v === "kader" || v === "ahli" ? v : null;
  return wrap(
    () => setClassification(viewer, String(fd.get("enrollmentId")), value),
    String(fd.get("path") ?? "/mentor"),
  );
}

export async function pengampuPickAction(_p: CurState, fd: FormData) {
  const p = await assertCapability("dashboard.pengampu");
  return wrap(() => setPengampuPick(p, String(fd.get("workId")), fd.get("pick") === "1"), "/pengampu");
}

export async function decideAction(_p: CurState, fd: FormData) {
  const p = await assertCapability("dashboard.pengampu");
  return wrap(() => decideClass(p, String(fd.get("classId"))), "/pengampu");
}

export async function publishAction(fd: FormData) {
  const host = await assertCapability("etalase.publish");
  const workId = String(fd.get("workId"));
  if (fd.get("op") === "withdraw") await withdrawWork(host, workId);
  else await publishWork(host, workId);
  revalidatePath("/host");
  revalidatePath("/etalase");
}
