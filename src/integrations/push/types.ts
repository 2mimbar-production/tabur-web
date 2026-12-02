export type PushMessage = { title: string; body: string; url: string };

export interface Notifier {
  readonly kind: "mock" | "real";
  send(userId: string, n: PushMessage): Promise<void>;
}
