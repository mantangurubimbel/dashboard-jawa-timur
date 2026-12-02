/**
 * Shared (client, server and proxy safe) idle auto-logout definitions.
 *
 * The last user activity is stored as epoch milliseconds in a first-party
 * cookie. Because cookies are shared by every tab of the same browser, the
 * cookie acts as the single cross-tab activity clock and also lets the
 * request proxy enforce the idle limit on the server, e.g. when the browser
 * was closed and reopened after the limit.
 */

export const LAST_ACTIVITY_COOKIE = "dashboard_last_activity";

/** Keep the timestamp across browser restarts so stale sessions are detected. */
export const LAST_ACTIVITY_COOKIE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

export const AUTO_LOGOUT_DURATION_OPTIONS = [15, 30, 60, 120, 240, 480] as const;

export const DEFAULT_AUTO_LOGOUT_SETTINGS: AutoLogoutSettings = {
  enabled: true,
  idleTimeoutMinutes: 30,
};

export const IDLE_LOGOUT_MESSAGE_PATH = (minutes: number) =>
  `/login?error=${encodeURIComponent(
    `Session expired after ${formatIdleDuration(minutes)} of inactivity.`,
  )}`;

export type AutoLogoutSettings = {
  enabled: boolean;
  idleTimeoutMinutes: number;
};

export type AutoLogoutSettingRow = {
  auto_logout_enabled?: boolean | null;
  idle_timeout_minutes?: number | null;
};

export function isValidIdleTimeoutMinutes(value: number) {
  return Number.isSafeInteger(value) && value >= 5 && value <= 1440;
}

export function normalizeAutoLogoutSettings(row?: AutoLogoutSettingRow | null): AutoLogoutSettings {
  if (!row) return DEFAULT_AUTO_LOGOUT_SETTINGS;
  const minutes = Number(row.idle_timeout_minutes);
  return {
    enabled: row.auto_logout_enabled ?? DEFAULT_AUTO_LOGOUT_SETTINGS.enabled,
    idleTimeoutMinutes: isValidIdleTimeoutMinutes(minutes)
      ? minutes
      : DEFAULT_AUTO_LOGOUT_SETTINGS.idleTimeoutMinutes,
  };
}

export function formatIdleDuration(minutes: number) {
  if (minutes % 60 === 0) {
    const hours = minutes / 60;
    return `${hours} hour${hours === 1 ? "" : "s"}`;
  }
  return `${minutes} minutes`;
}

export function parseLastActivity(value?: string | null) {
  const timestamp = Number(value);
  return Number.isSafeInteger(timestamp) && timestamp > 0 ? timestamp : null;
}
