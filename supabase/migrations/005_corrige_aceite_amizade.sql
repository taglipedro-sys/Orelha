-- Quem recebe um pedido de amizade só pode mudar o status dele.
-- Antes, a regra "amizades_aceitar" deixava trocar também o solicitante,
-- criando amizade com alguém que nunca pediu nem aceitou.
revoke update on public.amizades from public, anon, authenticated;
grant update (status) on public.amizades to authenticated;
