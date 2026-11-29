begin;

alter table public.admin_users
    add column if not exists role text not null default 'member';

alter table public.contact_messages
    add column if not exists phone text,
    add column if not exists service text,
    add column if not exists budget numeric(12, 2),
    add column if not exists status text not null default 'New',
    add column if not exists assigned_to uuid,
    add column if not exists follow_up_at timestamptz,
    add column if not exists meeting_status text not null default 'Not Scheduled';

do $$
begin
    if not exists (
        select 1 from pg_constraint
        where conrelid = 'public.admin_users'::regclass
          and conname = 'admin_users_role_allowed'
    ) then
        alter table public.admin_users
            add constraint admin_users_role_allowed
            check (role in ('owner', 'member'));
    end if;

    if not exists (
        select 1 from pg_constraint
        where conrelid = 'public.contact_messages'::regclass
          and conname = 'contact_messages_status_allowed'
    ) then
        alter table public.contact_messages
            add constraint contact_messages_status_allowed
            check (status in (
                'New', 'Contacted', 'Follow-up', 'Meeting Scheduled',
                'Proposal Sent', 'Converted', 'Rejected'
            ));
    end if;

    if not exists (
        select 1 from pg_constraint
        where conrelid = 'public.contact_messages'::regclass
          and conname = 'contact_messages_meeting_status_allowed'
    ) then
        alter table public.contact_messages
            add constraint contact_messages_meeting_status_allowed
            check (meeting_status in (
                'Not Scheduled', 'Scheduled', 'Completed', 'Cancelled'
            ));
    end if;

    if not exists (
        select 1 from pg_constraint
        where conrelid = 'public.contact_messages'::regclass
          and conname = 'contact_messages_budget_nonnegative'
    ) then
        alter table public.contact_messages
            add constraint contact_messages_budget_nonnegative
            check (budget is null or budget >= 0);
    end if;
end;
$$;

do $$
begin
    if not exists (
        select 1 from pg_constraint
        where conrelid = 'public.contact_messages'::regclass
          and conname = 'contact_messages_assigned_to_admin_fkey'
    ) then
        alter table public.contact_messages
            add constraint contact_messages_assigned_to_admin_fkey
            foreign key (assigned_to)
            references public.admin_users(user_id)
            on delete set null
            not valid;
    end if;
end;
$$;

create table if not exists public.deals (
    id uuid primary key default gen_random_uuid(),
    client_name text not null,
    deal_title text not null,
    deal_value numeric(12, 2) not null default 0,
    notes text,
    status text not null default 'In Progress',
    cancellation_reason text,
    created_by uuid references auth.users(id),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint deals_client_name_valid
        check (length(trim(client_name)) between 1 and 160),
    constraint deals_title_valid
        check (length(trim(deal_title)) between 1 and 200),
    constraint deals_status_allowed
        check (status in ('In Progress', 'Confirmed', 'Cancelled')),
    constraint deals_value_nonnegative check (deal_value >= 0),
    constraint deals_notes_length
        check (notes is null or length(notes) <= 5000),
    constraint deals_cancellation_reason_required
        check (
            status <> 'Cancelled'
            or (
                cancellation_reason is not null
                and length(trim(cancellation_reason)) between 1 and 1000
            )
        )
);

do $$
begin
        if not exists (
            select 1 from pg_constraint
            where conrelid = 'public.deals'::regclass
              and conname = 'deals_client_name_valid'
        ) then
            alter table public.deals
                add constraint deals_client_name_valid
                check (length(trim(client_name)) between 1 and 160) not valid;
        end if;

        if not exists (
            select 1 from pg_constraint
            where conrelid = 'public.deals'::regclass
              and conname = 'deals_title_valid'
        ) then
            alter table public.deals
                add constraint deals_title_valid
                check (length(trim(deal_title)) between 1 and 200) not valid;
        end if;

        if not exists (
            select 1 from pg_constraint
            where conrelid = 'public.deals'::regclass
              and conname = 'deals_status_allowed'
        ) then
            alter table public.deals
                add constraint deals_status_allowed
                check (status in ('In Progress', 'Confirmed', 'Cancelled')) not valid;
        end if;

        if not exists (
            select 1 from pg_constraint
            where conrelid = 'public.deals'::regclass
              and conname = 'deals_value_nonnegative'
        ) then
            alter table public.deals
                add constraint deals_value_nonnegative
                check (deal_value >= 0) not valid;
        end if;

        if not exists (
            select 1 from pg_constraint
            where conrelid = 'public.deals'::regclass
              and conname = 'deals_notes_length'
        ) then
            alter table public.deals
                add constraint deals_notes_length
                check (notes is null or length(notes) <= 5000) not valid;
        end if;

        if not exists (
            select 1 from pg_constraint
            where conrelid = 'public.deals'::regclass
              and conname = 'deals_cancellation_reason_required'
        ) then
            alter table public.deals
                add constraint deals_cancellation_reason_required
                check (
                    status <> 'Cancelled'
                    or (
                        cancellation_reason is not null
                        and length(trim(cancellation_reason)) between 1 and 1000
                    )
                ) not valid;
        end if;
end;
$$;

create table if not exists public.deal_activity_logs (
    id uuid primary key default gen_random_uuid(),
    deal_id uuid not null references public.deals(id),
    action text not null,
    details text,
    performed_by uuid references auth.users(id),
    created_at timestamptz not null default now()
);

create table if not exists public.enquiry_activity_logs (
    id uuid primary key default gen_random_uuid(),
    enquiry_id text not null,
    action text not null,
    details text,
    performed_by uuid references auth.users(id),
    created_at timestamptz not null default now()
);

create table if not exists public.projects (
    id uuid primary key default gen_random_uuid(),
    title text not null,
    category text not null,
    description text,
    image_path text not null,
    image_url text,
    demo_url text not null,
    is_published boolean not null default false,
    created_by uuid references auth.users(id),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint projects_title_valid
        check (length(trim(title)) between 1 and 160),
    constraint projects_category_valid
        check (length(trim(category)) between 1 and 80),
    constraint projects_description_length
        check (description is null or length(description) <= 5000),
    constraint projects_demo_url_http
        check (demo_url ~* '^https?://'),
    constraint projects_image_path_nonempty
        check (length(trim(image_path)) > 0)
);

alter table public.projects
    add column if not exists title text,
    add column if not exists category text,
    add column if not exists description text,
    add column if not exists image_path text,
    add column if not exists image_url text,
    add column if not exists demo_url text,
    add column if not exists is_published boolean not null default false,
    add column if not exists created_by uuid references auth.users(id),
    add column if not exists created_at timestamptz not null default now(),
    add column if not exists updated_at timestamptz not null default now();

do $$
begin
    if exists (
        select 1
        from information_schema.columns
        where table_schema = 'public'
          and table_name = 'projects'
          and column_name = 'image_url'
          and is_nullable = 'NO'
    ) then
        alter table public.projects
            alter column image_url drop not null;
    end if;

    if not exists (
        select 1 from pg_constraint
        where conrelid = 'public.projects'::regclass
          and conname = 'projects_title_valid'
    ) then
        alter table public.projects
            add constraint projects_title_valid
            check (
                title is not null
                and length(trim(title)) between 1 and 160
            ) not valid;
    end if;

    if not exists (
        select 1 from pg_constraint
        where conrelid = 'public.projects'::regclass
          and conname = 'projects_category_valid'
    ) then
        alter table public.projects
            add constraint projects_category_valid
            check (
                category is not null
                and length(trim(category)) between 1 and 80
            ) not valid;
    end if;

    if not exists (
        select 1 from pg_constraint
        where conrelid = 'public.projects'::regclass
          and conname = 'projects_description_length'
    ) then
        alter table public.projects
            add constraint projects_description_length
            check (description is null or length(description) <= 5000) not valid;
    end if;

    if not exists (
        select 1 from pg_constraint
        where conrelid = 'public.projects'::regclass
          and conname = 'projects_demo_url_http'
    ) then
        alter table public.projects
            add constraint projects_demo_url_http
            check (demo_url is not null and demo_url ~* '^https?://') not valid;
    end if;

    if not exists (
        select 1 from pg_constraint
        where conrelid = 'public.projects'::regclass
          and conname = 'projects_image_source_valid'
    ) then
        alter table public.projects
            add constraint projects_image_source_valid
            check (
                (image_path is not null and length(trim(image_path)) > 0)
                or (image_url is not null and length(trim(image_url)) > 0)
            ) not valid;
    end if;
end;
$$;

create or replace function public.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
    select exists (
        select 1
        from public.admin_users a
        where a.user_id = auth.uid()
          and a.is_active = true
    );
$$;

create or replace function public.is_admin_owner()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
    select exists (
        select 1
        from public.admin_users a
        where a.user_id = auth.uid()
          and a.is_active = true
          and a.role = 'owner'
    );
$$;

create or replace function public.set_deal_audit_fields()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public, auth, pg_temp
as $$
begin
    if tg_op = 'INSERT' then
        new.created_by := auth.uid();
        new.created_at := now();
    else
        new.created_by := old.created_by;
        new.created_at := old.created_at;
    end if;
    new.updated_at := now();
    return new;
end;
$$;

drop trigger if exists deals_set_audit_fields on public.deals;
create trigger deals_set_audit_fields
before insert or update on public.deals
for each row execute function public.set_deal_audit_fields();

create or replace function public.set_project_audit_fields()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public, auth, pg_temp
as $$
begin
    if tg_op = 'INSERT' then
        new.created_by := auth.uid();
        new.created_at := now();
    else
        new.created_by := old.created_by;
        new.created_at := old.created_at;
    end if;
    new.updated_at := now();
    return new;
end;
$$;

drop trigger if exists projects_set_audit_fields on public.projects;
create trigger projects_set_audit_fields
before insert or update on public.projects
for each row execute function public.set_project_audit_fields();

create or replace function public.guard_contact_message_assignment()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
begin
    if new.assigned_to is not null and not exists (
        select 1
        from public.admin_users a
        where a.user_id = new.assigned_to
          and a.is_active = true
    ) then
        raise exception 'Assigned team member must be an active admin';
    end if;
    return new;
end;
$$;

drop trigger if exists contact_messages_guard_assignment on public.contact_messages;
create trigger contact_messages_guard_assignment
before update of assigned_to on public.contact_messages
for each row execute function public.guard_contact_message_assignment();

create or replace function public.record_deal_activity()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
begin
    if tg_op = 'INSERT' then
        insert into public.deal_activity_logs
            (deal_id, action, details, performed_by)
        values (
            new.id,
            'Deal created',
            jsonb_build_object(
                'client_name', new.client_name,
                'deal_title', new.deal_title,
                'deal_value', new.deal_value
            )::text,
            auth.uid()
        );
        return new;
    end if;

    if row(new.status, new.cancellation_reason, new.deal_value)
        is distinct from row(old.status, old.cancellation_reason, old.deal_value) then
        insert into public.deal_activity_logs
            (deal_id, action, details, performed_by)
        values (
            new.id,
            'Deal updated',
            jsonb_build_object(
                'status', jsonb_build_array(old.status, new.status),
                'cancellation_reason',
                    jsonb_build_array(old.cancellation_reason, new.cancellation_reason),
                'deal_value', jsonb_build_array(old.deal_value, new.deal_value)
            )::text,
            auth.uid()
        );
    end if;
    return new;
end;
$$;

drop trigger if exists deals_record_activity on public.deals;
create trigger deals_record_activity
after insert or update on public.deals
for each row execute function public.record_deal_activity();

create or replace function public.record_enquiry_activity()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
begin
    if row(new.status, new.assigned_to, new.follow_up_at, new.meeting_status)
        is distinct from row(old.status, old.assigned_to, old.follow_up_at, old.meeting_status) then
        insert into public.enquiry_activity_logs
            (enquiry_id, action, details, performed_by)
        values (
            new.id::text,
            'Enquiry updated',
            jsonb_build_object(
                'status', jsonb_build_array(old.status, new.status),
                'assigned_to', jsonb_build_array(old.assigned_to, new.assigned_to),
                'follow_up_at', jsonb_build_array(old.follow_up_at, new.follow_up_at),
                'meeting_status', jsonb_build_array(old.meeting_status, new.meeting_status)
            )::text,
            auth.uid()
        );
    end if;
    return new;
end;
$$;

drop trigger if exists contact_messages_record_activity on public.contact_messages;
create trigger contact_messages_record_activity
after update on public.contact_messages
for each row execute function public.record_enquiry_activity();

create or replace function public.admin_add_member(p_user_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
    member_email text;
begin
    perform pg_catalog.pg_advisory_xact_lock(741729, 1);
    if not public.is_admin_owner() then
        raise exception 'Only an active owner may add an admin';
    end if;
    if p_role not in ('owner', 'member') then
        raise exception 'Invalid admin role';
    end if;

    select u.email into member_email
    from auth.users u
    where u.id = p_user_id;

    if member_email is null then
        raise exception 'The selected user does not exist in Supabase Auth';
    end if;

    insert into public.admin_users (user_id, email, role, is_active)
    values (p_user_id, member_email, p_role, true);
end;
$$;

create or replace function public.admin_set_member_active(
    p_user_id uuid,
    p_is_active boolean
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
    target_role text;
begin
    perform pg_catalog.pg_advisory_xact_lock(741729, 1);
    if not public.is_admin_owner() then
        raise exception 'Only an active owner may change admin access';
    end if;
    if p_user_id = auth.uid() then
        raise exception 'You cannot change your own admin access';
    end if;

    select a.role into target_role
    from public.admin_users a
    where a.user_id = p_user_id
    for update;

    if not found then
        raise exception 'Admin user not found';
    end if;

    if target_role = 'owner' and not p_is_active and not exists (
        select 1
        from public.admin_users a
        where a.user_id <> p_user_id
          and a.role = 'owner'
          and a.is_active = true
    ) then
        raise exception 'At least one active owner must remain';
    end if;

    update public.admin_users
    set is_active = p_is_active
    where user_id = p_user_id;
end;
$$;

create or replace function public.admin_set_member_role(
    p_user_id uuid,
    p_role text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
    target_role text;
begin
    perform pg_catalog.pg_advisory_xact_lock(741729, 1);
    if not public.is_admin_owner() then
        raise exception 'Only an active owner may change admin roles';
    end if;
    if p_role not in ('owner', 'member') then
        raise exception 'Invalid admin role';
    end if;
    if p_user_id = auth.uid() then
        raise exception 'You cannot change your own role';
    end if;

    select a.role into target_role
    from public.admin_users a
    where a.user_id = p_user_id
    for update;

    if not found then
        raise exception 'Admin user not found';
    end if;

    if target_role = 'owner' and p_role <> 'owner' and not exists (
        select 1
        from public.admin_users a
        where a.user_id <> p_user_id
          and a.role = 'owner'
          and a.is_active = true
    ) then
        raise exception 'At least one active owner must remain';
    end if;

    update public.admin_users
    set role = p_role
    where user_id = p_user_id;
end;
$$;

create or replace function public.admin_dashboard_summary()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
    result jsonb;
begin
    if not public.is_active_admin() then
        raise exception 'Active admin access required';
    end if;

    select jsonb_build_object(
        'totalEnquiries',
            (select count(*) from public.contact_messages),
        'newEnquiries',
            (select count(*) from public.contact_messages where status = 'New'),
        'confirmedDeals',
            (select count(*) from public.deals where status = 'Confirmed'),
        'inProgressDeals',
            (select count(*) from public.deals where status = 'In Progress'),
        'cancelledDeals',
            (select count(*) from public.deals where status = 'Cancelled'),
        'confirmedRevenue',
            coalesce((
                select sum(deal_value)
                from public.deals
                where status = 'Confirmed'
            ), 0)
    )
    into result;
    return result;
end;
$$;

revoke all on function public.admin_add_member(uuid, text) from public, anon;
revoke all on function public.admin_set_member_active(uuid, boolean) from public, anon;
revoke all on function public.admin_set_member_role(uuid, text) from public, anon;
revoke all on function public.admin_dashboard_summary() from public, anon;
revoke all on function public.is_admin_owner() from public, anon;
revoke all on function public.is_active_admin() from public, anon;
revoke all on function public.set_deal_audit_fields() from public, anon, authenticated;
revoke all on function public.set_project_audit_fields() from public, anon, authenticated;
revoke all on function public.guard_contact_message_assignment() from public, anon, authenticated;
revoke all on function public.record_deal_activity() from public, anon, authenticated;
revoke all on function public.record_enquiry_activity() from public, anon, authenticated;
grant execute on function public.is_active_admin() to anon, authenticated;
grant execute on function public.is_admin_owner() to authenticated;
grant execute on function public.admin_dashboard_summary() to authenticated;

alter table public.admin_users enable row level security;
alter table public.contact_messages enable row level security;
alter table public.deals enable row level security;
alter table public.deal_activity_logs enable row level security;
alter table public.enquiry_activity_logs enable row level security;
alter table public.projects enable row level security;
alter table storage.objects enable row level security;

drop policy if exists vighna_admin_users_select on public.admin_users;
create policy vighna_admin_users_select
on public.admin_users for select to authenticated
using (public.is_active_admin());
drop policy if exists vighna_admin_users_select_guard on public.admin_users;
create policy vighna_admin_users_select_guard
on public.admin_users as restrictive for select to public
using (public.is_active_admin());
drop policy if exists vighna_admin_users_insert_owner_guard on public.admin_users;
create policy vighna_admin_users_insert_owner_guard
on public.admin_users as restrictive for insert to authenticated
with check (public.is_admin_owner());
drop policy if exists vighna_admin_users_update_owner_guard on public.admin_users;
create policy vighna_admin_users_update_owner_guard
on public.admin_users as restrictive for update to authenticated
using (public.is_admin_owner())
with check (public.is_admin_owner());
drop policy if exists vighna_admin_users_delete_owner_guard on public.admin_users;
create policy vighna_admin_users_delete_owner_guard
on public.admin_users as restrictive for delete to authenticated
using (public.is_admin_owner());

drop policy if exists vighna_contact_insert on public.contact_messages;
create policy vighna_contact_insert
on public.contact_messages for insert to anon, authenticated
with check (true);
drop policy if exists vighna_contact_insert_guard on public.contact_messages;
create policy vighna_contact_insert_guard
on public.contact_messages as restrictive for insert to public
with check (
    length(trim(name)) between 1 and 100
    and email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    and length(trim(subject)) between 1 and 160
    and length(trim(message)) between 1 and 5000
    and (phone is null or length(phone) <= 30)
    and (service is null or length(service) <= 160)
    and (budget is null or budget >= 0)
);
drop policy if exists vighna_contact_select on public.contact_messages;
create policy vighna_contact_select
on public.contact_messages for select to authenticated
using (public.is_active_admin());
drop policy if exists vighna_contact_select_guard on public.contact_messages;
create policy vighna_contact_select_guard
on public.contact_messages as restrictive for select to public
using (public.is_active_admin());
drop policy if exists vighna_contact_update on public.contact_messages;
create policy vighna_contact_update
on public.contact_messages for update to authenticated
using (public.is_active_admin())
with check (public.is_active_admin());
drop policy if exists vighna_contact_update_guard on public.contact_messages;
create policy vighna_contact_update_guard
on public.contact_messages as restrictive for update to public
using (public.is_active_admin())
with check (public.is_active_admin());

drop policy if exists vighna_deals_select on public.deals;
create policy vighna_deals_select
on public.deals for select to authenticated
using (public.is_active_admin());
drop policy if exists vighna_deals_select_guard on public.deals;
create policy vighna_deals_select_guard
on public.deals as restrictive for select to public
using (public.is_active_admin());
drop policy if exists vighna_deals_insert on public.deals;
create policy vighna_deals_insert
on public.deals for insert to authenticated
with check (public.is_active_admin());
drop policy if exists vighna_deals_insert_guard on public.deals;
create policy vighna_deals_insert_guard
on public.deals as restrictive for insert to public
with check (public.is_active_admin());
drop policy if exists vighna_deals_update on public.deals;
create policy vighna_deals_update
on public.deals for update to authenticated
using (public.is_active_admin())
with check (public.is_active_admin());
drop policy if exists vighna_deals_update_guard on public.deals;
create policy vighna_deals_update_guard
on public.deals as restrictive for update to public
using (public.is_active_admin())
with check (public.is_active_admin());

drop policy if exists vighna_deal_logs_select on public.deal_activity_logs;
create policy vighna_deal_logs_select
on public.deal_activity_logs for select to authenticated
using (public.is_active_admin());
drop policy if exists vighna_deal_logs_select_guard on public.deal_activity_logs;
create policy vighna_deal_logs_select_guard
on public.deal_activity_logs as restrictive for select to public
using (public.is_active_admin());
drop policy if exists vighna_deal_logs_insert on public.deal_activity_logs;
drop policy if exists vighna_deal_logs_insert_guard on public.deal_activity_logs;

drop policy if exists vighna_enquiry_logs_select on public.enquiry_activity_logs;
create policy vighna_enquiry_logs_select
on public.enquiry_activity_logs for select to authenticated
using (public.is_active_admin());
drop policy if exists vighna_enquiry_logs_select_guard on public.enquiry_activity_logs;
create policy vighna_enquiry_logs_select_guard
on public.enquiry_activity_logs as restrictive for select to public
using (public.is_active_admin());
drop policy if exists vighna_enquiry_logs_insert on public.enquiry_activity_logs;
drop policy if exists vighna_enquiry_logs_insert_guard on public.enquiry_activity_logs;

drop policy if exists vighna_projects_public_select on public.projects;
create policy vighna_projects_public_select
on public.projects for select to anon, authenticated
using (is_published = true);
drop policy if exists vighna_projects_admin_select on public.projects;
create policy vighna_projects_admin_select
on public.projects for select to authenticated
using (public.is_active_admin());
drop policy if exists vighna_projects_select_guard on public.projects;
create policy vighna_projects_select_guard
on public.projects as restrictive for select to public
using (public.is_active_admin() or is_published = true);
drop policy if exists vighna_projects_insert on public.projects;
create policy vighna_projects_insert
on public.projects for insert to authenticated
with check (public.is_active_admin());
drop policy if exists vighna_projects_insert_guard on public.projects;
create policy vighna_projects_insert_guard
on public.projects as restrictive for insert to public
with check (public.is_active_admin());
drop policy if exists vighna_projects_update on public.projects;
create policy vighna_projects_update
on public.projects for update to authenticated
using (public.is_active_admin())
with check (public.is_active_admin());
drop policy if exists vighna_projects_update_guard on public.projects;
create policy vighna_projects_update_guard
on public.projects as restrictive for update to public
using (public.is_active_admin())
with check (public.is_active_admin());
drop policy if exists vighna_projects_delete on public.projects;
create policy vighna_projects_delete
on public.projects for delete to authenticated
using (public.is_active_admin());
drop policy if exists vighna_projects_delete_guard on public.projects;
create policy vighna_projects_delete_guard
on public.projects as restrictive for delete to public
using (public.is_active_admin());

insert into storage.buckets
    (id, name, public, file_size_limit, allowed_mime_types)
values (
    'project-images',
    'project-images',
    false,
    5242880,
    array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists vighna_project_images_select on storage.objects;
create policy vighna_project_images_select
on storage.objects for select to public
using (
    bucket_id = 'project-images'
    and (
        public.is_active_admin()
        or exists (
            select 1 from public.projects p
            where p.image_path = name
              and p.is_published = true
        )
    )
);
drop policy if exists vighna_project_images_select_guard on storage.objects;
create policy vighna_project_images_select_guard
on storage.objects as restrictive for select to public
using (
    bucket_id <> 'project-images'
    or public.is_active_admin()
    or exists (
        select 1 from public.projects p
        where p.image_path = name
          and p.is_published = true
    )
);
drop policy if exists vighna_project_images_insert on storage.objects;
create policy vighna_project_images_insert
on storage.objects for insert to authenticated
with check (
    bucket_id = 'project-images'
    and public.is_active_admin()
);
drop policy if exists vighna_project_images_insert_guard on storage.objects;
create policy vighna_project_images_insert_guard
on storage.objects as restrictive for insert to public
with check (
    bucket_id <> 'project-images'
    or public.is_active_admin()
);
drop policy if exists vighna_project_images_update on storage.objects;
create policy vighna_project_images_update
on storage.objects for update to authenticated
using (bucket_id = 'project-images' and public.is_active_admin())
with check (bucket_id = 'project-images' and public.is_active_admin());
drop policy if exists vighna_project_images_update_guard on storage.objects;
create policy vighna_project_images_update_guard
on storage.objects as restrictive for update to public
using (bucket_id <> 'project-images' or public.is_active_admin())
with check (bucket_id <> 'project-images' or public.is_active_admin());
drop policy if exists vighna_project_images_delete on storage.objects;
create policy vighna_project_images_delete
on storage.objects for delete to authenticated
using (bucket_id = 'project-images' and public.is_active_admin());
drop policy if exists vighna_project_images_delete_guard on storage.objects;
create policy vighna_project_images_delete_guard
on storage.objects as restrictive for delete to public
using (bucket_id <> 'project-images' or public.is_active_admin());

revoke all on public.admin_users from public, anon, authenticated;
grant select on public.admin_users to authenticated;

revoke all on public.contact_messages from public, anon, authenticated;
grant select on public.contact_messages to authenticated;
grant insert (name, email, subject, message, phone, service, budget)
    on public.contact_messages to anon, authenticated;
grant update (status, assigned_to, follow_up_at, meeting_status)
    on public.contact_messages to authenticated;

revoke all on public.deals from public, anon, authenticated;
grant select on public.deals to authenticated;
grant insert (client_name, deal_title, deal_value, notes, status, cancellation_reason)
    on public.deals to authenticated;
grant update (client_name, deal_title, deal_value, notes, status, cancellation_reason)
    on public.deals to authenticated;

revoke all on public.deal_activity_logs from public, anon, authenticated;
grant select on public.deal_activity_logs to authenticated;

revoke all on public.enquiry_activity_logs from public, anon, authenticated;
grant select on public.enquiry_activity_logs to authenticated;

revoke all on public.projects from public, anon, authenticated;
grant select on public.projects to anon, authenticated;
grant insert, delete on public.projects to authenticated;
grant update (title, category, description, image_path, demo_url, is_published)
    on public.projects to authenticated;
grant execute on function public.admin_add_member(uuid, text) to authenticated;
grant execute on function public.admin_set_member_active(uuid, boolean) to authenticated;
grant execute on function public.admin_set_member_role(uuid, text) to authenticated;

notify pgrst, 'reload schema';
commit;
