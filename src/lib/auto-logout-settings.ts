import { cache } from "react";
import { supabaseRestFetch } from "@/lib/supabase-server";
import {
  AutoLogoutSettingRow,
  AutoLogoutSettings,
  DEFAULT_AUTO_LOGOUT_SETTINGS,
  normalizeAutoLogoutSettings,
} from "@/lib/auto-logout";

/**
 * Reads the global idle auto-logout policy. Falls back to the previous
 * hardcoded behavior (enabled, 30 minutes) when the row cannot be read,
 * e.g. before the migration has been applied.
 */
export const getAutoLogoutSettings = cache(async (): Promise<AutoLogoutSettings> => {
  try {
    const response = await supabaseRestFetch(
      "t_dashboard_session_setting?select=auto_logout_enabled,idle_timeout_minutes&id=eq.1&limit=1",
    );
    if (!response.ok) return DEFAULT_AUTO_LOGOUT_SETTINGS;
    const rows = (await response.json()) as AutoLogoutSettingRow[];
    return normalizeAutoLogoutSettings(rows[0]);
  } catch {
    return DEFAULT_AUTO_LOGOUT_SETTINGS;
  }
});
