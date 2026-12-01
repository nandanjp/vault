const WINDOW_MS = 15 * 60_000;
const MAX_FAILURES = 5;

/**
 * Failed sign-ins per client address. In memory, so a restart forgives
 * everyone; with one pod and one owner that is an acceptable leak.
 */
const failures = new Map<string, { count: number; resetAt: number }>();

export function isThrottled(client: string, now = Date.now()): boolean {
  const entry = failures.get(client);
  if (entry === undefined) return false;
  if (entry.resetAt <= now) {
    failures.delete(client);
    return false;
  }
  return entry.count >= MAX_FAILURES;
}

export function recordFailure(client: string, now = Date.now()): void {
  // Bounded: a flood of distinct addresses must not grow this without limit.
  if (failures.size > 10_000) {
    for (const [key, entry] of failures) if (entry.resetAt <= now) failures.delete(key);
  }
  const entry = failures.get(client);
  if (entry === undefined || entry.resetAt <= now) failures.set(client, { count: 1, resetAt: now + WINDOW_MS });
  else entry.count += 1;
}

export const clearFailures = (client: string): void => void failures.delete(client);
