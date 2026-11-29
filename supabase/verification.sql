select table_name, column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name in (
      'admin_users',
      'contact_messages',
      'deals',
      'deal_activity_logs',
      'enquiry_activity_logs',
      'projects'
  )
order by table_name, ordinal_position;

select n.nspname as schema_name,
       c.relname as table_name,
       c.relrowsecurity as rls_enabled,
       c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where (n.nspname = 'public' and c.relname in (
          'admin_users',
          'contact_messages',
          'deals',
          'deal_activity_logs',
          'enquiry_activity_logs',
          'projects'
      ))
   or (n.nspname = 'storage' and c.relname = 'objects')
order by n.nspname, c.relname;

select schemaname,
       tablename,
       policyname,
       permissive,
       roles,
       cmd,
       qual,
       with_check
from pg_policies
where (schemaname = 'public' and tablename in (
          'admin_users',
          'contact_messages',
          'deals',
          'deal_activity_logs',
          'enquiry_activity_logs',
          'projects'
      ))
   or (schemaname = 'storage' and tablename = 'objects')
order by schemaname, tablename, policyname;

select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'project-images';

select p.proname as function_name,
       p.prosecdef as security_definer,
       p.proconfig as function_settings
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
      'is_active_admin',
      'is_admin_owner',
      'admin_add_member',
      'admin_set_member_active',
      'admin_set_member_role',
      'admin_dashboard_summary'
  )
order by p.proname;

select c.conrelid::regclass as table_name,
       c.conname as constraint_name,
       c.contype as constraint_type,
       c.convalidated as validated
from pg_constraint c
where c.conrelid in (
    'public.deals'::regclass,
    'public.projects'::regclass,
    'public.contact_messages'::regclass,
    'public.admin_users'::regclass
)
  and c.conname in (
      'deals_client_name_valid',
      'deals_title_valid',
      'deals_status_allowed',
      'deals_value_nonnegative',
      'deals_notes_length',
      'deals_cancellation_reason_required',
      'projects_image_source_valid',
      'projects_demo_url_http',
      'admin_users_role_allowed',
      'contact_messages_status_allowed',
      'contact_messages_meeting_status_allowed',
      'contact_messages_budget_nonnegative'
  )
order by c.conrelid::regclass::text, c.conname;

select c.conrelid::regclass as referencing_table,
       c.conname as foreign_key,
       c.confrelid::regclass as referenced_table,
       pg_get_constraintdef(c.oid) as definition,
       c.convalidated as validated
from pg_constraint c
where c.contype = 'f'
  and c.conrelid in (
      'public.admin_users'::regclass,
      'public.contact_messages'::regclass,
      'public.deals'::regclass,
      'public.deal_activity_logs'::regclass,
      'public.enquiry_activity_logs'::regclass,
      'public.projects'::regclass
  )
order by c.conrelid::regclass::text, c.conname;

select has_table_privilege('anon', 'public.admin_users', 'select')
           as anon_can_select_admin_users,
       has_table_privilege('anon', 'public.contact_messages', 'select')
           as anon_can_select_contact_messages,
       has_table_privilege('anon', 'public.contact_messages', 'insert')
           as anon_can_insert_contact_messages,
       has_table_privilege('anon', 'public.deals', 'select')
           as anon_can_select_deals,
       has_table_privilege('authenticated', 'public.admin_users', 'update')
           as authenticated_can_directly_update_team,
       has_table_privilege('authenticated', 'public.admin_users', 'insert')
           as authenticated_can_directly_insert_team,
       has_function_privilege(
           'anon',
           'public.admin_add_member(uuid,text)',
           'execute'
       ) as anon_can_call_add_member,
       has_function_privilege(
           'authenticated',
           'public.admin_add_member(uuid,text)',
           'execute'
       ) as authenticated_can_call_owner_checked_add_member;

select count(*) filter (
           where length(trim(client_name)) not between 1 and 160
       ) as invalid_client_names,
       count(*) filter (
           where length(trim(deal_title)) not between 1 and 200
       ) as invalid_deal_titles,
       count(*) filter (
           where status not in ('In Progress', 'Confirmed', 'Cancelled')
       ) as invalid_deal_statuses,
       count(*) filter (
           where deal_value < 0
       ) as negative_deal_values,
       count(*) filter (
           where notes is not null and length(notes) > 5000
       ) as overlong_notes,
       count(*) filter (
           where status = 'Cancelled'
             and (
                 cancellation_reason is null
                 or length(trim(cancellation_reason)) not between 1 and 1000
             )
       ) as cancelled_deals_without_reason
from public.deals;
