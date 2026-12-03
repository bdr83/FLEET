-- Branch scope in the database (security finding S7).
-- A member limited to some branches (org.membership.scope_branch_ids) only sees and writes rows of those
-- branches, on every table that carries branch_id. Rows with no branch stay visible (company-wide work),
-- matching the rule the tasks and reports endpoints already applied by hand.
-- The API sets app.branch_ids per request (DbService.withTenant); empty = no branch limit.
-- Because sector screens join through ops.task, fleet.asset and workforce.worker, they inherit the limit.
CREATE OR REPLACE FUNCTION core.branch_visible(p_branch uuid) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT p_branch IS NULL
      OR nullif(current_setting('app.branch_ids', true), '') IS NULL
      OR p_branch = ANY (nullif(current_setting('app.branch_ids', true), '')::uuid[])
$$;

DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT c.oid::regclass AS tbl FROM pg_class c
           JOIN pg_namespace n ON n.oid = c.relnamespace
           JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'branch_id' AND NOT a.attisdropped
           WHERE c.relkind IN ('r','p') AND NOT c.relispartition
             AND n.nspname IN ('org','fleet','workforce','shift','ops','geo','billing','core','crm','maint')
             AND NOT EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid AND p.polname = 'branch_scope')
  LOOP
    EXECUTE format('CREATE POLICY branch_scope ON %s AS RESTRICTIVE USING (core.branch_visible(branch_id)) WITH CHECK (core.branch_visible(branch_id))', t.tbl);
  END LOOP;
END $$;
