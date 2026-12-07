begin;

set local search_path = pg_catalog, pg_temp;

-- Preserve audit metadata while merging marks from both source lists.
alter table public.species disable trigger touch;
update public.species
set threatened = true
where threatened_te_kakano and threatened is distinct from true;
alter table public.species enable trigger touch;

-- PostgreSQL requires rebuilding views to remove a column. Save the reporting
-- SQL and access grants before recreating the views in dependency order.
create temporary table threatened_views on commit drop as
select v.name, v.position, pg_get_viewdef(c.oid, true) as definition,
  (select string_agg(format('grant %s on public.%I to %s%s;',
    a.privilege_type, c.relname,
    case when a.grantee = 0 then 'public' else quote_ident(r.rolname) end,
    case when a.is_grantable then ' with grant option' else '' end), E'\n')
   from aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee
   where a.grantee <> c.relowner) as grants
from unnest(array[
  'line_details', 'site_area_species', 'site_area_seasons',
  'totals_by_season', 'totals_by_site', 'totals_by_area',
  'totals_by_species', 'season_species', 'season_sites', 'totals_by_question'
]) with ordinality v(name, position)
join pg_class c on c.oid = to_regclass(format('public.%I', v.name));

do $$
declare
  v record;
  history_filter text := pg_get_functiondef('public.filter_planting_history(jsonb,boolean)'::regprocedure);
  review_rows text := pg_get_functiondef('public.read_public_review_rows(jsonb,boolean,integer)'::regprocedure);
  records_page text := pg_get_functiondef('public.read_records_page(jsonb,boolean,text,integer)'::regprocedure);
begin
  drop function public.read_records_page(jsonb, boolean, text, integer),
    public.read_public_review_rows(jsonb, boolean, integer), public.filter_planting_history(jsonb, boolean);

  for v in select * from threatened_views order by position desc loop
    execute format('drop view public.%I', v.name);
  end loop;

  alter table public.species drop column threatened_te_kakano;

  for v in select * from threatened_views order by position loop
    if v.name = 'line_details' then
      v.definition := regexp_replace(v.definition, ',\s+sp\.threatened_te_kakano\y', '');
    end if;
    execute format('create view public.%I with (security_invoker = true) as %s', v.name, v.definition);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', v.name);
    if v.grants is not null then execute v.grants; end if;
  end loop;

  execute history_filter;
  execute review_rows;
  execute records_page;

  revoke all on function public.filter_planting_history(jsonb, boolean),
    public.read_public_review_rows(jsonb, boolean, integer), public.read_records_page(jsonb, boolean, text, integer)
    from public, anon, authenticated, service_role;
  grant execute on function public.filter_planting_history(jsonb, boolean),
    public.read_public_review_rows(jsonb, boolean, integer) to anon, authenticated, service_role;
  grant execute on function public.read_records_page(jsonb, boolean, text, integer) to authenticated, service_role;

  execute replace(
    pg_get_functiondef('public.read_history_references(text)'::regprocedure),
    '''threatened_te_kakano'', s.threatened_te_kakano, ', ''
  );
end $$;

commit;
