# PULSE — Plataforma NFC para Doadores

Monorepositório local com frontend React/TypeScript e API Express/Prisma/PostgreSQL. A interface cobre a experiência do doador; a API também oferece os contratos para o aplicativo Android NFC e para a operação Hemope.

## Pré-requisitos

- Node.js 20 ou superior e npm.
- PostgreSQL em execução.
- Um banco vazio chamado `pulse`.

## Instalação em outro computador

Clone o projeto e instale as dependências dos dois módulos:

```powershell
git clone https://github.com/Guilhermejrf/Pulse-site.git
cd Pulse-site
npm install
cd backend
npm install
```

Configure os arquivos locais de ambiente. Eles não são enviados ao Git:

```powershell
Copy-Item .env.example .env
Copy-Item backend/.env.example backend/.env
```

Em `backend/.env`, ajuste `DATABASE_URL` com usuário e senha do PostgreSQL local e substitua `JWT_SECRET` por uma chave local com pelo menos 32 caracteres.

Prepare o banco a partir das migrations e do seed de desenvolvimento:

```powershell
cd backend
npm run prisma:generate
npm run prisma:deploy
npm run prisma:seed
```

Inicie o backend no primeiro terminal:

```powershell
cd backend
npm run dev
```

Inicie o frontend no segundo terminal, a partir da raiz:

```powershell
npm run dev
```

- Frontend: `http://localhost:4173`
- API: `http://localhost:3000`
- Swagger: `http://localhost:3000/api-docs`
- Saúde da API: `http://localhost:3000/health`

Consulte [backend/README.md](backend/README.md) para detalhes da API, papéis e credenciais fictícias do seed.

## Rotas

- `/p/:identifier` — carteirinha pública da pulseira.
- `/login` — acesso à área do doador.
- `/app` — visão geral da jornada.
- `/app/carteirinha`, `/app/doacoes`, `/app/conquistas`, `/app/campanhas` — páginas privadas do doador.

## Integração

As chamadas HTTP estão centralizadas em `src/services/`. A aplicação não acessa o banco: todos os campos apresentados dependem da API.

O token retornado por `POST /api/auth/login` é armazenado no navegador e enviado como `Authorization: Bearer TOKEN`. Respostas 401 removem a sessão e levam o usuário de volta ao login.

Os formatos de resposta são tipados em `src/types.ts`. Se o contrato real variar, ajuste os adaptadores em `src/services/` — sem espalhar `fetch` pelos componentes.

## Verificação

Na raiz:

```powershell
npm run lint
npm run build
```

No backend:

```powershell
npm test
npm run build
```
