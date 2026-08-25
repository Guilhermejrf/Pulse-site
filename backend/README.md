# PULSE API

API oficial do site PULSE e do aplicativo administrativo PULSE NFC. Usa Node.js, Express, TypeScript, Prisma e PostgreSQL. O Android nunca acessa o banco diretamente: todo vínculo e toda URL pública são decididos por esta API.

## Execução local

Requisitos: Node.js 20+ e PostgreSQL 15+.

```powershell
Copy-Item .env.example .env
npm ci
npm run prisma:generate
npm run prisma:deploy
npm run prisma:seed
npm run dev
```

API: `http://localhost:3000` · Swagger: `http://localhost:3000/api-docs` · saúde: `GET /health`.

Também é possível iniciar API e PostgreSQL na raiz do repositório:

```powershell
docker compose up --build
```

## Variáveis de ambiente

| Variável | Finalidade |
| --- | --- |
| `DATABASE_URL` | Conexão PostgreSQL usada somente pelo backend |
| `JWT_SECRET` | Chave aleatória com pelo menos 32 caracteres |
| `JWT_EXPIRES_IN` | Duração do token, por exemplo `8h` |
| `PUBLIC_WEB_URL` | Origem pública do site, usada para gerar a URL gravada na pulseira |
| `FRONTEND_ORIGIN` | Origens CORS separadas por vírgula |
| `TRUST_PROXY` | `true` quando a hospedagem usa proxy reverso confiável |
| `PORT` | Porta HTTP fornecida pela hospedagem |

Nunca coloque `.env`, senha do banco ou JWT no Git.

### Primeiro administrador em produção

Em um banco novo, configure temporariamente `ADMIN_BOOTSTRAP_NAME`,
`ADMIN_BOOTSTRAP_EMAIL` e `ADMIN_BOOTSTRAP_PASSWORD` (mínimo de 16 caracteres).
O servidor cria o primeiro `ADMIN` somente quando ainda não existe nenhum.
Para criar também um registro não sensível para demonstração do fluxo NFC, use
`BOOTSTRAP_DEMO_DONOR=true`; ele cria **Doador de Teste** com identificador
`DEMO-001` e senha aleatória não divulgada. Após confirmar a criação, remova as
variáveis de bootstrap da hospedagem. Nunca use o seed de desenvolvimento em
produção.

## Contrato do PULSE NFC

Todas as rotas administrativas exigem `Authorization: Bearer TOKEN`.

| Método | Endpoint | Papel |
| --- | --- | --- |
| POST | `/api/auth/login` | público |
| GET | `/api/auth/me` | operador autenticado |
| GET | `/api/admin/nfc/tags/{uid}` | `ADMIN` ou `HEMOPE_OPERATOR` |
| POST | `/api/admin/nfc/tags` | `ADMIN` ou `HEMOPE_OPERATOR` |
| POST | `/api/admin/nfc/tags/{tagId}/write` | `ADMIN` ou `HEMOPE_OPERATOR` |
| GET | `/api/admin/nfc/configurations` | `ADMIN` ou `HEMOPE_OPERATOR` |
| GET | `/api/admin/donors?q=` | `ADMIN` ou `HEMOPE_OPERATOR` |
| POST | `/api/admin/nfc/tags/{tagId}/reconfigure` | `ADMIN` |
| POST | `/api/admin/nfc/tags/{tagId}/unlink` | `ADMIN` |

O fluxo de estado é:

```text
vínculo → pending_write → Android grava e relê → /write → active
reconfiguração → pending_reconfiguration → Android grava e relê → /write → active
```

Uma pulseira pendente, bloqueada ou desvinculada não expõe carteirinha pública. O endpoint `/write` apenas confirma a verificação administrativa feita pelo Android; ele não é prova criptográfica da autenticidade da tag.

O UID físico, o identificador visual e a URL são diferentes:

```text
UID físico:       04A1B2C3D4
ID visual:        PULSE-001
URL na pulseira:  https://site.example/p/token-publico-aleatorio
```

A tag NFC armazena somente a URL. Nome, e-mail, senha, JWT, CPF, telefone, tipo sanguíneo e histórico nunca são gravados nela.

## Página pública

O navegador abre `PUBLIC_WEB_URL/p/{publicToken}`. O frontend extrai o token e consulta `GET /api/public/pulse/{publicToken}`. O ID `PULSE-001` continua visível na carteirinha, mas não é usado como segredo nem como localizador público previsível.

Somente tags `ACTIVE` retornam dados. Tags pendentes, bloqueadas e desvinculadas retornam uma resposta neutra, sem revelar vínculo anterior.

## Banco e auditoria

- UID normalizado e único.
- ID `PULSE-xxx` gerado por sequence PostgreSQL, sem usar contagem.
- Uma única pulseira ativa ou pendente por doador.
- Transações serializáveis com retry para concorrência.
- Histórico imutável em `nfc_configuration_logs`.
- Reconfiguração registrada em `nfc_reconfiguration_requests`.
- Token público aleatório independente do ID visual.
- `version`, `writtenAt` e `unlinkedAt` para rastrear estado.

As migrations são aplicadas com:

```powershell
npm run prisma:deploy
```

Os arquivos `down.sql` documentam a reversão estrutural. Em produção, faça backup e teste a reversão em clone do banco antes de executá-la.

## Dados de desenvolvimento

Após `npm run prisma:seed`:

- Doador: `guilherme@pulse.local` / `Pulse123!`
- Admin NFC: `admin@pulse.local` / `Pulse123!`
- Operador: `operador@pulse.local` / `Pulse123!`
- UID: `04A1B2C3D4`
- Página: `http://localhost:4173/p/pulse-demo-public-token-001`

São credenciais fictícias. Nunca as use em produção.

## Testes

```powershell
npm run build
npm run test:unit
npm run test:e2e
npm audit
```

`test:e2e` requer um banco vazio com todas as migrations aplicadas e usa `DATABASE_URL`. O teste cobre login, autorização, busca de doador, vínculo, confirmação de escrita, página pública, reconfiguração, histórico, concorrência, bloqueio e desvinculação.

## Hospedagem

1. Provisione PostgreSQL com backup automático.
2. Configure as variáveis acima com HTTPS real.
3. Execute `npm ci`, `npm run prisma:generate` e `npm run build`.
4. Aplique `npm run prisma:deploy` durante o release.
5. Inicie com `npm start` ou use o `Dockerfile`.
6. Configure o health check como `/health`.
7. Não exponha a porta do PostgreSQL à internet.

Depois da publicação, compile o Android com:

```powershell
./gradlew.bat :app:assembleRelease "-PPULSE_API_URL=https://api.seudominio.com/" -PPULSE_DEMO_MODE=false
```

O APK/AAB de produção ainda precisa de assinatura própria e teste físico com uma tag NFC gravável.
