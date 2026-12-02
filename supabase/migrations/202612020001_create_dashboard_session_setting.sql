-- Global session policy for the dashboard (idle auto logout).
-- Singleton row (id = 1), managed by admins from Settings > Overview.
create table if not exists public.t_dashboard_session_setting (
  id smallint primary key default 1,
  auto_logout_enabled boolean not null default true,
  idle_timeout_minutes integer not null default 30,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  constraint t_dashboard_session_setting_singleton_check check (id = 1),
  constraint t_dashboard_session_setting_idle_timeout_check
    check (idle_timeout_minutes between 5 and 1440)
);

-- Preserve the previous hardcoded behavior: enabled, 30 minutes.
insert into public.t_dashboard_session_setting (id, auto_logout_enabled, idle_timeout_minutes)
values (1, true, 30)
on conflict (id) do nothing;

alter table public.t_dashboard_session_setting enable row level security;

drop trigger if exists set_t_dashboard_session_setting_updated_at
  on public.t_dashboard_session_setting;
create trigger set_t_dashboard_session_setting_updated_at
before update on public.t_dashboard_session_setting
for each row execute function public.set_updated_at();

-- The request proxy reads this policy with the anon key (same as maintenance
-- status). It contains no sensitive data.
drop policy if exists "public can read dashboard session setting"
  on public.t_dashboard_session_setting;
create policy "public can read dashboard session setting"
  on public.t_dashboard_session_setting for select
  to anon, authenticated
  using (true);

drop policy if exists "service role can manage dashboard session setting"
  on public.t_dashboard_session_setting;
create policy "service role can manage dashboard session setting"
  on public.t_dashboard_session_setting for all
  to service_role
  using (true)
  with check (true);
