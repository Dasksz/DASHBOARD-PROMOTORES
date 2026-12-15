-- Synchronize the promoter survey identifiers selected in Evolution.
create table public.commercial_involves_reconciliation (
  recipient_code text primary key, previous_code text, survey_code text, reconciled_at timestamptz not null default now()
);
alter table public.commercial_involves_reconciliation enable row level security;
revoke all on public.commercial_involves_reconciliation from anon,authenticated;
grant all on public.commercial_involves_reconciliation to service_role;
insert into public.commercial_involves_reconciliation(recipient_code,previous_code,survey_code)
select b.code,b.involves_code,s.survey_code from public.commercial_promoter_bindings b join (values
  ('promotor1','PROMOTOR1'),
  ('promotor10','PROMOTOR10'),
  ('promotor11','PROMOTOR11'),
  ('promotor12','PROMOTOR12'),
  ('promotor13','PROMOTOR13'),
  ('promotor14','PROMOTOR14'),
  ('promotor15','PROMOTOR15'),
  ('promotor16','PROMOTOR16'),
  ('promotor17','PROMOTOR17'),
  ('promotor18','PROMOTOR18'),
  ('promotor2','PROMOTOR2'),
  ('promotor3','PROMOTOR3'),
  ('promotor3001',null),
  ('promotor3002',null),
  ('promotor3003',null),
  ('promotor3004',null),
  ('promotor3005',null),
  ('promotor3006',null),
  ('promotor3007',null),
  ('promotor3009',null),
  ('promotor3010',null),
  ('promotor4','PROMOTOR4'),
  ('promotor5','PROMOTOR5'),
  ('promotor6','PROMOTOR6'),
  ('promotor7','PROMOTOR7'),
  ('promotor9','PROMOTOR9'),
  ('promtor3008',null)
) as s(code,survey_code) on b.code=s.code;
do $$ begin
  if (select count(*) from public.commercial_involves_reconciliation) <> 27 then
    raise exception 'Há promotores sem vínculo compartilhado. Confira antes de sincronizar.';
  end if;
end $$;
update public.commercial_promoter_bindings b set involves_code=r.survey_code,updated_at=now()
from public.commercial_involves_reconciliation r where b.code=r.recipient_code;
