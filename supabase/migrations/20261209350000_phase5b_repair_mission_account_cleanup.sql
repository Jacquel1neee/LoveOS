alter table public.mission_tasks
  drop constraint if exists mission_tasks_created_by_fkey,
  add constraint mission_tasks_created_by_fkey
    foreign key (created_by) references auth.users(id) on delete cascade;

alter table public.mission_tasks
  drop constraint if exists mission_tasks_assigned_to_fkey,
  add constraint mission_tasks_assigned_to_fkey
    foreign key (assigned_to) references auth.users(id) on delete cascade;
