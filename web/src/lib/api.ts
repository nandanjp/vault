import { hc } from "hono/client";
import type { Api } from "../../../src/app.ts";

/** Typed from the server's own routes; there is no hand-written client to drift. */
export const api = hc<Api>("/api");
