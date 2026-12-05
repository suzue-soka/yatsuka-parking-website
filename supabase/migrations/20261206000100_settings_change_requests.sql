-- Settings-change requests from the partner portal (owner, 2026-12-06): the shop edits its machine
-- settings with the simulator and sends them as a machine request of kind 'change'. The request carries
-- the opening hours used for the values and the wished start date. Approval uses decide_machine_request
-- as for extra machines.
alter table public.machine_requests drop constraint if exists machine_requests_kind_check;
alter table public.machine_requests add constraint machine_requests_kind_check check (kind in ('application', 'additional', 'change'));
alter table public.machine_requests add column if not exists open_time text;
alter table public.machine_requests add column if not exists close_time text;
alter table public.machine_requests add column if not exists start_on date;
-- The machine a change is for, as the shop names it; null = all the shop's machines
alter table public.machine_requests add column if not exists target text;
