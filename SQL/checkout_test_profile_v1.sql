-- Isolated promoter test profile linked to an existing Auth account.
-- No production visit, PDV coordinates, reporting rows, or notification triggers are written.
create table dashboard_private.checkout_test_profiles (
    user_id uuid primary key references auth.users(id) on delete cascade,
    enabled boolean not null default true,
    granted_at timestamptz not null default now()
);
create table dashboard_private.checkout_test_visits (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references dashboard_private.checkout_test_profiles(user_id) on delete cascade,
    checkin_at timestamptz not null default now(),
    checkout_at timestamptz,
    questionnaire jsonb,
    gps_available boolean,
    check (checkout_at is null or (checkout_at >= checkin_at and questionnaire is not null))
);
create unique index checkout_test_one_open on dashboard_private.checkout_test_visits(user_id) where checkout_at is null;
create index checkout_test_recent on dashboard_private.checkout_test_visits(user_id, checkin_at desc);
create table dashboard_private.checkout_test_photos (
    visit_id uuid not null references dashboard_private.checkout_test_visits(id) on delete cascade,
    position smallint not null check (position between 1 and 4),
    jpeg bytea not null check (octet_length(jpeg) between 8 and 256000),
    primary key (visit_id, position)
);
alter table dashboard_private.checkout_test_profiles enable row level security;
alter table dashboard_private.checkout_test_visits enable row level security;
alter table dashboard_private.checkout_test_photos enable row level security;
revoke all on dashboard_private.checkout_test_profiles, dashboard_private.checkout_test_visits,
    dashboard_private.checkout_test_photos from public, anon, authenticated, service_role;

create or replace function dashboard_private.can_use_checkout_test()
returns boolean language sql stable security definer set search_path='' as $$
    select auth.uid() is not null and exists (
        select 1 from dashboard_private.checkout_test_profiles t join public.profiles p on p.id=t.user_id
        where t.user_id=auth.uid() and t.enabled and p.status='aprovado' and p.role='adm'
    );
$$;
revoke all on function dashboard_private.can_use_checkout_test() from public, anon, authenticated, service_role;

create or replace function public.checkout_test_get_v1()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
    visit dashboard_private.checkout_test_visits;
begin
    if not dashboard_private.can_use_checkout_test() then return jsonb_build_object('enabled', false); end if;
    select * into visit from dashboard_private.checkout_test_visits
       where user_id=auth.uid() order by checkout_at is null desc, checkin_at desc limit 1;
    return jsonb_build_object('enabled',true,'pdv','999999','visit_id',visit.id,
        'checkin_at',visit.checkin_at,'checkout_at',visit.checkout_at,
        'photo_count',(select count(*) from dashboard_private.checkout_test_photos where visit_id=visit.id));
end;
$$;

create or replace function public.checkout_test_start_v1()
returns jsonb language plpgsql security definer set search_path='' as $$
begin
    if not dashboard_private.can_use_checkout_test() then
        raise exception 'Perfil de teste não autorizado.' using errcode='42501';
    end if;
    insert into dashboard_private.checkout_test_visits(user_id) values(auth.uid())
        on conflict (user_id) where checkout_at is null do nothing;
    return public.checkout_test_get_v1();
end;
$$;

create or replace function public.checkout_test_finish_v1(p_visit_id uuid, p_questionnaire jsonb, p_photos jsonb, p_gps_available boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
    visit dashboard_private.checkout_test_visits;
    encoded text;
    jpeg_bytes bytea;
    photo_index smallint := 0;
    validated_refs jsonb := '[]'::jsonb;
begin
    if not dashboard_private.can_use_checkout_test() then
        raise exception 'Perfil de teste não autorizado.' using errcode='42501';
    end if;
    select * into visit from dashboard_private.checkout_test_visits
        where id=p_visit_id and user_id=auth.uid() for update;
    if not found then raise exception 'Visita de teste não encontrada.' using errcode='22023'; end if;
    -- An interrupted response can be retried without closing a visit twice.
    if visit.checkout_at is not null then
        return jsonb_build_object('enabled',true,'pdv','999999','visit_id',visit.id,
            'checkin_at',visit.checkin_at,'checkout_at',visit.checkout_at,
            'photo_count',(select count(*) from dashboard_private.checkout_test_photos where visit_id=visit.id));
    end if;
    if p_photos is null or jsonb_typeof(p_photos)<>'array' then
        raise exception 'Anexe pelo menos uma foto para finalizar o checkout.' using errcode='23514';
    end if;
    if jsonb_array_length(p_photos)<1 or jsonb_array_length(p_photos)>4 then
        raise exception 'Anexe de 1 a 4 fotos para finalizar o checkout.' using errcode='23514';
    end if;
    if p_questionnaire is null or octet_length(p_questionnaire::text)>8192 then
        raise exception 'Questionário de teste inválido.' using errcode='23514';
    end if;
    for encoded in select value from jsonb_array_elements_text(p_photos) loop
        if encoded is null or length(encoded)>341336 or length(encoded)%4<>0 or encoded !~ '^[A-Za-z0-9+/]+={0,2}$' then
            raise exception 'Foto inválida ou acima do limite de 250 KB.' using errcode='23514';
        end if;
        jpeg_bytes := decode(encoded,'base64');
        if octet_length(jpeg_bytes) not between 8 and 256000
            or substring(jpeg_bytes from 1 for 3)<>decode('ffd8ff','hex')
            or right(encode(substring(jpeg_bytes from octet_length(jpeg_bytes)-1),'hex'),4)<>'ffd9' then
            raise exception 'Envie uma imagem JPEG válida de até 250 KB.' using errcode='23514';
        end if;
        photo_index := photo_index + 1;
        -- O gatilho e a política de notificações do ambiente real nunca veem estas imagens.
        insert into dashboard_private.checkout_test_photos(visit_id,position,jpeg)
        values(visit.id,photo_index,jpeg_bytes);
        validated_refs := validated_refs || jsonb_build_array(jsonb_build_object('url','private-test:'||photo_index,'tipo','geral'));
    end loop;
    if not dashboard_private.has_checkout_questionnaire_v2(jsonb_build_object('questionario_checkout',p_questionnaire,'fotos',validated_refs)) then
        raise exception 'Responda às perguntas 1 a 10 do questionário para finalizar o checkout.' using errcode='23514';
    end if;
    update dashboard_private.checkout_test_visits set
        checkout_at=greatest(clock_timestamp(),checkin_at), questionnaire=p_questionnaire, gps_available=p_gps_available
        where id=visit.id returning * into visit;
    return jsonb_build_object('enabled',true,'pdv','999999','visit_id',visit.id,'checkin_at',visit.checkin_at,
        'checkout_at',visit.checkout_at,'photo_count',photo_index);
end;
$$;

revoke all on function public.checkout_test_get_v1(), public.checkout_test_start_v1(),
    public.checkout_test_finish_v1(uuid,jsonb,jsonb,boolean) from public, anon, authenticated, service_role;
grant execute on function public.checkout_test_get_v1(), public.checkout_test_start_v1(),
    public.checkout_test_finish_v1(uuid,jsonb,jsonb,boolean) to authenticated;
