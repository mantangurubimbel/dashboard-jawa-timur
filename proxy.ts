import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import {
  AutoLogoutSettingRow,
  IDLE_LOGOUT_MESSAGE_PATH,
  LAST_ACTIVITY_COOKIE,
  LAST_ACTIVITY_COOKIE_MAX_AGE_SECONDS,
  normalizeAutoLogoutSettings,
  parseLastActivity,
} from "@/lib/auto-logout";

function isAdminEmail(email?: string | null) {
  if (!email) return false;
  return new Set(
    (process.env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean),
  ).has(email.toLowerCase());
}

async function readPublicSingletonRow<T>(path: string): Promise<T | undefined> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) return undefined;

  try {
    const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
      cache: "no-store",
      headers: { apikey: supabaseAnonKey },
    });
    if (!response.ok) return undefined;
    const rows = (await response.json()) as T[];
    return rows[0];
  } catch {
    return undefined;
  }
}

async function readMaintenanceActive() {
  const row = await readPublicSingletonRow<{ is_active?: boolean }>(
    "t_dashboard_maintenance?select=is_active&id=eq.1&limit=1",
  );
  return Boolean(row?.is_active);
}

async function readAutoLogoutSettings() {
  return normalizeAutoLogoutSettings(
    await readPublicSingletonRow<AutoLogoutSettingRow>(
      "t_dashboard_session_setting?select=auto_logout_enabled,idle_timeout_minutes&id=eq.1&limit=1",
    ),
  );
}

function setLastActivityCookie(request: NextRequest, response: NextResponse) {
  response.cookies.set(LAST_ACTIVITY_COOKIE, String(Date.now()), {
    path: "/",
    sameSite: "lax",
    secure: request.nextUrl.protocol === "https:",
    maxAge: LAST_ACTIVITY_COOKIE_MAX_AGE_SECONDS,
  });
}

export async function proxy(request: NextRequest) {
  const response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value);
            response.cookies.set(name, value, options);
          });
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const pathname = request.nextUrl.pathname;
  const isLoginPath = pathname === "/login";
  const isMaintenancePath = pathname === "/maintenance";
  const isFrameworkPath =
    pathname.startsWith("/_next") || pathname === "/favicon.ico";
  const isServerAction =
    request.method === "POST" && request.headers.has("next-action");

  let maintenanceActive = false;
  let autoLogout = normalizeAutoLogoutSettings(null);
  if (!isFrameworkPath) {
    [maintenanceActive, autoLogout] = await Promise.all([
      readMaintenanceActive(),
      user ? readAutoLogoutSettings() : Promise.resolve(autoLogout),
    ]);
  }

  if (!user && !isLoginPath && !isMaintenancePath && !isFrameworkPath) {
    return NextResponse.redirect(
      new URL(maintenanceActive ? "/maintenance" : "/login", request.url),
    );
  }

  if (!user || isFrameworkPath || isMaintenancePath) {
    return response;
  }

  // Server-side idle enforcement. The browser keeps the shared last-activity
  // cookie fresh while the user interacts; a stale value means the session
  // was left idle (including a browser that was closed and reopened later).
  // Server actions are skipped: they are triggered by a user interaction and
  // must not receive an HTML redirect response.
  const lastActivity = parseLastActivity(request.cookies.get(LAST_ACTIVITY_COOKIE)?.value);
  const idleLimitMs = autoLogout.idleTimeoutMinutes * 60 * 1000;
  if (
    autoLogout.enabled &&
    !isServerAction &&
    lastActivity !== null &&
    Date.now() - lastActivity > idleLimitMs
  ) {
    // Only end the session on this browser, not on the user's other devices.
    await supabase.auth.signOut({ scope: "local" });
    const redirect = NextResponse.redirect(
      new URL(IDLE_LOGOUT_MESSAGE_PATH(autoLogout.idleTimeoutMinutes), request.url),
    );
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    redirect.cookies.delete(LAST_ACTIVITY_COOKIE);
    return redirect;
  }

  // A full page load (or a session without a timestamp yet) counts as
  // activity. Background fetches and prefetches do not refresh the clock.
  const isDocumentNavigation =
    request.method === "GET" && request.headers.get("sec-fetch-mode") === "navigate";
  if (isDocumentNavigation || lastActivity === null) {
    setLastActivityCookie(request, response);
  }

  const { data: profile } = await supabase
    .from("t_app_user")
    .select("access_revenue_dashboard")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.access_revenue_dashboard && !isAdminEmail(user.email)) {
    await supabase.auth.signOut();
    const url = new URL("/login", request.url);
    url.searchParams.set("error", "This account does not have access to the Revenue Dashboard.");
    return NextResponse.redirect(url);
  }

  if (isLoginPath) {
    if (maintenanceActive && !isAdminEmail(user.email)) {
      return NextResponse.redirect(new URL("/maintenance", request.url));
    }
    return NextResponse.redirect(new URL("/executive-summary", request.url));
  }

  if (maintenanceActive && !isAdminEmail(user.email) && !isServerAction && !isMaintenancePath) {
    return NextResponse.redirect(new URL("/maintenance", request.url));
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
