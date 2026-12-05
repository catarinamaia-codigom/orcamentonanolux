-- HUB SOMMAR — teste das regras de acesso (rodar depois que a etapa 2 copiar os dados).
-- Supabase → SQL Editor → cole → troque os dois ids abaixo → Run.
-- Mostra quantas linhas cada pessoa enxerga. O vendedor deve ver menos que a Diretoria,
-- e quem não fez login tem que ver 0.
do $$
declare
  vendedor text := 'COLE_AQUI_O_ID_DE_UM_VENDEDOR';
  diretor  text := 'COLE_AQUI_O_ID_DE_UM_DIRETOR';
  quem text; aid uuid; n_cli int; n_neg int; n_toq int; n_ati int; n_anon int;
begin
  foreach quem in array array[vendedor, diretor] loop
    select auth_id into aid from public.usuarios where id = quem;
    if aid is null then raise notice '% ainda não tem login no Supabase', quem; continue; end if;
    perform set_config('request.jwt.claims', json_build_object('sub', aid, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into n_cli from public.clientes;
    select count(*) into n_neg from public.negocios;
    select count(*) into n_toq from public.toques;
    select count(*) into n_ati from public.atividades;
    reset role;
    raise notice '%: clientes %, negócios %, touches %, atividades %', quem, n_cli, n_neg, n_toq, n_ati;
  end loop;
  set local role anon;
  begin select count(*) into n_anon from public.clientes; exception when others then n_anon := 0; end;
  reset role;
  raise notice 'Sem login: clientes % (tem que ser 0)', n_anon;
end $$;
