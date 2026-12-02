import { AppShell } from "@/components/app-shell";
import { createSupabaseAuthServerClient } from "@/lib/supabase-auth";
import { redirect } from "next/navigation";
import { getDashboardUserContext } from "@/lib/dashboard-access";
import { createSupabaseServiceRoleClient } from "@/lib/supabase-server";
import { getAutoLogoutSettings } from "@/lib/auto-logout-settings";

export default async function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const context = await getDashboardUserContext();
  if (!context.user) {
    redirect("/login");
  }
  if (!context.hasDashboardAccess) {
    const supabase = await createSupabaseAuthServerClient();
    await supabase.auth.signOut();
    redirect("/login?error=This%20account%20does%20not%20have%20access%20to%20the%20Revenue%20Dashboard.");
  }

  const [maintenanceResult, autoLogout] = await Promise.all([
    context.isAdmin
      ? Promise.resolve(null)
      : createSupabaseServiceRoleClient()
          .from("t_dashboard_maintenance")
          .select("is_active")
          .eq("id", 1)
          .maybeSingle(),
    getAutoLogoutSettings(),
  ]);
  if (maintenanceResult?.data?.is_active) {
    redirect("/maintenance");
  }

  return (
    <AppShell
      userName={context.profile?.name ?? undefined}
      email={context.user.email}
      autoLogout={autoLogout}
    >
      {children}
    </AppShell>
  );
}
