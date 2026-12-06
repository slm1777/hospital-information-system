import { loginAttemptLimit, loginAttemptWindowMs } from "@/lib/session-policy";

const hits = new Map<string, number[]>();

export function allowLoginAttempt(key: string, now = Date.now()) {
  const recent = (hits.get(key) ?? []).filter((at) => now - at < loginAttemptWindowMs);
  recent.push(now);
  hits.set(key, recent);
  return recent.length <= loginAttemptLimit;
}
