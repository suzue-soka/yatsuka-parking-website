-- Customer types of the simulator saved with a machine request (owner, 2026-12-06): the application
-- and a settings-change request keep the types the shop entered ([{h, m, n, pick}]), so the portal's
-- settings-change form starts from them. The site saves a request without the column too.
alter table public.machine_requests add column if not exists sim_types jsonb;
