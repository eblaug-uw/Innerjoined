do $$
declare t text;
begin
  foreach t in array array['season','circuit','team','driver','grand_prix','vehicle','employ','engine_supplier','grand_prix_result'] loop
    execute format('create policy "mods insert" on %I for insert to authenticated with check (true)', t);
    execute format('create policy "mods update" on %I for update to authenticated using (true) with check (true)', t);
    execute format('create policy "mods delete" on %I for delete to authenticated using (true)', t);
  end loop;
end $$;