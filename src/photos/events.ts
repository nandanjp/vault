import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { onClose, onPhoto } from "../events.ts";

// Under the idle timeouts of Traefik and the Cloudflare Tunnel, which cut a
// silent connection.
const HEARTBEAT_MS = 25_000;

/**
 * Processing status as it changes. A convenience on top of the API, never the
 * record: a stream that drops has missed events, so the client refetches on
 * reconnect (ADR-0006).
 */
export const eventRoutes = new Hono().get("/", (c) =>
  streamSSE(c, async (stream) => {
    const done = new Promise<void>((resolve) => {
      const offPhoto = onPhoto((event) => void stream.writeSSE({ event: "photo", data: JSON.stringify(event) }));
      const heartbeat = setInterval(() => void stream.writeSSE({ event: "ping", data: "" }), HEARTBEAT_MS);
      const finish = () => {
        offPhoto();
        offClose();
        clearInterval(heartbeat);
        resolve();
      };
      const offClose = onClose(finish);
      stream.onAbort(finish);
    });
    await stream.writeSSE({ event: "ping", data: "" });
    await done;
  }),
);
