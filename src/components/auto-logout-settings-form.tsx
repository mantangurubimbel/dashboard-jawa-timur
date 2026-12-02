"use client";

import { useState } from "react";
import { updateAutoLogoutSettings } from "@/app/(dashboard)/settings/actions";
import { FormPendingIndicator, PendingSubmitButton } from "@/components/form-submit-controls";
import {
  AUTO_LOGOUT_DURATION_OPTIONS,
  AutoLogoutSettings,
  formatIdleDuration,
} from "@/lib/auto-logout";

export function AutoLogoutSettingsForm({ settings }: { settings: AutoLogoutSettings }) {
  const [enabled, setEnabled] = useState(settings.enabled);
  const [minutes, setMinutes] = useState(settings.idleTimeoutMinutes);
  const durationOptions: number[] = AUTO_LOGOUT_DURATION_OPTIONS.includes(
    settings.idleTimeoutMinutes as (typeof AUTO_LOGOUT_DURATION_OPTIONS)[number],
  )
    ? [...AUTO_LOGOUT_DURATION_OPTIONS]
    : [...AUTO_LOGOUT_DURATION_OPTIONS, settings.idleTimeoutMinutes].sort((a, b) => a - b);
  const isDirty = enabled !== settings.enabled || minutes !== settings.idleTimeoutMinutes;

  return (
    <form action={updateAutoLogoutSettings} className="rounded-md border border-slate-200 bg-white p-5 shadow-sm">
      <input name="auto_logout_enabled" type="hidden" value={String(enabled)} />
      <input name="idle_timeout_minutes" type="hidden" value={minutes} />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-950">Auto Logout</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Automatically sign users out after a period of inactivity. Activity in any open tab keeps
            the session alive, and only the idle browser is signed out.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span className={`text-xs font-semibold ${enabled ? "text-emerald-700" : "text-slate-500"}`}>
            {enabled ? "Enabled" : "Disabled"}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label={enabled ? "Disable auto logout" : "Enable auto logout"}
            title={enabled ? "Disable auto logout" : "Enable auto logout"}
            onClick={() => setEnabled((value) => !value)}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition focus:outline-none focus:ring-2 focus:ring-teal-100 ${enabled ? "bg-teal-700" : "bg-slate-300"}`}
          >
            <span className={`h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${enabled ? "translate-x-5" : "translate-x-0"}`} />
          </button>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="grid gap-1.5 text-xs font-semibold text-slate-600" htmlFor="auto-logout-duration">
          Idle duration
          <select
            id="auto-logout-duration"
            value={minutes}
            disabled={!enabled}
            onChange={(event) => setMinutes(Number(event.target.value))}
            className="h-9 min-w-44 rounded-md border border-slate-300 bg-white px-3 text-sm font-normal text-slate-800 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {durationOptions.map((option) => (
              <option key={option} value={option}>
                {formatIdleDuration(option)}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-2">
          <PendingSubmitButton
            disabled={!isDirty}
            className="inline-flex h-9 items-center justify-center rounded-md bg-teal-700 px-3 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Save settings
          </PendingSubmitButton>
          <FormPendingIndicator />
        </div>
      </div>
      <p className="mt-3 text-xs text-slate-500">
        {settings.enabled
          ? `Currently active: users are signed out after ${formatIdleDuration(settings.idleTimeoutMinutes)} of inactivity.`
          : "Currently inactive: users stay signed in until they log out manually or the session expires."}
      </p>
    </form>
  );
}
