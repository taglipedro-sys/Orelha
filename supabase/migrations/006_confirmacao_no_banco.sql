-- guarda no banco a última resposta a "Ainda está lendo?", para valer em todos os aparelhos
alter table public.sessoes add column if not exists confirmado_em timestamptz;
