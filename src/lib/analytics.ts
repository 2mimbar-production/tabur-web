import "server-only";
import { db, type Tx } from "@/db";
import { events } from "@/db/schema";

/**
 * Nama kejadian memakai format objek.aksi (SPEC §8).
 */
export type EventName =
  | "ticket.created"
  | "ticket.checked_in"
  | "ticket.checkin_undone"
  | "ticket.expired"
  | "donation.paid"
  | "class.checkout_started"
  | "class.paid"
  | "enrollment.opened"
  | "video.progress"
  | "live.attended"
  | "idea.submitted"
  | "work.submitted"
  | "stage.changed"
  | "work.mentor_picked"
  | "work.pengampu_picked"
  | "report.published"
  | "garden.tree_grown"
  | "garden.expanded"
  | "garden.owner_visited"
  | "garden.friend_visited"
  | "garden.taste_requested"
  | "garden.taste_approved"
  | "work.reviewed"
  | "work.taken"
  | "work.reassigned"
  | "notification.inactive_sent"
  | "survey.submitted"
  | "amal.donated"
  | "amal.fundraiser_opened"
  | "amal.program_saved"
  | "preorder.created"
  | "user.signed_in"
  | "user.role_changed"
  | "data.exported"
  | "demo.reset"
  | "demo.clock_advanced"
  | "content.saved"
  | "group.created"
  | "group.updated"
  | "group.deleted"
  | "group.mentor_changed"
  | "group.members_assigned"
  | "announcement.sent"
  | "class.phase_changed"
  | "live_question.asked"
  | "live_question.voted"
  | "live_question.discussed"
  | "live_question.closed"
  | "live_question.reopened";

export async function track(name: EventName, props: Record<string, unknown> = {}, userId?: string | null, tx?: Tx) {
  try {
    await (tx ?? db).insert(events).values({ name, props, userId: userId ?? null });
  } catch (e) {
    // Analitik tidak boleh menggagalkan alur utama.
    console.error("[track] gagal mencatat", name, e);
  }
}
