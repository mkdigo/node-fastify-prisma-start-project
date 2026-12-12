# Correções de segurança: próximos passos

Lista gerada pela auditoria de segurança de 11/12/2026.

Como trabalhamos: um item por vez. Para cada item, apresentar o plano, aplicar as alterações, revisar e fazer um commit separado. Não fazer refactors fora do escopo do item.

Marque com `[x]` quando o item estiver concluído e anote o commit.

---

## 🔴 Crítico

- [x] **1. Refresh token revogado continua válido** (commit `513b1d1`)
  O cookie guardava `{id, content}`, os dois controlados pelo cliente. Agora o cookie guarda só o JWT, o `id` vem do JWT verificado e o token é consumido de forma atômica, com detecção de reuso.

## 🟠 Alto

- [x] **2. Access token e refresh token são intercambiáveis** (commit `d6d8558`)
  Os dois tokens agora têm tipos separados e ficam vinculados à sessão. O logout revoga a sessão atual.

- [x] **3. Sem rate limiting, e o limite de 5 tentativas pode ser burlado** (commit `b5fbbb5`)
  Adicionado o `@fastify/rate-limit` (limite global mais limites por rota) e o incremento atômico de `attempts` antes da comparação.

- [x] **4. Banco exposto com credenciais padrão** (commit `536694e`)
  - `docker-compose.yml` (dev): Postgres e pgAdmin escutando só em `127.0.0.1`. Credenciais via variável de ambiente, com `admin` como padrão no dev (`${POSTGRES_PASSWORD:-admin}`).
  - `docker-compose-production.example.yml`:
    - remover `ports` do `db`, para que o banco só seja acessado pela rede interna do Docker;
    - tornar a senha obrigatória, sem valor padrão (`${POSTGRES_PASSWORD:?...}`);
    - corrigir o caminho do Dockerfile (`./.docker.prod/node/Dockerfile` não existe; o certo é `./.docker/node/Dockerfile`);
    - app escutando só em `127.0.0.1:3002`, atrás de proxy reverso (cenário do `APP_TRUST_PROXY`).
  - `.env.example`: adicionar `POSTGRES_USER`, `POSTGRES_PASSWORD` e `POSTGRES_DB`. Documentar que em produção o `DATABASE_URL` usa o host `db` e que a senha deve ser alfanumérica, como a de `openssl rand -hex 32` (ver item 18).
  - Validar com `docker compose config`.

- [x] **5. Dependências vulneráveis** (commit `c4dae40`)
  `npm audit --omit=dev` encontrou 20 vulnerabilidades (1 crítica, 12 altas): fastify, zod, nodemailer, prisma, @fastify/swagger-ui e cross-spawn (indireta).
  Correção: `npm audit fix`, rodar `npm test` e colocar `npm audit` no CI.

## 🟡 Médio

- [x] **6. Mensagens de erro internas vão para o cliente** (commit `dfee377`)
  - `HttpServer.ts`: o erro 500 devolve `error.message`, que pode conter detalhes do Prisma ou do `JSON.parse`.
  - `VerificationCodeMail.ts` repassa o erro do SMTP.
  - `JWTTokenManager.ts` devolve "invalid signature" ou "jwt expired".
  Correção: no 500, responder sempre `{ message: 'Internal server error.' }` e manter os detalhes só no log.

- [x] **7. Dá para descobrir quais usuários existem** (commit `bf8daae`)
  - `UserCreateSecurityCodeUseCase.ts` responde 404 "Email not found" em `/codes/*`.
  - No login, quando o usuário não existe, o `bcrypt.compare` falha imediatamente. A diferença de tempo revela quais usernames existem.
  Correção: sempre responder `200 { success: true }` nos endpoints de código e só enviar o e-mail se o usuário existir. No login, comparar com um hash fictício quando o usuário não existir.

- [x] **8. Promises sem `await` podem derrubar o servidor** (commit `227273b`)
  `UserCreatePasswordResetTokenUseCase.ts`: `codeRepository.deleteAll` e `tokenRepository.create` rodam sem `await`. Se o banco falhar, a rejeição não tratada encerra o processo. Também há uma corrida: o token volta ao cliente antes de ser gravado no banco.
  Correção: colocar `await` nas duas chamadas.

- [x] **9. Cookie não validado no logout e no refresh** (resolvido junto com os itens 1 e 2)
  O cookie agora guarda só o JWT, e o logout revoga a sessão do usuário autenticado (`banSession`), sem usar um id vindo do cliente.

## 🔵 Baixo / boas práticas

- [x] **10. JWT** (`JWTTokenManager.ts`, `EnvFileValidator.ts`) (commit `e8d3c26`)
  Passar `algorithms: ['HS256']` no `verify`, definir `issuer`/`audience` e exigir `JWT_SECRET` com 32 ou mais caracteres (hoje aceita 8).

- [x] **11. Códigos de verificação** (`Code.ts`, `RandomCode.ts`)
  A comparação usa `RegExp` e não tem tempo constante: usar `crypto.timingSafeEqual` após `toUpperCase()`. Gerar os caracteres com `randomInt(0, 36)`, porque o método atual tem viés de módulo (256 % 36). Guardar o código como hash (SHA-256) no banco.

- [x] **12. Tamanho e normalização das entradas** (`UserSchemas.ts`, `AuthenticationSchemas.ts`)
  Nenhuma string tem `.max()`. Limitar a senha a 72 bytes, porque o bcrypt ignora o que passa disso. Normalizar o e-mail com `trim().toLowerCase()`.

- [x] **13. Logs** (`Logger.ts`, `HttpServer.ts`)
  Todo erro, inclusive 400 e 401, vira uma linha em disco, sem rotação, e um atacante pode lotar o disco. Logar 4xx com nível menor ou amostrado e rotacionar os arquivos. Lembrar que IP é dado pessoal (LGPD).

- [x] **14. Headers de segurança e Swagger** (`HttpServer.ts`)
  Registrar o `@fastify/helmet`. Ativar o Swagger só quando `NODE_ENV === 'development'`.

- [x] **15. Rotas de logout** (`PrivateRoutes.ts`, `RefreshTokenCookie.ts`)
  `logout` e `logout-all-devices` usam GET: trocar para POST. Restringir o cookie do refresh com `path: '/tokens'`.

- [x] **16. Dockerfile** (`.docker/node/Dockerfile`)
  A imagem roda como root: adicionar `USER node`. Usar `npm ci --omit=dev` em vez de `npm install`.

- [x] **17. SMTP** (`Nodemailer.ts`)
  Adicionar `requireTLS: true`.

- [x] **18. Validação do `DATABASE_URL`** (`EnvFileValidator.ts`)
  A regex `\w+:\w+` não aceita senhas com caracteres especiais. Validar com `z.url()`. Resolvido montando a URL a partir das variáveis `POSTGRES_*`.

- [x] **19. Limpeza da tabela `tokens`** (`TokenRepositoryPrisma.ts`)
  A tabela nunca é limpa. Guardar `expires_at` e apagar periodicamente os tokens expirados.

- [x] **20. Falha no envio de e-mail é silenciosa** (`Nodemailer.ts`)
  O `send` captura o erro do SMTP e só faz `console.error`. A API responde sucesso mesmo quando o e-mail não sai: o usuário não recebe o código e o erro não chega ao log do projeto. Correção: deixar o erro seguir para o `HttpErrorHandler` (log completo e 500 genérico ao cliente). Junto: o `HttpErrorHandler` usava `request.raw.destroyed`, que fica true assim que o corpo é lido, e respondia 499 a erros reais em POST/PUT/PATCH; agora usa `request.raw.socket.destroyed`.
