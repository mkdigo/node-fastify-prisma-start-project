# Plano de refatoração: boas práticas, SOLID e Clean Architecture

Revisão do código feita em 11/12/2026, depois da auditoria de segurança (ver `SECURITY_TODO.md`).

Regra principal: **nenhuma refatoração pode enfraquecer a segurança.** Se um item entrar em conflito com algum dos invariantes abaixo, o invariante vence e o item é revisto.

Como trabalhamos (igual ao `SECURITY_TODO.md`):
- Um item por vez.
- Para cada item: apresentar o plano, aplicar as alterações, verificar (`npm run check` e `npm test`) e fazer um commit separado.
- Não fazer refactors fora do escopo do item.
- Marque com `[x]` antes do commit, no mesmo commit.

A ordem importa: a **Fase 0** cria a rede de testes que protege os comportamentos de segurança; só depois mexemos na arquitetura.

---

## 🔒 Invariantes de segurança (não podem mudar)

Todo item deve manter estes comportamentos. Os testes da Fase 0 devem cobrir cada um.

1. **Sem enumeração de contas** em login, envio de código e validação de código: mesma resposta e mesma mensagem (`Invalid credentials`), exista o usuário ou não. O login compara com um hash falso (`dummyHash`) quando o usuário não existe, para o tempo de resposta ser igual.
2. **E-mails de código nas rotas públicas** são enviados em segundo plano (`sendInBackground`): o tempo de resposta não pode depender de o e-mail existir.
3. **Códigos de segurança**: guardados só como HMAC, comparados em tempo constante, com incremento atômico de tentativas (`incrementAttempts` com `lt`), apagados ao chegar em `MAX_ATTEMPTS`, expiram em 10 minutos e são de uso único.
4. **Tokens**: tipo conferido em cada uso (`access`, `refresh`, `password-reset`); o refresh token é de uso único (`consume` atômico) e reutilizá-lo revoga todas as sessões (`banAll`); a troca de senha revoga todas as sessões; o logout revoga a sessão inteira.
5. **JWT**: algoritmo fixo (`HS256`), `issuer` e `audience` conferidos, mensagem genérica para o cliente.
6. **Erros**: 5xx e erros inesperados respondem com mensagem genérica e vão para o log com a stack; o log escapa valores vindos do cliente.
7. **Autorização**: o usuário só altera e apaga a própria conta (`UserPolicy`), e a checagem acontece antes do caso de uso.
8. **HTTP**: rate limits (global e por rota) registrados antes das rotas; helmet/CSP; cookie do refresh token `httpOnly`, `secure`, `sameSite=strict` e restrito a `/tokens/refresh`; Swagger só em `development`.
9. **Senhas**: bcrypt, limite de 72 bytes, regras de força do `Password`.
10. **Configuração**: o servidor não sobe com `.env` inválido; `APP_TRUST_PROXY` não aceita `true` nem número de proxies.

---

## Fase 0: rede de segurança (testes)

- [x] **0.1. Testes que passam sem verificar nada** (`UserCreateUseCase.spec.ts`, `UserUpdateUseCase.spec.ts`, `Password.spec.ts`)
  Alguns testes usam `try/catch` sem `expect.assertions`, e outros têm `if (!user) return;`. Se o erro não for lançado, ou o usuário não for encontrado, o teste passa sem verificar nada. Exemplo: o segundo teste do `UserUpdateUseCase.spec.ts` depende de o primeiro ter renomeado o usuário para `newUsername`; se não encontrar, sai com `return` e passa.
  - Correção: trocar por `await expect(...).rejects.toMatchObject(...)` e por `expect(user).not.toBeNull()`.
  - Verificação: quebrar a regra de propósito (ex.: tirar a checagem de username duplicado) e ver o teste falhar.

- [x] **0.2. Testes de ponta a ponta dos invariantes** (`src/infra/http/SecurityInvariants.spec.ts`)
  Testes pelas rotas (`server.inject`) com os repositórios fake, cobrindo os invariantes 1, 2, 3, 4, 7 e o cookie do 8:
  - rotas de código, login e validação de código respondem igual para conta existente e inexistente;
  - as rotas públicas de código respondem sem esperar o envio do e-mail;
  - o código vale uma vez e só para o seu tipo;
  - o refresh token reutilizado revoga todas as sessões; o logout revoga a sessão; o logout geral revoga todas;
  - a troca de senha revoga todas as sessões e o próprio token de reset;
  - token `access` não redefine senha e token `password-reset` não acessa rotas privadas;
  - um usuário não altera nem apaga a conta de outro.
  - Verificado com mutações: quebrar cada um desses comportamentos faz algum teste falhar.
  - Feito no item 2.2: os fakes entram pelo `Container` da aplicação (`FakeRepositories` e `TestServices`).

---

## Fase 1: correções pequenas com impacto em segurança ou robustez

- [x] **1.1. `db:reset` sem proteção contra produção** (`src/scripts/db_reset.ts`)
  O script faz `DROP SCHEMA public CASCADE` sem conferir o ambiente. Além disso, o `try/catch` envolve uma função `async` sem `await`: um erro vira rejeição não tratada e a mensagem de erro nunca aparece.
  - Correção: recusar quando `NODE_ENV !== 'development'` e tratar o erro com `await` (ou `.catch`), saindo com código diferente de 0.
  - Verificação: rodar com `NODE_ENV=production` e ver a recusa.

- [x] **1.2. Senha em texto e hash misturados no mesmo tipo** (`User.ts`, `UserRepositoryPrisma.ts`, `UserRepositoryFake.ts`)
  `User.create` recebe um `Password` (VO da senha em texto), mas os repositórios passam o **hash** dentro de `new Password(hash)`. Só funciona porque o hash do bcrypt passa por acaso nas regras de força. É fácil, num próximo caso de uso, gravar a senha em texto sem perceber.
  - Correção: `User.create` e `TUserCreateInput` recebem `passwordHash: string`; o `Password` só existe antes do hash. Opcional: um tipo próprio (`PasswordHash`) para o compilador barrar a troca.
  - Segurança: reforça o invariante 9.

- [x] **1.3. Limite de 72 bytes só no schema HTTP** (`Password.ts`, `Fields.ts`)
  O limite do bcrypt está só no Zod. Outro ponto de entrada (script, fila, CLI) poderia criar uma senha maior, que valeria só pelos primeiros 72 bytes.
  - Correção: levar a regra também para o `Password` (mantendo o Zod, que dá o erro mais cedo). Corrigir a mensagem "longer than 8 characters" (a regra aceita 8).

- [x] **1.4. Corrida na checagem de e-mail/username únicos** (`UserCreateUseCase.ts`, `UserUpdateUseCase.ts`, `UserRepositoryPrisma.ts`)
  A checagem é "busca e depois grava". Com duas requisições simultâneas, o índice único do banco barra a segunda, mas o erro do Prisma (P2002) vira 500.
  - Correção: o repositório converte o P2002 em um erro de conflito (409), com a mesma mensagem da checagem prévia.
  - Segurança: a resposta não pode incluir detalhes do Prisma (nome do índice, SQL).

- [x] **1.5. Header `Authorization` com regex sem âncora** (`AuthMiddleware.ts`)
  `/Bearer\s\S*/` aceita `xxBearer abc` e `Bearer ` (token vazio). Hoje o `verify` barra, mas o parse está frouxo.
  - Correção: `/^Bearer (\S+)$/` e usar o grupo capturado. Tirar o `reply` não usado dos handlers.

- [x] **1.6. Inicialização do Fastify** (`HttpServer.ts`)
  - `this.server.ready()` é chamado no fim de `pluginsRegister()`, sem `await` e **antes** de registrar as rotas e o error handler;
  - `cors` e `cookie` são registrados sem `await`, ao contrário dos outros plugins;
  - o callback do `listen` imprime "Server running" mesmo quando houve erro.
  - Correção: remover o `ready()` solto, padronizar os `await` e logar só em caso de sucesso.
  - Segurança: manter o rate limit global registrado antes das rotas (invariante 8). Os testes do `HttpServer.spec.ts` e do `RateLimits.spec.ts` devem continuar passando.

- [x] **1.7. Um `PrismaClient` por repositório** (`Prisma.ts` e repositórios Prisma)
  Cada repositório **herda** de `Prisma` e cria o próprio `PrismaClient`: são 3 pools de conexão (4 com o `db_reset`). Herança usada para reaproveitar uma dependência.
  - Correção: um único `PrismaClient` criado no composition root e **injetado** no construtor dos repositórios (composição).
  - Junto: encerramento gracioso (`SIGTERM`/`SIGINT` → `server.close()` → `prisma.$disconnect()` e parada do `ExpiredDataCleaner`).

- [x] **1.8. Repositórios fake no build de produção** (`src/infra/database/repositories/fake`)
  Os fakes são compilados para `dist` e o `UserRepositoryFake` tem usuários com senhas conhecidas (`admin`). Não estão ligados a nada, mas não deveriam existir no artefato de produção.
  - Correção: movidos para `tests/fakes/` (alias `#tests/*`). Ficam fora do `rootDir` do `tsconfig.build.json`, então importar um fake em código de produção quebra o build.

- [x] **1.9. Payload do JWT sem validação** (`JWTTokenManager.ts`) — *defesa em profundidade, opcional*
  `verify` faz `as TDecoded` sem conferir o formato. Só o servidor assina, mas validar `id`, `userId`, `sessionId` e `type` (Zod ou checagem manual) impede que um payload inesperado chegue aos casos de uso.
  - Feito: um campo ausente virava filtro `undefined`, que o Prisma ignora (`user.findFirst({ where: { id: undefined } })` devolve um usuário). Também passa a exigir `exp`: o `jwt.verify` aceita token sem `exp`, que nunca expira.

---

## Fase 2: arquitetura (SOLID / Clean Architecture)

- [x] **2.1. Erros do domínio acoplados ao HTTP** (`src/Exception.ts` e todos os usos)
  Entidades, value objects e casos de uso lançam `Exception` com **status HTTP** (`400`, `401`, `409`). A regra de negócio conhece o protocolo de entrega (violação da regra de dependência). Além disso, `Exception` não estende `Error` (sem stack, `instanceof Error` falha).
  - Correção: erros por significado, sem status: `ValidationError`, `InvalidCredentialsError`, `NotFoundError`, `ConflictError`, `ForbiddenError`, `TooManyRequestsError` (base `AppError extends Error`). O `HttpErrorHandler` faz o mapa erro → status.
  - Segurança: o mapa deve ter **lista fechada**; qualquer erro desconhecido continua virando 500 com mensagem genérica (invariante 6). As mensagens atuais (`Invalid credentials` etc.) não mudam.
  - Feito: `src/domain/errors/AppError.ts`. O `HttpErrorHandler` mapeia só a classe exata (uma subclasse não mapeada vira 500). O `Exception` foi removido.

- [x] **2.2. Sem composition root: factories estáticas como service locator** (`infra/factories`, controllers, `AuthMiddleware`, `VerificationCodeMail`)
  Controllers montam casos de uso e escolhem implementações (`RepositoryFactory.getX()`, `ServiceFactory.getX()`), e às vezes ignoram as factories (`new BcryptHasher()` no login, `new JWTTokenManager()` no reset de senha). Classes de infra usam factories como valor padrão do construtor. Isso fere o DIP, dificulta testes e deixa a montagem espalhada. `Factory.make(key, Repository: any)` também perde a tipagem.
  - Correção: um composition root (`src/main/Container.ts`) que cria tudo uma vez (Prisma, repositórios, serviços, casos de uso) e passa para os controllers, middlewares e jobs pelo construtor. Remover `infra/factories`.
  - Segurança: conferir que o `AuthMiddleware` e os casos de uso usam a **mesma** instância do repositório de tokens, e que o `dummyHash` continua sendo gerado pelo mesmo hasher.
  - Trocar a `TestFactory` do `SecurityInvariants.spec.ts` por um container montado com os fakes. Esse teste tem que passar sem alteração nas asserções.
  - Feito: `src/main/` com `PrismaRepositories`, `Services` e um módulo por funcionalidade (`modules/AuthModule`, `modules/UserModule`), cada um com os seus casos de uso e o seu controller. O `Container` junta tudo; uma funcionalidade nova entra como um módulo novo. Dependência entre módulos é explícita no construtor (o `UserModule` recebe o `SessionTokenIssuer` e o `UserCreateSecurityCodeUseCase` do `AuthModule`). O `main.ts` liga o encerramento do Prisma e do job ao `onClose` do servidor, sem o `bootstrap.ts` separado.

- [ ] **2.3. `env` global importado dentro da infra** (`JWTTokenManager`, `Nodemailer`, `HmacCodeHasher`, `Prisma`, `HttpServer`)
  As classes leem `env` direto; o `HttpServer.spec.ts` precisa **alterar** o `env` global para testar. O `env.ts` também repete cada variável à mão.
  - Correção: cada classe recebe sua configuração no construtor (ex.: `new JWTTokenManager({ secret, issuer, audience, expiresIn })`), montada no composition root. O `env.ts` passa a validar `process.env` direto, e o resultado é congelado (`Object.freeze`).
  - Segurança: a validação do `.env` continua bloqueando a subida (invariante 10). Segredos não podem ganhar valor padrão.

- [ ] **2.4. Fluxo de verificação de código duplicado** (`UserEmailVerifyUseCase`, `UserCreatePasswordResetTokenUseCase`)
  As ~25 linhas de busca do código, incremento de tentativas, comparação e limpeza são idênticas nos dois.
  - Correção: um serviço de aplicação `SecurityCodeVerifier.verify(email, code, type)` que devolve o usuário ou lança `InvalidCredentialsError`.
  - Segurança: é o trecho mais sensível do projeto (invariante 3). Manter a ordem exata: incremento atômico **antes** da comparação, comparação em tempo constante, `deleteAll` no limite e no sucesso, mesma mensagem em todos os caminhos. Os testes atuais dos dois casos de uso devem passar sem alteração.

- [ ] **2.5. Regras de negócio nos controllers** (`UserController.create`, `emailVerifySendCode`, `AuthController.createPasswordResetCode`, `me`, `logout`, `logoutAllDevices`)
  Os controllers orquestram "criar usuário + gerar código + enviar e-mail" e chamam repositórios direto (`me`, `logout`). O controller deveria só traduzir HTTP ↔ caso de uso (SRP).
  - Correção:
    - `UserRegisterUseCase` (criar + código + e-mail) e `SendSecurityCodeUseCase` (gerar + enviar), usando uma porta `IVerificationCodeSender` implementada pelo `VerificationCodeMail`;
    - `UserLogoutUseCase`, `UserLogoutAllDevicesUseCase`, e o `me` usando o `UserFindByIdUseCase` (hoje sem uso).
  - Segurança: o envio nas rotas públicas continua **sem esperar** o SMTP, e a resposta continua igual com ou sem usuário (invariantes 1 e 2).

- [ ] **2.6. Caso de uso devolvendo a entidade com o hash** (`UserCreateSecurityCodeUseCase`)
  Devolve `{ code, user }` com o `User` inteiro (hash da senha incluído) para o controller, que só usa o e-mail.
  - Correção: devolver só o necessário (`{ code, email }`), ou nada, depois do item 2.5.

- [ ] **2.7. Logger concreto usado em todo lugar** (`src/Logger.ts`)
  `HttpErrorHandler`, `ExpiredDataCleaner` e `VerificationCodeMail` criam `new Logger()` como padrão e tipam com `Pick<Logger, ...>`.
  - Correção: porta `ILogger` na aplicação; `FileLogger` na infra; injetado pelo composition root.
  - Segurança: manter o escape de valores do cliente e a stack só nos erros (invariante 6).

- [ ] **2.8. Tipo `TRequest` próprio no lugar do Fastify** (`HttpServer.ts`, controllers, middleware)
  `TRequest` duplica parte do `FastifyRequest` e obriga `request.auth!` nos controllers.
  - Correção: *module augmentation* (`declare module 'fastify' { interface FastifyRequest { auth?: TAuth } }`) e um helper `requireAuth(request)` que lança 401 se faltar.

- [ ] **2.9. Repositórios com mapeamento repetido e gravação por spread** (`UserRepositoryPrisma`, `CodeRepositoryPrisma`, `TokenRepositoryPrisma`)
  - O mapeamento linha → `User` aparece 6 vezes: extrair `UserMapper.toDomain/toPersistence`;
  - `findFirst` em campos únicos → `findUnique`;
  - `create` grava com `...user` / `...code`: um campo novo na entidade iria para o banco sem ninguém decidir. Mapear os campos explicitamente.
  - O mesmo para `UserController.create`, que repassa `...request.body` ao caso de uso (o Zod remove campos extras hoje, mas o mapeamento explícito não depende disso).

- [ ] **2.10. Entidades anêmicas** (`User`, `Code`, `Token`)
  Todos os campos são públicos e mutáveis; o `UserUpdateUseCase` altera a entidade campo a campo e a passa ao repositório como se fosse o DTO.
  - Correção: `User.updateProfile(input)`, `User.verifyEmail()`, `Code.isExpired(now)` separado da comparação, campos `readonly` onde fizer sentido.
  - Segurança: `Code.compare` continua em tempo constante.

- [ ] **2.11. Política de tokens espalhada** (`SessionTokenIssuer`, `RefreshTokenCookie`, `UserCreatePasswordResetTokenUseCase`, `Code`)
  A validade do refresh token (`'7days'`) e do cookie (`60*60*24*7`) estão em lugares diferentes; o mesmo para os 10 minutos do token de reset e do código.
  - Correção: constantes num lugar só (ex.: `TokenPolicy`), usadas pelos dois lados.
  - Segurança: as validades atuais não mudam.

- [ ] **2.12. `Validator.parseError` decide pelo nome da subclasse** (`infra/http/validators/zod/Validator.ts`)
  `this.constructor.name === 'EnvFileValidator'` fere o OCP/LSP (a base conhece a filha, e o nome some com minificação).
  - Correção: a mensagem vira parâmetro (ou método sobrescrito).

---

## Fase 3: estrutura de pastas

Problemas encontrados:
- `Exception.ts` e `Logger.ts` soltos na raiz de `src/`, usados por todas as camadas.
- `domain/` guarda interfaces que não são regra de negócio: `ITokenManager`, `IMail`, `IPasswordHasher`, `ICodeHasher`, `IRandomCode` (portas técnicas da aplicação) e `IEnvFileValidator`/`IPrimitiveValidator` (configuração). O domínio também importa tipos de bibliotecas (`ms` em `ITokenManager` e `IEnvFileValidator`; `Stream`/`Buffer` do Node em `IMail`).
- `infra/http/validators/zod/EnvFileValidator.ts`: a validação do `.env` não tem relação com HTTP.
- `infra/services/` mistura criptografia (`BcryptHasher`, `HmacCodeHasher`, `RandomCode`), e-mail (`Nodemailer`) e job agendado (`ExpiredDataCleaner`); o `VerificationCodeMail` fica em outra pasta (`infra/emails`).
- `infra/database/repositories/fake/` (dublês de teste) dentro do código de produção.
- `HttpServer.ts` acumula servidor, tipos de request, job de limpeza e montagem (não há composition root).
- Nomes inconsistentes: `Router/` com maiúscula; `domain/validator` no singular; DTOs de autenticação em `dtos/user/`; pastas nomeadas pela biblioteca (`schemas/zod`, `validators/zod`) com um único nível.
- DTOs duplicados: `UserAuthenticationOutputDTO` e `UserEmailVerifyOutputDTO` são iguais.

Estrutura proposta:

```
src/
  main.ts                     # só chama o bootstrap
  main/
    Container.ts              # composition root (substitui infra/factories)
    modules/                  # um módulo por funcionalidade (casos de uso + controller)
    bootstrap.ts              # sobe servidor e jobs, encerramento gracioso
  domain/
    entities/                 # User, Code, Token
    value-objects/            # Email, Password, Cellphone, Zipcode
    errors/                   # AppError e erros de negócio (sem status HTTP)
    repositories/             # IUserRepository, ICodeRepository, ITokenRepository
  app/
    ports/                    # ITokenManager, IPasswordHasher, ICodeHasher, IRandomCode,
                              # IVerificationCodeSender, ILogger
    services/                 # SessionTokenIssuer, SecurityCodeVerifier
    dtos/
      auth/                   # SessionTokensDTO, credenciais, reset
      user/
    use-cases/
      auth/
      user/
  infra/
    config/                   # env.ts, EnvValidator, DatabaseUrl
    auth/                     # JWTTokenManager
    crypto/                   # BcryptHasher, HmacCodeHasher, RandomCode
    database/
      prisma/                 # schema, migrations, generated, client
      repositories/           # *RepositoryPrisma + mappers
    mail/                     # Nodemailer, VerificationCodeMail, templates/
    logging/                  # FileLogger
    jobs/                     # ExpiredDataCleaner
    http/
      HttpServer.ts
      routes/
      controllers/
      middlewares/
      policies/
      presenters/             # atual resources/
      schemas/
      cookies/
      errors/
      rate-limit/
  scripts/
tests/
  fakes/                      # repositórios fake (fora do build)
```

- [ ] **3.1. Mover `Exception`/`Logger` da raiz** — junto com os itens 2.1 e 2.7. O `Exception` já saiu no 2.1; falta o `Logger`.
- [ ] **3.2. Portas técnicas de `domain/` para `app/ports/`** e tirar os tipos de bibliotecas do domínio (`ms` → `string` ou tipo próprio; `IMail.html` → `string`).
- [ ] **3.3. `infra/config/`**: `env.ts`, validador do `.env` e `DatabaseUrl` (atenção: o `prisma.config.ts` importa o `DatabaseUrl`, que não pode importar nada do projeto).
- [ ] **3.4. Separar `infra/services/`** em `crypto/`, `mail/` (com `emails/`) e `jobs/`.
- [x] **3.5. Fakes para `tests/fakes/`** — junto com o item 1.8.
- [ ] **3.6. Padronizar nomes**: `Router/` → `routes/`, `resources/` → `presenters/`, remover os níveis `zod/`, DTOs de auth em `dtos/auth/` e um `SessionTokensDTO` no lugar dos dois iguais.

Atenção: mover arquivos muda os imports em massa. Fazer cada item num commit só de movimentação (sem mudar lógica), para o diff ficar fácil de revisar. Conferir os aliases (`#app`, `#domain`, `#infra`) no `package.json`, no `tsconfig.json` e no `jest.config.js`, e rodar `npm run build` para conferir o `dist` (incluindo os templates `.html`).

---

## Fase 4: limpeza

- [ ] **4.1. Código sem uso**: `UserListUseCase` (e `IUserRepository.list`, cujo fake usa `new RegExp(search)` com texto do usuário), `PrimitiveValidator`/`IPrimitiveValidator`/`getPrimitiveValidator`, `ErrorSchema`, `UserResource.collection`, `UserPolicy.create` e `UserPolicy.changePassword`, `IRandomCode.number`, `Nodemailer.verify`. O `UserFindByIdUseCase` passa a ser usado no item 2.5.
  - Segurança: se o `list` voltar a ser usado, a busca precisa de paginação, limite e rota autenticada.
- [ ] **4.2. Nomes**: `createJwtSecret` dentro do `create_app_secret.ts`; `Code.expires_in` guarda uma data de expiração (renomear para `expires_at` exige migration; o projeto é uma base, então dá para juntar de novo na migration inicial).
- [ ] **4.3. Scripts de segredo duplicados** (`create_app_secret.ts`, `create_jwt_secret.ts`): uma função comum para gravar uma chave no `.env`.
- [ ] **4.4. Textos do Swagger desatualizados**: "código de 6 dígitos" (é alfanumérico), "válido por 1 hora" (depende do `JWT_EXPIRES_IN`), "Autentication"; respostas de erro (4xx) não documentadas.
- [ ] **4.5. Regex do `Zipcode`** (`/^\d{5}-\d{3}?/`): sem `$` e com um `?` que não faz o que parece. Hoje funciona por causa do limite de 9 caracteres; deixar `^\d{5}-\d{3}$`.
- [ ] **4.6. Template do e-mail lido do disco a cada envio** (`VerificationCodeMail`): carregar uma vez.
  - Segurança: hoje só entram no HTML o código (gerado pelo servidor) e o assunto (fixo). Se um dia entrar dado do usuário (ex.: nome), ele precisa ser escapado.

---

## Observações de segurança fora do escopo do refactor

Encontradas durante a revisão. Não entram nos itens acima porque mudam comportamento; ficam para decisão.

- **Cadastro revela e-mails e usernames existentes**: `POST /users` responde `This email has already been taken.` (409). É uma enumeração de contas, limitada pelo rate limit de 10 cadastros por hora por IP. Alternativa: responder sempre igual e avisar por e-mail o dono da conta existente. É uma troca de usabilidade por privacidade.
- **Falha no SMTP no cadastro**: `UserController.create` espera o envio do e-mail; se o SMTP falhar, o usuário fica criado e o cliente recebe 500. Não é falha de segurança (o código pode ser reenviado), mas a resposta é enganosa. Resolver junto com o item 2.5.
- **Rate limits em memória**: já documentado no `RateLimits.ts`; com mais de uma instância é preciso um store compartilhado (Redis).
