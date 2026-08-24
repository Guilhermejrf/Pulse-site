# PULSE API

API REST em Node.js, Express, TypeScript, Prisma e PostgreSQL. A API é a única camada que acessa o banco e aplica autenticação, autorização e privacidade.

## Configuração local

1. Crie o banco `pulse` no PostgreSQL local.
2. Copie `.env.example` para `.env` e informe a senha local do PostgreSQL e um `JWT_SECRET` aleatório com 32+ caracteres.
3. Instale: `npm install`.
4. Gere o cliente: `npm run prisma:generate`.
5. Aplique migrations: `npm run prisma:deploy`.
6. Carregue apenas os dados de desenvolvimento: `npm run prisma:seed`.
7. Inicie: `npm run dev`.

API: `http://localhost:3000` · documentação: `http://localhost:3000/api-docs` · saúde: `GET /health`.

## Dados de desenvolvimento

Após o seed:

- Doador: `guilherme@pulse.local` / `Pulse123!`
- Admin: `admin@pulse.local` / `Pulse123!`
- Operador Hemope: `operador@pulse.local` / `Pulse123!`
- Tag: `04:A1:B2:C3:D4` · URL: `http://localhost:4173/p/PULSE-001`

Essas credenciais e registros são apenas dados fictícios de ambiente local. Nunca utilize-os em produção.

## Rotas principais

| Área | Endpoints |
| --- | --- |
| Pública | `GET /api/public/pulse/:identifier` |
| Autenticação | `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout` |
| Doador | `GET /api/me`, `/donations`, `/achievements`, `/pulse-cards`, `/campaigns` |
| NFC | `GET/POST /api/admin/nfc/tags`, reconfigurar, desvincular e logs |
| Doações | `POST/GET /api/admin/donations` |

## Papéis

- `DONOR`: apenas dados próprios.
- `HEMOPE_OPERATOR`: identifica tags e registra doações.
- `ADMIN`: configura, reconfigura e desvincula tags, além de todas as operações do operador.

O backend valida o papel no banco a cada requisição autenticada; o cliente não decide permissões. `POST /api/admin/donations` exige o cabeçalho `Idempotency-Key` para impedir duplicidades acidentais.

## Testes e build

```powershell
npm run build
npm test
```
