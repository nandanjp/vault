import type { Context, MiddlewareHandler } from "hono";
import { deleteCookie, getSignedCookie, setSignedCookie } from "hono/cookie";
import { publicScheme, sessionSecret } from "../config.ts";

const COOKIE = "vault_session";
const LIFETIME_SECONDS = 30 * 24 * 60 * 60;

// Secure only when the site is served over TLS, or the browser would drop the
// cookie on plain-HTTP localhost. Cloudflare terminates TLS, so this comes
// from configuration and not from the request.
const cookieOptions = () =>
  ({ path: "/", httpOnly: true, sameSite: "Lax", secure: publicScheme() === "https" }) as const;

/** The cookie's value is its own expiry; the signature is what makes it a session. */
export async function startSession(c: Context, secret: string): Promise<void> {
  const expiresAt = Date.now() + LIFETIME_SECONDS * 1000;
  await setSignedCookie(c, COOKIE, String(expiresAt), secret, { ...cookieOptions(), maxAge: LIFETIME_SECONDS });
}

export const endSession = (c: Context): void => void deleteCookie(c, COOKIE, cookieOptions());

export async function isOwner(c: Context): Promise<boolean> {
  const secret = sessionSecret();
  if (secret === undefined) return false;
  const value = await getSignedCookie(c, secret, COOKIE);
  return typeof value === "string" && Number(value) > Date.now();
}

/**
 * Everything under /api is the owner's unless it is named here (ADR-0009).
 * Default-deny, so a route added later is private until someone decides
 * otherwise. An unknown path therefore answers 401 to a visitor, not 404.
 */
const PUBLIC = [/^\/api\/auth\//, /^\/api\/public\//];

export const ownerOnly: MiddlewareHandler = async (c, next) => {
  if (PUBLIC.some((pattern) => pattern.test(c.req.path)) || (await isOwner(c))) return next();
  return c.json({ error: "sign in required" }, 401);
};

/**
 * For image bytes. A visitor is told the photo does not exist, not that it is
 * private: the answer must be the same whether or not the id is real.
 */
export const ownerOnlyMedia: MiddlewareHandler = async (c, next) => {
  if (await isOwner(c)) return next();
  return c.notFound();
};
