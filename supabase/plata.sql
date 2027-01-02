-- Doña Cecilia: la sección "Plata" (gastos, ingresos y cuentas). Pedido de Tomás, 15/12/2026.
-- La ven y la cargan SOLO las personas anotadas en plata_acceso (por su mail de la app). Nadie más:
-- ni en la pantalla ni pidiéndole los datos a la base, ni en el registro del asistente.
--
-- Se pega entero en Supabase → SQL Editor → New query → Run. Se puede correr más de una vez sin problema.
-- Después, volver a correr asistente.sql (así el asistente también puede cargar gastos).
-- Al final de este archivo hay que poner los 3 mails (Tomás, Francisco y Juan) en la línea del insert.

-- 1) Quiénes pueden ver la plata (por mail). Nadie la lee directo: solo la usa la función de abajo.
create table if not exists public.plata_acceso (email text primary key);
alter table public.plata_acceso enable row level security;   -- sin políticas: nadie la lee directo

create or replace function public.puede_plata() returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.plata_acceso a where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))) $$;
revoke all on function public.puede_plata() from public;
grant execute on function public.puede_plata() to authenticated;

-- 2) La tabla de siempre: todo igual que antes, salvo lo de plata (coleccion = 'plata'), que solo lo ven y cargan ellos.
drop policy if exists "usuarios leen"      on public.registros;
drop policy if exists "usuarios cargan"    on public.registros;
drop policy if exists "usuarios modifican" on public.registros;
create policy "usuarios leen"      on public.registros for select to authenticated using (coleccion <> 'plata' or public.puede_plata());
create policy "usuarios cargan"    on public.registros for insert to authenticated with check (coleccion <> 'plata' or public.puede_plata());
create policy "usuarios modifican" on public.registros for update to authenticated
  using (coleccion <> 'plata' or public.puede_plata()) with check (coleccion <> 'plata' or public.puede_plata());

-- 3) El registro del asistente: lo de plata tampoco se ve ahí si no sos uno de ellos.
do $$ begin
  if to_regclass('public.asistente_registro') is not null then
    execute 'drop policy if exists "usuarios leen el registro del asistente" on public.asistente_registro';
    execute 'create policy "usuarios leen el registro del asistente" on public.asistente_registro for select to authenticated using (coleccion <> ''plata'' or public.puede_plata())';
  end if;
end $$;

-- 4) El aviso de los lunes (Netlify, con la clave del calendario): los movimientos de plata y SOLO los celulares
--    de quienes están en plata_acceso. A nadie más le llega.
create or replace function public.push_plata(p_clave text)
returns jsonb language sql stable security definer set search_path = public
as $$
  select case when exists (select 1 from public.calendario_clave k where k.clave = p_clave) then
    jsonb_build_object(
      'subs',  coalesce((select jsonb_agg(to_jsonb(s)) from public.push_suscripciones s
                         join auth.users u on u.id = s.usuario
                         where exists (select 1 from public.plata_acceso a where lower(a.email) = lower(u.email))), '[]'::jsonb),
      'filas', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'data', r.data))
                         from public.registros r where not r.borrado and r.coleccion = 'plata'), '[]'::jsonb))
  end
$$;
revoke all on function public.push_plata(text) from public;
grant execute on function public.push_plata(text) to anon, authenticated;

-- 5) Los 3 mails (los de la app). Cambiá los mails de ejemplo por los reales y corré de nuevo.
-- insert into public.plata_acceso (email) values ('mail-de-tomas@ejemplo.com'), ('mail-de-francisco@ejemplo.com'), ('mail-de-juan@ejemplo.com') on conflict do nothing;
