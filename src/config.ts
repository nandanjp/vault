/**
 * Shutdown budget. `DRAIN_DELAY_MS + SHUTDOWN_TIMEOUT_MS` must stay under
 * `rollout.terminationGracePeriodSeconds` in charts/vault/values.yaml, or the
 * kubelet kills the process mid-request. Nothing checks this until tests
 * arrive in v1.1 (ADR-0012); change the two together.
 */
export const DRAIN_DELAY_MS = 5_000;
export const SHUTDOWN_TIMEOUT_MS = 20_000;

export const PORT = Number(process.env.PORT ?? 8080);

/** Replaced at bundle time by scripts/build-server.mjs, so the artifact is self-describing. */
export const BUILD_VERSION = process.env.BUILD_VERSION ?? "dev";

/** The data volume. Unset when running from source, until something stores data. */
export const dataDir = (): string | undefined => process.env.DATA_DIR || undefined;

const optionalEnv = (name: string): string | undefined => process.env[name] || undefined;

/**
 * Both come from the `vault` secret and both are optional: without them the
 * service still boots and serves public pages, with sign-in disabled. Read at
 * point of use; env-injected secrets only change on a restart either way.
 */
export const ownerPasswordHash = (): string | undefined => optionalEnv("OWNER_PASSWORD_HASH");

/** Signs session cookies. Rotating it signs the owner out everywhere (ADR-0009). */
export const sessionSecret = (): string | undefined => optionalEnv("SESSION_SECRET");

/** Cloudflare terminates TLS, so this cannot be derived from the request. */
export const publicScheme = (): string => process.env.PUBLIC_SCHEME ?? "http";
