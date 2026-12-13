-- Demo logins: link existing Supabase Auth users to Zephyr profiles.
-- Run once in the Supabase SQL editor (safe to re-run). Creates profile rows only:
-- no sample artist personas, so matching still only sees real, set-up artists.
-- The artist account stays on the setup step, as a new artist would.
-- Talent managers are deferred, so manager.demo is not linked.

insert into zephyr.profiles (id, name, email, company, role, setup_complete)
values
  ('40000000-0000-0000-0000-000000000001', 'Mara Lumen', 'creator.demo@hackstage.test', '', 'artist', false),
  ('40000000-0000-0000-0000-000000000002', 'Voltare Brand Team', 'brand.demo@hackstage.test', 'Voltare', 'brand', true)
on conflict (id) do nothing;
