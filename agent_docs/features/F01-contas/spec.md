# Spec F01 — Contas e acesso

## Dados (migração `001_contas.sql`)
- `users(id, name, email único em minúsculas, password_hash, role ∈ organizer|participant)`.
- `sessions(token_hash, user_id, expires_at)`.

## Decisões
- Senha com `scrypt` do `node:crypto`, sal aleatório por usuário, comparação com `timingSafeEqual`. Sem dependência de hashing.
- Sessão no banco: token aleatório de 32 bytes no cookie `sid` (HttpOnly, SameSite=Lax, 7 dias); o banco guarda só o SHA-256. Sem segredo de assinatura para configurar. Sair apaga a linha.
- CSRF: `hono/csrf` (confere a origem dos POSTs de formulário) além do SameSite. A API de parceiros fica fora dele (autentica por chave, sem cookie).
- Cadastro sempre cria `participant`; o papel nunca vem do formulário. Senha mínima de 8 caracteres.
- Guardas: `requireRole('organizer'|'participant')` — visitante vai para `/entrar` (303), papel errado recebe 403.
- Seed idempotente por e-mail (`on conflict do nothing`), roda na subida do app.

## Rotas
`GET|POST /cadastro`, `GET|POST /entrar`, `POST /sair`. Campos: `nome`, `email`, `senha`.

## Provê
`sessionMiddleware`, `requireRole`, `CurrentUser`, `seedUsers`, rotas de conta.
