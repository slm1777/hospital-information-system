export const idleTimeoutMs = 15 * 60 * 1000;
export const lockoutMs = 15 * 60 * 1000;
export const maxFailedAttempts = 5;
export const loginAttemptLimit = 10;
export const loginAttemptWindowMs = 60 * 1000;

export function sessionIsIdle(lastActivity: number, now: number) {
  return now - lastActivity > idleTimeoutMs;
}
