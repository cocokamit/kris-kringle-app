-- Removes the Kris Kringle app from the database completely:
-- every group, participant, wishlist, message and encryption key, plus its functions.
-- It touches nothing else in the project. This cannot be undone.
--
-- pgcrypto is left installed: Supabase installs it in every project by default
-- and other apps may use it.

drop function if exists public.kk_create_event(text, timestamptz, text, text);
drop function if exists public.kk_event(uuid);
drop function if exists public.kk_join(uuid, text, jsonb, text);
drop function if exists public.kk_me(text);
drop function if exists public.kk_update_wishlist(text, jsonb, text);
drop function if exists public.kk_send_message(text, text, text);
drop function if exists public.kk_admin(text);
drop function if exists public.kk_admin_update_event(text, text, timestamptz, text, text);
drop function if exists public.kk_admin_remove(text, uuid);
drop function if exists public.kk_admin_draw(text);
drop function if exists public.kk_admin_undo_draw(text);
drop function if exists public.kk_reveal(uuid);

drop schema if exists kk cascade;
