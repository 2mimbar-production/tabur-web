import { env } from "@/lib/env";
import type { Notifier } from "./types";
import { pushMock } from "./mock";
import { pushReal } from "./real";

export const notifier: Notifier = env.integration.push === "real" ? pushReal : pushMock;
export type { PushMessage } from "./types";
