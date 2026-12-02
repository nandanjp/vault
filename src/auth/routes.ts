import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";
import { ownerPasswordHash, sessionSecret } from "../config.ts";
import { verifyPassword } from "./password.ts";
import { endSession, isOwner, startSession } from "./session.ts";
import { clearFailures, isThrottled, recordFailure } from "./throttle.ts";

// Every request arrives through the Cloudflare Tunnel, which sets this. There
// is no other way in, so it cannot be forged from outside.
const clientOf = (header: string | undefined): string => header ?? "local";

export const authRoutes = new Hono()
  .get("/me", async (c) => {
    const loginEnabled = ownerPasswordHash() !== undefined && sessionSecret() !== undefined;
    return c.json({ owner: await isOwner(c), loginEnabled });
  })
  .post("/login", zValidator("json", z.object({ password: z.string().min(1).max(1024) })), async (c) => {
    const hash = ownerPasswordHash();
    const secret = sessionSecret();
    // No default credential: an unconfigured server has no way in at all.
    if (hash === undefined || secret === undefined) return c.json({ error: "login is not configured" }, 503);

    const client = clientOf(c.req.header("cf-connecting-ip"));
    if (isThrottled(client)) return c.json({ error: "too many attempts, try again later" }, 429);

    if (!(await verifyPassword(c.req.valid("json").password, hash))) {
      recordFailure(client);
      return c.json({ error: "wrong password" }, 401);
    }

    clearFailures(client);
    await startSession(c, secret);
    return c.json({ owner: true });
  })
  .post("/logout", (c) => {
    endSession(c);
    return c.json({ owner: false });
  });
