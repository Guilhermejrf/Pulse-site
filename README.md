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

- `/p/:publicToken` — carteirinha pública da pulseira; o ID visual `PULSE-001` não é usado como localizador previsível.
- `/login` — acesso à área do doador.
- `/app` — visão geral da jornada.
- `/app/carteirinha`, `/app/doacoes`, `/app/conquistas`, `/app/campanhas` — páginas privadas do doador.

## Integração

As chamadas HTTP estão centralizadas em `src/services/`. A aplicação não acessa o banco: todos os campos apresentados dependem da API.

O token retornado por `POST /api/auth/login` é armazenado no navegador e enviado como `Authorization: Bearer TOKEN`. Respostas 401 removem a sessão e levam o usuário de volta ao login.

Os formatos de resposta são tipados em `src/types.ts`. Se o contrato real variar, ajuste os adaptadores em `src/services/` — sem espalhar `fetch` pelos componentes.

### Aplicativo Android PULSE NFC

O backend deste repositório é a fonte oficial para o aplicativo administrativo. O Android usa as rotas `/api/admin/nfc/*`, recebe a URL pública pronta e grava somente essa URL na tag. O vínculo começa como `pending_write` e só vira `active` após o Android gravar e reler a pulseira e chamar `/write`.

Para testar com o backend local e o emulador Android:

```powershell
./gradlew.bat :app:assembleDebug "-PPULSE_API_URL=http://10.0.2.2:3000/" -PPULSE_DEMO_MODE=false
```

Em celular físico, substitua `10.0.2.2` pelo IPv4 do computador e mantenha os dois dispositivos na mesma rede. HTTP local deve ser usado apenas no build Android `debug`.

## Preparação para hospedagem

O frontend e a API podem ser hospedados separadamente:

- frontend: defina `VITE_API_URL=https://api.seudominio.com` durante o build;
- backend: configure `DATABASE_URL`, `JWT_SECRET`, `PUBLIC_WEB_URL=https://site.seudominio.com`, `FRONTEND_ORIGIN=https://site.seudominio.com` e `TRUST_PROXY=true`;
- banco: PostgreSQL privado, com backup e sem porta pública;
- frontend estático: configure fallback de todas as rotas, inclusive `/p/*`, para `index.html`;
- backend: execute `npm run prisma:deploy` antes de iniciar a nova versão;
- Android: compile com `PULSE_API_URL=https://api.seudominio.com/` e `PULSE_DEMO_MODE=false`.

Os arquivos `docker-compose.prod.yml`, `Caddyfile` e `.env.production.example`
formam a configuração de produção. O Compose não publica PostgreSQL nem Express
diretamente; somente o Caddy recebe tráfego nas portas 80/443. Ele também cria
backups locais diários com retenção configurável. Mantenha ainda uma cópia fora
da VM, pois um volume local não protege contra a perda da máquina.

Para criar o primeiro administrador, preencha temporariamente as variáveis
`ADMIN_BOOTSTRAP_*`, execute o perfil `bootstrap` uma única vez e depois remova
essas quatro variáveis. O comando recusa senhas fracas, não imprime a senha e
não altera credenciais de um administrador já existente. Nunca execute o seed
de demonstração em produção.

No Render, `npm run start:migrate` também chama esse bootstrap antes de iniciar
a API. Sem `ADMIN_BOOTSTRAP_ENABLED=true`, ele é um no-op seguro. No primeiro
deploy, habilite-o temporariamente; confirme a criação nos logs e remova as
credenciais do ambiente imediatamente depois.

Use HTTPS tanto no site quanto na API. Consulte [backend/README.md](backend/README.md) para o contrato completo, migrations, Docker e checklist de produção.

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
