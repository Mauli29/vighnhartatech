# Vighnaharta Tech

Static public site and admin panel built with HTML, CSS, vanilla JavaScript and
Supabase. Deploy the repository root as the Cloudflare Pages project directory.
The admin entry point is `/admin/`; its pages use the shared client, auth guard,
navigation and styles under `admin/shared/`.

## Supabase setup

1. In Supabase SQL Editor, run
   `supabase/migrations/20261127_admin_schema_security.sql`.
   It adds the missing admin/enquiry/project schema, applies constraints to the
   existing deals tables, and applies RLS; it does not drop existing tables or
   records. Constraints added to an already-existing deals table are `NOT
   VALID` to avoid rejecting or rewriting legacy rows; review the counts in
   `supabase/verification.sql`, then validate those constraints after resolving
   any legacy violations. The public contact form also requires the added
   enquiry columns.
2. The added `admin_users.role` column defaults existing admins to `member`.
   Promote the intended owner once, replacing the email below:

   ```sql
   update public.admin_users
   set role = 'owner'
   where user_id = (
       select id from auth.users
       where lower(email) = lower('YOUR_OWNER_EMAIL')
   )
   and is_active = true;
   ```

   Confirm exactly one row changed. Keep at least one active owner; the RPCs
   prevent the last owner from being deactivated or demoted.
3. In Authentication settings, enable the intended sign-in provider and add the
   deployed reset page to the redirect URL allowlist:
   `https://YOUR_DOMAIN/admin/login/reset-password.html`.
   For local preview, also allow the exact localhost URL and port used.
4. Review the existing `contact_messages` RLS policies before deployment.
   The migration adds restrictive guards instead of deleting policies whose
   purpose could not be verified. Run `supabase/verification.sql` in the SQL
   Editor and confirm its outputs.

The browser uses only the Supabase publishable key in
`admin/shared/config.js`; never put a service-role key in the site.
The project image bucket is private and limited to JPEG, PNG and WebP files up
to 5 MB. Anonymous clients can access a project image only while its project is
published; active admins can access images for management. The migration adds
the storage path fields to an existing projects table without dropping its
legacy image URL values. The public home page loads published projects into the
Demo Catalogue, downloads new preview images through the bucket's row-level
policies, and continues to display safe legacy image URLs. The existing
`projects.demo_url` stores the actual hosted website URL and powers both the
embedded View Website preview and the Live Demo link. The preview modal also
offers Open in New Tab for sites that block iframe embedding. No separate
`preview_url` column is required.

## Verification checklist

- Sign out, open `/admin/dashboard/dashboard.html` directly, and confirm the
  app redirects to login without displaying protected records.
- Confirm the public Demo Catalogue shows only published projects, images load,
  View Website opens the hosted page when framing is permitted, and both the
  modal fallback and Live Demo link open the saved URL in a new tab.
- Sign in as an active admin, inspect dashboard statistics, create a deal,
  update its status, and confirm a cancellation without a reason is rejected.
- Submit a public enquiry, confirm anonymous reads are denied, then update its
  status, assignment and follow-up as an admin.
- Create, edit, publish, unpublish and delete a project; verify image cleanup
  and that anonymous project queries return published records only.
- Confirm only an owner can add existing Auth users or change team access, and
  that self-lockout is rejected.
- Exercise the password reset link, logout, session expiry, and each admin
  navigation link on desktop and a narrow mobile viewport.

The migration has to be applied in the Supabase project before the updated
contact form, deals, enquiries, dashboard summary, team RPCs or projects screens
can work. Browser frontend checks do not replace RLS: verify policy behavior
with anon and authenticated test accounts before deployment.