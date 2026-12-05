# Banco Supabase do HUB SOMMAR

Migração em etapas. Plano completo: https://claude.ai/artifact/DbBbw8UgNdLKA7cbM2VrZ9

| Arquivo | Quando rodar |
| --- | --- |
| `01-tabelas-e-regras.sql` | Etapa 1. Supabase → SQL Editor → New query → colar → Run. Pode rodar de novo. |
| `02-teste-regras.sql` | Depois da etapa 2 (dados copiados), para conferir quem vê o quê. |

Projeto: `https://soamykpkalqnrpfwhrik.supabase.co` (região São Paulo, plano Free).

- A chave **publishable** fica em `config.js`; é pública por natureza.
- A chave **secret** fica só nas propriedades do Apps Script (`SUPABASE_SECRET`), nunca no repositório.
- Em Authentication → Sign In / Providers, deixe "Allow new users to sign up" **desligado**: os logins são criados pelo Apps Script a partir do login do HUB.
