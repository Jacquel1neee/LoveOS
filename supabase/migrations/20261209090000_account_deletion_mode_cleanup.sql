alter table public.couples
  drop constraint couples_permission_lead_fkey,
  add constraint couples_permission_lead_fkey
    foreign key (permission_lead) references auth.users(id) on delete cascade;

alter table private.couple_mode_proposals
  drop constraint couple_mode_proposals_permission_lead_fkey,
  add constraint couple_mode_proposals_permission_lead_fkey
    foreign key (permission_lead) references auth.users(id) on delete cascade;
