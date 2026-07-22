alter table public.child_readiness_criteria
drop constraint if exists child_readiness_criteria_category_check;

update public.child_readiness_criteria
set category = 'health'
where category = 'health-support'
  and criterion_key = 'health-consultation';

update public.child_readiness_criteria
set category = 'support'
where category = 'health-support';

alter table public.child_readiness_criteria
add constraint child_readiness_criteria_category_check
check (category in ('decision', 'finances', 'daily-life', 'health', 'support'));
