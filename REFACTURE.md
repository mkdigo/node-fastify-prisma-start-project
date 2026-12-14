# Plano de refatoração: boas práticas, SOLID, Clean Architecture e DDD

Revisão do código feita em 11/12/2026, depois da auditoria de segurança (ver `SECURITY_TODO.md`). Replanejado em 14/12/2026 para seguir o DDD: o projeto é uma base para projetos grandes.

Regra principal: **nenhuma refatoração pode enfraquecer a segurança.** Se um item entrar em conflito com algum dos invariantes abaixo, o invariante vence e o item é revisto.

Como trabalhamos (igual ao `SECURITY_TODO.md`):
- Um item por vez.
- Para cada item: apresentar o plano, aplicar as alterações, verificar (`npm run check` e `npm test`) e fazer um commit separado.
- Não fazer refactors fora do escopo do item.
- Marque com `[x]` antes do commit, no mesmo commit.
- Todo item respeita os princípios de DDD abaixo. Se um item precisar quebrar um princípio, isso é discutido antes.

A ordem importa: a **Fase 0** cria a rede de testes que protege os comportamentos de segurança; só depois mexemos na arquitetura. Na arquitetura, primeiro os módulos e a estrutura (Fase 3), depois o modelo de domínio (Fase 4): assim cada item seguinte já edita os arquivos no lugar definitivo.

---

## 🔒 Invariantes de segurança (não podem mudar)

Todo item deve manter estes comportamentos. Os testes da Fase 0 devem cobrir cada um.

1. **Sem enumeração de usuários** em login, envio de código e validação de código: mesma resposta e mesma mensagem (`Invalid credentials`), exista o usuário ou não. O login compara com um hash falso (`dummyHash`) quando o usuário não existe, para o tempo de resposta ser igual.
2. **E-mails de código nas rotas públicas** são enviados em segundo plano (`sendInBackground`): o tempo de resposta não pode depender de o e-mail existir.
3. **Códigos de segurança**: guardados só como HMAC, comparados em tempo constante, com incremento atômico de tentativas (`incrementAttempts` com `lt`), apagados ao chegar em `MAX_ATTEMPTS`, expiram em 10 minutos e são de uso único.
4. **Tokens**: tipo conferido em cada uso (`access`, `refresh`, `password-reset`); o refresh token é de uso único (`consume` atômico) e reutilizá-lo revoga todas as sessões (`banAll`); a troca de senha revoga todas as sessões; o logout revoga a sessão inteira.
5. **JWT**: algoritmo fixo (`HS256`), `issuer` e `audience` conferidos, mensagem genérica para o cliente.
6. **Erros**: 5xx e erros inesperados respondem com mensagem genérica e vão para o log com a stack; o log escapa valores vindos do cliente.
7. **Autorização**: o usuário só altera e apaga o próprio cadastro (`UserPolicy`), e a checagem acontece antes do caso de uso.
8. **HTTP**: rate limits (global e por rota) registrados antes das rotas; helmet/CSP; cookie do refresh token `httpOnly`, `secure`, `sameSite=strict` e restrito a `/tokens/refresh`; Swagger só em `development`.
9. **Senhas**: bcrypt, limite de 72 bytes, regras de força do `Password`.
10. **Configuração**: o servidor não sobe com `.env` inválido; `APP_TRUST_PROXY` não aceita `true` nem número de proxies.

---
## 🧭 Princípios de arquitetura (DDD)

O projeto tem que respeitar o DDD. Estes princípios valem para todo item e para todo código novo.

1. **Módulos por conceito de negócio**, não por tipo de peça. Cada módulo tem as próprias camadas (`domain`, `application`, `infra`). Uma funcionalidade nova entra como um módulo novo; nenhum arquivo central cresce com ela.
2. **Regra de dependência**: `domain` não importa nada de `application`, `infra` nem de bibliotecas externas; `application` não importa `infra`. Só o composition root (`src/main/` e o arquivo de montagem de cada módulo) conhece as implementações.
3. **Fronteira entre módulos**: um módulo só usa outro pela **API pública** dele (`index.ts`, com casos de uso e tipos de saída). Nunca pelo repositório, pela entidade ou pela infra de outro módulo. Entre módulos, entidades são referenciadas pelo id.
4. **Agregados** guardam as próprias regras (entidades com comportamento, não só dados). Os casos de uso orquestram: buscam o agregado, chamam o método dele e salvam. Um repositório por agregado.
5. **Value objects** para conceitos com regra de formato ou de igualdade (`Email`, `Password`, códigos), imutáveis e validados na criação.
6. **Linguagem ubíqua**: os nomes no código seguem o glossário abaixo. Um conceito novo entra no glossário antes de entrar no código.
7. **Shared kernel mínimo** (`src/shared/`): só o que todos os módulos precisam (erros base, `Email`, porta de log, configuração, servidor HTTP, cliente do banco). Regra de negócio de um módulo não vai para o shared.
8. **Testes de arquitetura** garantem as regras 2 e 3: um teste que lê os imports e falha se uma camada ou um módulo atravessar a fronteira.

### Linguagem ubíqua (glossário)

| Termo | Significado | No código hoje |
|---|---|---|
| Usuário (user) | A pessoa cadastrada: dados de perfil, e-mail, senha (hash) e se o e-mail foi verificado. Não usar "conta"/"account": em sistemas com contabilidade, conta tem outro significado. | `User` |
| Credenciais | Username e senha usados no login. | `UserAuthenticationInputDTO` |
| Sessão | Um login. Tem um id (`sessionId`) e os tokens emitidos para ela; revogar a sessão revoga os tokens. | `session_id` nos `Token` |
| Token de acesso / de renovação / de redefinição | `access`, `refresh`, `password-reset`. Cada um vale só para o próprio uso. | `Token` + `TTokenType` |
| Código de segurança | Código curto enviado por e-mail para verificar o e-mail ou redefinir a senha. Uso único, expira e tem limite de tentativas. | `SecurityCode` |
| Verificação de e-mail | Confirmar que o usuário recebe e-mails no endereço cadastrado. | `email_verified_at` |
| Redefinição de senha | Trocar a senha sem a senha atual: código → token de redefinição → nova senha. | `password_reset` / `password-reset` |

### Mapa de módulos

`users` e `auth` formam o contexto **Identidade**. São muito ligados (o login lê o usuário; a troca de senha revoga as sessões), por isso conversam só pelas APIs públicas:

| Módulo | Agregados | Responsabilidade | Usa de outro módulo |
|---|---|---|---|
| `users` | Usuário (`User`) | cadastro, perfil (`/me`), exclusão, verificação de e-mail (marcar como verificado), troca de senha (`/users/password-reset`) | `auth`: abrir sessão, revogar todas as sessões, enviar e conferir código de segurança |
| `auth` | Sessão/Token, Código de segurança | login, renovação, logout, códigos de segurança, token de redefinição de senha, limpeza de expirados | `users`: conferir credenciais, buscar usuário por e-mail |

Um contexto novo (ex.: pedidos) entra como outro módulo em `src/modules/` e referencia o usuário só pelo id.

Atenção (segurança): conferir as credenciais passa a ser uma operação da API pública do `users`. A defesa de tempo do login (comparar com o `dummyHash` quando o usuário não existe, invariante 1) vai junto e continua coberta pelos testes.

---

## Fase 0: rede de segurança (testes)

- [x] **0.1. Testes que passam sem verificar nada** (`UserCreateUseCase.spec.ts`, `UserUpdateUseCase.spec.ts`, `Password.spec.ts`)
  Alguns testes usam `try/catch` sem `expect.assertions`, e outros têm `if (!user) return;`. Se o erro não for lançado, ou o usuário não for encontrado, o teste passa sem verificar nada. Exemplo: o segundo teste do `UserUpdateUseCase.spec.ts` depende de o primeiro ter renomeado o usuário para `newUsername`; se não encontrar, sai com `return` e passa.
  - Correção: trocar por `await expect(...).rejects.toMatchObject(...)` e por `expect(user).not.toBeNull()`.
  - Verificação: quebrar a regra de propósito (ex.: tirar a checagem de username duplicado) e ver o teste falhar.

- [x] **0.2. Testes de ponta a ponta dos invariantes** (`src/infra/http/SecurityInvariants.spec.ts`)
  Testes pelas rotas (`server.inject`) com os repositórios fake, cobrindo os invariantes 1, 2, 3, 4, 7 e o cookie do 8:
  - rotas de código, login e validação de código respondem igual para usuário existente e inexistente;
  - as rotas públicas de código respondem sem esperar o envio do e-mail;
  - o código vale uma vez e só para o seu tipo;
  - o refresh token reutilizado revoga todas as sessões; o logout revoga a sessão; o logout geral revoga todas;
  - a troca de senha revoga todas as sessões e o próprio token de reset;
  - token `access` não redefine senha e token `password-reset` não acessa rotas privadas;
  - um usuário não altera nem apaga o cadastro de outro.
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
  - Correção posterior: o `rootDir: "."` no `tsconfig.json` fez o `tsc-alias` (que lia o `tsconfig.json`) deixar aliases sem resolver no `dist` local, e o `npm start` falhava com `ERR_MODULE_NOT_FOUND`. O build dentro do Docker não foi afetado. O `build` passou a rodar `tsc-alias --project tsconfig.build.json`.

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

Os demais itens da Fase 2 foram redistribuídos no replanejamento DDD (Fases 3 a 5). O número antigo aparece entre parênteses.

---

## Fase 3: módulos e estrutura (DDD estratégico)

Problemas encontrados:
- As pastas são por camada (`domain/`, `app/`, `infra/`), com `auth` e `user` misturados em cada uma; os módulos só existem na montagem (`src/main/modules`). Já há inconsistência: o `UserChangePasswordUseCase` fica em `use-cases/user/`, mas é usado pelo fluxo de redefinição de senha (`AuthModule`).
- Os casos de uso de autenticação usam o `IUserRepository` direto (login, códigos, redefinição), e os de usuário usam peças de autenticação direto (`ITokenRepository` na troca de senha, `SessionTokenIssuer` na verificação de e-mail). Não há fronteira entre os módulos.
- `Logger.ts` solto na raiz de `src/`, usado por todas as camadas.
- `domain/` guarda portas técnicas (`ITokenManager`, `IMail`, `IPasswordHasher`, `ICodeHasher`, `IRandomCode`) e de configuração (`IEnvFileValidator`, `IPrimitiveValidator`), e importa tipos de bibliotecas (`ms` em `ITokenManager` e `IEnvFileValidator`; `Stream`/`Buffer` do Node em `IMail`).
- `infra/http/validators/zod/EnvFileValidator.ts`: a validação do `.env` não tem relação com HTTP.
- `infra/services/` mistura criptografia, e-mail e job agendado; o `VerificationCodeMail` fica em outra pasta (`infra/emails`).
- Nomes inconsistentes: `Router/` com maiúscula; `domain/validator` no singular; DTOs de autenticação em `dtos/user/`; pastas nomeadas pela biblioteca (`schemas/zod`, `validators/zod`); `resources/` (são presenters).
- DTOs duplicados: `UserAuthenticationOutputDTO` e `UserEmailVerifyOutputDTO` são iguais.

Estrutura proposta:

```
src/
  main.ts                       # cria o Container e sobe o servidor
  main/
    Container.ts                # composition root: cria os módulos e liga as APIs públicas
    Repositories.ts, Services.ts  # (até a mudança para dentro dos módulos)
  shared/                       # shared kernel (mínimo)
    domain/
      errors/                   # AppError e subclasses
      value-objects/            # Email
    application/
      ports/                    # ILogger
    infra/
      config/                   # env, validador do .env, DatabaseUrl
      database/                 # PrismaClient, schema, migrations, generated
      http/                     # HttpServer, HttpErrorHandler, rate limit, tipos do Fastify
      logging/                  # FileLogger
      mail/                     # Nodemailer (IMail)
  modules/
    users/
      index.ts                  # API pública do módulo
      UsersModule.ts            # montagem do módulo (hoje main/modules/UserModule.ts)
      domain/                   # User (agregado), Password, Cellphone, Zipcode, IUserRepository
      application/
        ports/                  # IPasswordHasher
        dtos/
        use-cases/
      infra/
        persistence/            # UserRepositoryPrisma, UserMapper
        crypto/                 # BcryptHasher
        http/                   # controller, rotas, schemas, presenters, policies
    auth/
      index.ts
      AuthModule.ts             # hoje main/modules/AuthModule.ts
      domain/                   # SecurityCode, Session/Token, repositórios, TokenPolicy
      application/
        ports/                  # ITokenManager, ICodeHasher, IRandomCode, IVerificationCodeSender
        services/               # SessionTokenIssuer, SecurityCodeVerifier
        dtos/
        use-cases/
      infra/
        persistence/            # CodeRepositoryPrisma, TokenRepositoryPrisma, mappers
        crypto/                 # HmacCodeHasher, RandomCode
        jwt/                    # JWTTokenManager
        mail/                   # VerificationCodeMail, templates/
        jobs/                   # ExpiredDataCleaner
        http/                   # controller, rotas, middleware, cookie, schemas
  scripts/
tests/
  fakes/                        # dublês (fora do build)
  helpers/
  architecture/                 # testes das regras de dependência
```

Atenção: mover arquivos muda os imports em massa. Os itens de movimentação (3.2, 3.3, 3.4) são commits **só de movimentação**, sem mudar lógica, para o diff ficar fácil de revisar. Conferir os aliases no `package.json`, no `tsconfig.json` e no `jest.config.js` (provavelmente `#shared/*` e `#modules/*` no lugar de `#app`, `#domain` e `#infra`), e rodar `npm run build` para conferir o `dist` (incluindo os templates `.html`).

- [x] **3.1. Princípios de DDD, linguagem ubíqua e mapa de módulos** (este documento)
- [x] **3.2. Shared kernel** (`src/shared/`): mover `AppError`, `Email`, `Logger`, a configuração (`env.ts`, validador do `.env`, `DatabaseUrl`; antes 3.3), o cliente Prisma, o `Nodemailer` e o servidor HTTP (`HttpServer`, `HttpErrorHandler`, rate limit).
  - Atenção: o `prisma.config.ts` importa o `DatabaseUrl`, que não pode importar nada do projeto.
  - Feito: alias `#shared/*`. A pasta do Prisma (schema, migrations, client gerado) foi para `src/shared/infra/database/prisma/`, com os caminhos atualizados no `prisma.config.ts`, no `Dockerfile`, no `.gitignore` e no `.dockerignore`. O `IMail` foi para `shared/application/ports/`. Ficaram para depois: `Router/` (3.8) e o `PrimitiveValidator`/`IPrimitiveValidator`, sem uso (6.1).
  - Pendente: o `HttpServer` ainda depende de código dos módulos (`Router`, `TRouterDeps`) até o 3.8 (resolvido no 3.8). O campo `auth` do `TRequest` também é um conceito do `auth` dentro do shared; fica para o 5.5.
- [x] **3.3. Módulo `users`**: mover o usuário (`User`, `Password`, `Cellphone`, `Zipcode`, `IUserRepository`), os casos de uso de usuário, o `IPasswordHasher`/`BcryptHasher`, o `UserRepositoryPrisma` e a parte HTTP (controller, schemas, presenters, policy). A montagem sai de `main/modules/UserModule.ts` para `modules/users/UsersModule.ts`. Junto: os nomes de pasta da Fase 3 antiga (`resources/` → `presenters/`, sem os níveis `zod/`).
  - Feito: alias `#modules/*`. Pastas em `src/modules/users/`: `domain/{entities,repositories,value-objects}`, `application/{ports,dtos,use-cases}`, `infra/{persistence,crypto,http/{controllers,schemas,presenters,policies}}`. O `UserModule` virou `UsersModule`. Só imports mudaram (e o nome da classe).
  - O `Fields` (campos dos schemas) foi junto porque depende do `Password`; o `AuthenticationSchemas` o importa. A troca de senha e a verificação de e-mail ficaram no `users`, como diz o mapa de módulos.
  - Pendente até o 3.4/3.7: `auth` ainda importa direto do `users` (`IUserRepository`, `IPasswordHasher`/`BcryptHasher`, `UserChangePasswordUseCase`, `UserSchemas`, `UserResource`, `Password`), e o `users` importa peças do `auth` (ainda em `src/app`, `src/domain` e `src/infra`): `UserCreateSecurityCodeUseCase`, `SessionTokenIssuer`, `Code`/`ICodeRepository`, `ITokenRepository`, `ICodeHasher`, `VerificationCodeMail` e `RefreshTokenCookie`; os specs usam `JWTTokenManager`, `HmacCodeHasher` e `RandomCode` reais. O `UsersModule` ainda recebe `IRepositories`/`IServices` de `src/main/`.
- [x] **3.4. Módulo `auth`**: mover `Code`, `Token`, os repositórios deles, as portas técnicas que hoje estão em `domain/` (antes 3.2, tirando os tipos de bibliotecas: `ms` → tipo próprio), JWT, HMAC, `RandomCode`, `VerificationCodeMail`, `ExpiredDataCleaner` (antes 3.4) e a parte HTTP (controller, middleware, cookie, schemas). DTOs de auth em `dtos/` do módulo, com um `SessionTokensDTO` no lugar dos dois iguais (antes 3.6).
  - Até o item 3.7, `auth` ainda importa coisas de `users` direto (ex.: `IUserRepository` no login). O teste de módulos só é ligado no 3.7.
  - Feito: pastas em `src/modules/auth/`: `domain/{entities,repositories}`, `application/{ports,services,dtos,use-cases}`, `infra/{persistence,crypto,jwt,mail,jobs,http/{controllers,cookies,middlewares,schemas}}`. O template do e-mail foi junto com o `VerificationCodeMail`. O `SessionTokensDTO` substitui o `UserAuthenticationOutputDTO` e o `UserEmailVerifyOutputDTO`. No `ITokenManager`, o `StringValue` do `ms` virou o tipo próprio `TDuration`, com unidade obrigatória (sem unidade, o `jsonwebtoken` lê a string em milissegundos).
  - Ficaram em `src/infra/http/`: `Router/` (3.8), `SecurityInvariants.spec.ts` (3.8) e o código sem uso `ErrorSchema`/`PrimitiveValidator`, além do `IPrimitiveValidator` em `src/domain/` (6.1).
- [x] **3.5. Fakes para `tests/fakes/`** — junto com o item 1.8.
- [x] **3.6. Testes de arquitetura** (`tests/architecture/`): um teste que lê os imports de `src/` e falha se `domain` importar `application`, `infra` ou biblioteca externa, ou se `application` importar `infra`.
  - Verificação: um import proibido de propósito faz o teste falhar.
  - Feito: `tests/architecture/LayerRules.spec.ts`, com o `SourceImports` (lê os imports de `src/`, resolve os aliases pelo `tsconfig.json` e acha a camada pela pasta). Specs ficam de fora (podem montar a infra). Exceção explícita: o domínio pode usar o `crypto` do Node (`randomUUID` e o `timingSafeEqual` do `Code`, invariante 3). Três imports proibidos de propósito (domínio → application, domínio → `zod`, application → infra por caminho relativo) fizeram o teste falhar.
- [x] **3.7. Fronteira entre `users` e `auth`**: cada módulo expõe a API pública no `index.ts`, e o outro passa a usar só ela (ver o mapa de módulos). Ligar no teste de arquitetura a regra "módulo só importa outro pelo `index.ts`".
  - `users` expõe: conferir credenciais, buscar usuário por e-mail, marcar e-mail como verificado.
  - `auth` expõe: abrir sessão, revogar todas as sessões, criar código de segurança.
  - Segurança: é o item mais delicado desta fase. A conferência de credenciais leva junto o `dummyHash` (invariante 1); a troca de senha continua revogando todas as sessões (invariante 4). O `SecurityInvariants.spec.ts` tem que passar sem alteração nas asserções.
  - Feito: `IUsersApi` (`UsersApi.ts`: `verifyCredentials`, `findByEmail`, que devolvem só `{ id, email, emailVerified }`) e `IAuthApi` (`AuthApi.ts`: `openSession`, `revokeAllSessions`, `sendSecurityCode`, `sendSecurityCodeInBackground`, `verifySecurityCode`), exportadas pelo `index.ts` de cada módulo. A `UsersApi` não depende de outro módulo: o `Container` a cria primeiro, o `AuthModule` a recebe e expõe a `IAuthApi`, que o `UsersModule` recebe. Assim não há ciclo na montagem.
  - A conferência de credenciais (`UserCredentialsVerifyUseCase`, com o `dummyHash`) foi para o `users`. As rotas `/me` e `/users/password-reset` passaram para o `UserController` (o mapa já dava a troca de senha ao `users`); a rota continua atrás do `AuthMiddleware.passwordReset`.
  - Adiantados de outros itens: `SecurityCodeVerifier` (do 4.1; a lógica repetida nos dois casos de uso), `SecurityCodeSender` com a porta `IVerificationCodeSender` (do 5.2) e a identidade no lugar da entidade com o hash (5.3). O `Fields` foi para `shared/infra/http/schemas` com os campos genéricos; `username` e `newPassword` ficaram no `UserFields` do `users`.
  - Verificação: `tests/architecture/ModuleRules.spec.ts` (import direto de outro módulo, por alias ou caminho relativo, faz o teste falhar). Mutações: sem `dummyHash`, troca de senha sem revogar, sem limite de tentativas, código não consumido no sucesso e envio em segundo plano trocado por espera; cada uma derrubou testes. O `SecurityInvariants.spec.ts` não mudou. Só a asserção `toBeInstanceOf(User)` do `UserCreateSecurityCodeUseCase.spec.ts` mudou, porque o retorno agora é a identidade (o teste confere que o hash não vaza).
- [x] **3.8. Rotas por módulo**: cada módulo registra as próprias rotas (hoje todas estão em `PublicRoutes`/`PrivateRoutes`), e o `Container` só junta os módulos. `Router/` → `routes/`.
  - Segurança: os rate limits continuam registrados antes das rotas, e cada rota privada continua atrás do `AuthMiddleware` certo (`access` ou `password-reset`) (invariantes 4 e 8). Conferir com o `HttpServer.spec.ts` e o `SecurityInvariants.spec.ts`.
  - Feito: interface `IHttpRoutes` no shared; `AuthRoutes` e `UserRoutes` em `infra/http/routes/` de cada módulo; o `HttpServer` recebe a lista e não conhece os módulos. O `Router/` foi removido. O `ExpiredDataCleaner` passou a ser montado pelo `AuthModule`; o `Container` só junta os módulos. O `SecurityInvariants.spec.ts` foi para `tests/integration/`, sem mudanças.
  - O `HttpServer` cria **um** `RateLimits` e o passa a todos os módulos. Um por módulo separaria os contadores: `/codes/email-verify` (users) e `/codes/password-reset` (auth) deixariam de dividir o limite por e-mail. Novo teste `tests/integration/RouteRateLimits.spec.ts` confere o limite de cada rota sensível no app montado; antes, tirar o `rateLimits.login` da rota não derrubava nenhum teste.
  - Regra nova no teste de arquitetura: o shared não importa módulos, o composition root nem as pastas antigas.

---

## Fase 4: modelo de domínio (DDD tático)

- [x] **4.1. Agregado Código de segurança** (`auth`; antes 2.4, 2.10 e 2.11)
  Hoje o `Code` é quase só dados, e as ~25 linhas de busca, incremento de tentativas, comparação e limpeza se repetem no `UserEmailVerifyUseCase` e no `UserCreatePasswordResetTokenUseCase`. A validade de 10 minutos também aparece em mais de um lugar.
  - Correção: o `SecurityCode` cria o código com a validade e o tipo, sabe se expirou, se atingiu o limite de tentativas e se o valor confere. Um serviço de aplicação `SecurityCodeVerifier.verify(email, code, type)` orquestra, e os dois casos de uso passam a usá-lo.
  - O `SecurityCodeVerifier.verify(userId, code, type)` já foi criado no 3.7; falta o comportamento no agregado.
  - Feito: `Code` virou `SecurityCode` (e `ISecurityCodeRepository`, `SecurityCodeRepositoryPrisma`, `SecurityCodeRepositoryFake`); a tabela não mudou. O agregado tem `create` (validade em `VALIDITY_MINUTES`), `isFor`, `isExpired`, `accepts` (tempo constante + validade) e `isLastAttempt`, com campos `readonly`. O `SecurityCodeVerifier` só orquestra; o incremento atômico continua no repositório, antes da comparação. Mutações (aceitar expirado, limite errado, nunca apagar no limite, tipo trocado, validade em horas) derrubaram testes.
  - Segurança: é o trecho mais sensível do projeto (invariante 3). O incremento de tentativas continua **atômico no banco e antes da comparação** (a entidade decide a regra, o repositório garante a atomicidade); comparação em tempo constante; `deleteAll` no limite e no sucesso; mesma mensagem em todos os caminhos. Os testes atuais dos dois casos de uso devem passar sem alteração.
- [x] **4.2. Agregado Sessão** (`auth`; antes 2.10 e 2.11)
  Os `Token` são linhas soltas; as regras (uso único do refresh, revogação da sessão, revogação geral, validades de 7 dias e 10 minutos, `maxAge` do cookie) ficam espalhadas no `SessionTokenIssuer`, no `RefreshTokenCookie` e nos casos de uso.
  - Correção: uma `TokenPolicy` com as validades, usada pelo emissor e pelo cookie; entidade com comportamento (`revoke`, tipo conferido) e nomes do glossário. Decisão pendente: chamar o agregado de `Session` (com os tokens dentro) ou manter `Token`. A tabela não precisa mudar.
  - Segurança: `consume` e `banAll` continuam operações atômicas do repositório (invariante 4). As validades atuais não mudam.
  - Decisão: manter a entidade `Token`. Cada linha da tabela é um token emitido, e `consume`, `banSession` e `banAll` são atômicos por linha no banco; um agregado `Session` com os tokens dentro obrigaria a carregar e salvar a sessão inteira, e o `consume` atômico ficaria mais difícil de garantir. A Sessão continua sendo o conceito do glossário (`session_id`).
  - Feito: `domain/policies/TokenPolicy.ts` (7 dias do refresh, 10 minutos da redefinição), usada pelo `SessionTokenIssuer`, pelo `UserCreatePasswordResetTokenUseCase` e pelo `RefreshTokenCookie` (`maxAge`). `Token` com campos `readonly`, `isRevoked()` e `belongsTo(userId, sessionId)`. O `AuthMiddleware` e o refresh conferem o dono do registro (a observação "JWT sem vínculo com o dono" abaixo). No refresh, um id desconhecido segue o caminho de antes (`consume` falha e revoga tudo). Testes novos simulam o `JWT_SECRET` vazado; o `Max-Age` do cookie passou a ser testado. Mutações (token revogado aceito, sem vínculo no middleware e no refresh, validades erradas) derrubaram testes.
- [x] **4.3. Agregado Usuário** (`users`; antes 2.10)
  Todos os campos do `User` são públicos e mutáveis; o `UserUpdateUseCase` altera a entidade campo a campo e a passa ao repositório como se fosse o DTO.
  - Correção: `User.updateProfile(input)`, `User.verifyEmail()`, `User.changePassword(hash)`, campos `readonly` onde fizer sentido. Opcional: um value object `PasswordHash` para o compilador barrar a troca com a senha em texto (complemento do item 1.2).
  - Feito: `User` imutável (todos os campos `readonly`), com `updateProfile` (devolve uma instância nova e só copia os campos de perfil: um campo extra no input, como `password`, é ignorado) e `isEmailVerified` (usado pela `UsersApi`). O `UserUpdateUseCase` não altera mais a entidade campo a campo.
  - Decisão (segurança): sem `save(user)` gravando o usuário inteiro. A senha e a verificação de e-mail continuam sendo gravadas pelo repositório campo a campo (`changePassword`, `emailVerify`): regravar o usuário inteiro abriria um *lost update*, em que uma edição de perfil concorrente desfaria uma troca de senha. Por isso não foram criados `verifyEmail()`/`changePassword()` na entidade (ficariam sem uso). O `PasswordHash` (opcional) não foi feito.
  - O fake deixou de criar objetos comuns com spread (perdiam os métodos). Mutações (mass assignment, todo e-mail verificado, username ignorado) derrubaram testes.
- [x] **4.4. Mappers e repositórios por agregado** (antes 2.9)
  - O mapeamento linha → `User` aparece 6 vezes: extrair `UserMapper.toDomain/toPersistence` (e os mappers de `SecurityCode` e da sessão);
  - `findFirst` em campos únicos → `findUnique`;
  - `create` grava com `...user` / `...code`: um campo novo na entidade iria para o banco sem ninguém decidir. Mapear os campos explicitamente.
  - O mesmo para `UserController.create`, que repassa `...request.body` ao caso de uso (o Zod remove campos extras hoje, mas o mapeamento explícito não depende disso).
  - Feito: `UserMapper`, `SecurityCodeMapper` e `TokenMapper` em `infra/persistence/` de cada módulo, campo a campo; o tipo de retorno é a linha do Prisma, então um campo esquecido não compila. `findUnique` em `users` (id, email, username), `codes.id` e `tokens.id`; o `findByUserId` dos códigos continua com `findFirst` (`user_id` não é único). `create` grava com os campos explícitos; o `UserController.create` monta o DTO campo a campo.
  - Verificação: script temporário contra o Postgres de desenvolvimento (criar, buscar pelos três campos, atualizar perfil, trocar senha, verificar e-mail, códigos com incremento atômico, tokens com consume e banAll, exclusão em cascata), e `findUnique` com `undefined` lançando erro em vez de devolver uma linha.
- [x] **4.5. Eventos de domínio** — *avaliar quando surgir a necessidade*
  Ex.: `UserRegistered` disparando o envio do código de verificação, para o `users` não chamar o `auth` direto. Só vale a pena com mais de um interessado no mesmo evento; até lá, a chamada pela API pública basta.
  - Segurança: se for adotado, o envio de código nas rotas públicas continua sem esperar o SMTP (invariante 2).
  - Avaliado (não adotado por enquanto): há um único interessado (o cadastro dispara o envio do código), atendido pela `IAuthApi.sendSecurityCode`. Um barramento de eventos acrescentaria indireção e esconderia a ordem que o invariante 2 exige. Rever quando um segundo módulo precisar reagir ao mesmo fato (ex.: `UserRegistered`).

---

## Fase 5: aplicação e infraestrutura

- [x] **5.1. `env` global importado dentro da infra** (antes 2.3; `JWTTokenManager`, `Nodemailer`, `HmacCodeHasher`, `Prisma`, `HttpServer`)
  As classes leem `env` direto; o `HttpServer.spec.ts` precisa **alterar** o `env` global para testar. O `env.ts` também repete cada variável à mão.
  - Correção: cada classe recebe sua configuração no construtor (ex.: `new JWTTokenManager({ secret, issuer, audience, expiresIn })`), montada no composition root. O `env.ts` passa a validar `process.env` direto, e o resultado é congelado (`Object.freeze`).
  - Segurança: a validação do `.env` continua bloqueando a subida (invariante 10). Segredos não podem ganhar valor padrão.
  - Feito: `JWTTokenManager`, `HmacCodeHasher`, `Nodemailer`, `Prisma.createClient` e `HttpServer` recebem a configuração no construtor (um `Pick` do tipo do `.env`); o `Services` e o `main.ts` montam com o `env`. O `env.ts` passa o `process.env` direto ao validador e congela o resultado. As conversões que ele fazia (porta padrão 3000, `LOGGER`/`MAIL_TLS` só com 'true', `JWT_EXPIRES_IN` padrão 1h) foram para o schema, com um teste para cada caso, conferidos contra o código antigo. Nenhum segredo ganhou valor padrão. O `HttpServer.spec.ts` passa a configuração em vez de alterar o `env` global.
  - Regra nova no teste de arquitetura: só o composition root e os scripts importam o `env`.
  - Verificação: com `APP_SECRET` curto e `JWT_SECRET` vazio, `node dist/main.js` sai com código 1 e lista os dois campos; com o `.env` válido, o servidor sobe e responde.
- [x] **5.2. Fluxo nos controllers** (antes 2.5; `UserController.create`, `emailVerifySendCode`, `AuthController.createPasswordResetCode`, `me`, `logout`, `logoutAllDevices`)
  Os controllers orquestram "criar usuário + gerar código + enviar e-mail" e chamam repositórios direto (`me`, `logout`). O controller deveria só traduzir HTTP ↔ caso de uso (SRP).
  - Correção:
    - `RegisterUserUseCase` (criar + código + e-mail) e `SendSecurityCodeUseCase` (gerar + enviar), usando a porta `IVerificationCodeSender` implementada pelo `VerificationCodeMail`;
    - `LogoutUseCase`, `LogoutAllDevicesUseCase`, e o `me` usando o `UserFindByIdUseCase` (hoje sem uso).
  - Segurança: o envio nas rotas públicas continua **sem esperar** o SMTP, e a resposta continua igual com ou sem usuário (invariantes 1 e 2).
  - Feito: o `SecurityCodeSender`, a porta `IVerificationCodeSender` e o `/me` com o `UserFindByIdUseCase` vieram no 3.7. Agora: `UserRegisterUseCase` (cria e envia o código), `UserLogoutUseCase` e `UserLogoutAllDevicesUseCase`. Nenhum controller usa repositório. Mutações (logout sem revogar, cadastro sem código) derrubaram testes.
  - Depois, por decisão do usuário: o cadastro envia o código em segundo plano (ver observações).
- [x] **5.3. Caso de uso devolvendo a entidade com o hash** (antes 2.6; `UserCreateSecurityCodeUseCase`)
  Devolve `{ code, user }` com o `User` inteiro (hash da senha incluído) para o controller, que só usa o e-mail.
  - Correção: devolver só o necessário (`{ code, email }`), ou nada, depois do item 5.2.
  - Feito no 3.7: devolve `{ code, user }` com a identidade (`UserIdentityDTO`: id, e-mail e se está verificado), sem perfil nem hash. O `UserCreateSecurityCodeUseCase.spec.ts` confere o formato.
- [x] **5.4. Logger concreto usado em todo lugar** (antes 2.7 e 3.1; `src/Logger.ts`)
  `HttpErrorHandler`, `ExpiredDataCleaner` e `VerificationCodeMail` criam `new Logger()` como padrão e tipam com `Pick<Logger, ...>`.
  - Correção: porta `ILogger` no shared kernel; `FileLogger` na infra; injetado pelo composition root.
  - Segurança: manter o escape de valores do cliente e a stack só nos erros (invariante 6).
  - Feito: porta `ILogger` (com o `TLogContext`) em `shared/application/ports`; o `Logger` virou `FileLogger implements ILogger`. `HttpErrorHandler`, `HttpServer`, `VerificationCodeMail` e `ExpiredDataCleaner` recebem o logger obrigatório pelo construtor (sem `new Logger()` como padrão). O `Services` cria o `FileLogger`; o `Container` o expõe para o `main.ts`. Nos testes, o `LoggerFake` silencioso substitui os `spyOn` no protótipo. O `FileLogger.spec.ts` (escape e stack) não mudou além do nome. No app real, um 401 gravou a linha de WARN no arquivo do dia.
- [x] **5.5. Tipo `TRequest` próprio no lugar do Fastify** (antes 2.8; `HttpServer.ts`, controllers, middleware)
  `TRequest` duplica parte do `FastifyRequest` e obriga `request.auth!` nos controllers.
  - Correção: *module augmentation* (`declare module 'fastify' { interface FastifyRequest { auth?: TAuth } }`) e um helper `requireAuth(request)` que lança 401 se faltar.
  - Feito: `shared/infra/http/RequestAuth.ts` com o tipo `TRequestAuth`, a *module augmentation* e `RequestAuth.require(request)` (401 se faltar). O `TRequest` virou um alias do `FastifyRequest` (body, params e query por rota). Os `request.auth!` saíram dos controllers; o `UserPolicy` já falhava do lado seguro (403 sem identidade) e ficou igual.
  - Decisão (pendência do 3.2): a identidade da requisição fica no shared, porque todos os módulos a usam (políticas, controllers e o log do `HttpErrorHandler`); quem a preenche continua sendo o `AuthMiddleware` do `auth`.
- [x] **5.6. `Validator.parseError` decide pelo nome da subclasse** (antes 2.12; validador do `.env`)
  `this.constructor.name === 'EnvFileValidator'` fere o OCP/LSP (a base conhece a filha, e o nome some com minificação).
  - Correção: a mensagem vira parâmetro (ou método sobrescrito).
  - Feito: `parseError(error, message = 'Invalid input')`; o `EnvFileValidator` passa a própria mensagem (o mesmo texto de antes). Teste novo confere a mensagem; sem o parâmetro, ele falha.

---

## Fase 6: limpeza

- [x] **6.1. Código sem uso** (antes 4.1): `UserListUseCase` (e `IUserRepository.list`, cujo fake usa `new RegExp(search)` com texto do usuário), `PrimitiveValidator`/`IPrimitiveValidator`, `ErrorSchema`, `UserResource.collection`, `UserPolicy.create` e `UserPolicy.changePassword`, `IRandomCode.number`, `Nodemailer.verify`. O `UserFindByIdUseCase` passa a ser usado no item 5.2.
  - Segurança: se o `list` voltar a ser usado, a busca precisa de paginação, limite e rota autenticada.
  - Feito: removidos `UserListUseCase` e `IUserRepository.list` (com a busca por `RegExp` do fake), `PrimitiveValidator`/`IPrimitiveValidator`, `ErrorSchema`, `UserResource.collection`, `UserPolicy.create` (sempre `true`, chamado no cadastro sem proteger nada) e `UserPolicy.changePassword`, `IRandomCode.number` e `Nodemailer.verify`. Com isso `src/app`, `src/domain` e `src/infra` deixaram de existir, e os aliases `#app`, `#domain` e `#infra` saíram do `package.json` e dos tsconfigs.
- [x] **6.2. Nomes** (antes 4.2): `createJwtSecret` dentro do `create_app_secret.ts`; `Code.expires_in` guarda uma data de expiração (renomear para `expires_at` exige migration; o projeto é uma base, então dá para juntar de novo na migration inicial).
  - Feito: `codes.expires_in` virou `expires_at` com uma migration nova (`RENAME COLUMN`, escrita à mão: o Prisma geraria DROP + ADD e perderia os dados). Depois, por decisão do usuário, a migration de renome foi juntada à inicial (que já cria `expires_at`), e o banco de desenvolvimento foi resetado (`npm run db:reset` + `migrate deploy`): há uma só migration, e o `migrate diff` contra o schema não mostra diferenças. Conferido no Postgres: `migrate deploy` aplicou, `migrate diff` sem diferenças, e criar/buscar/apagar expirados funcionou. O `createJwtSecret` do `create_app_secret.ts` sai no 6.3.
- [x] **6.3. Scripts de segredo duplicados** (antes 4.3; `create_app_secret.ts`, `create_jwt_secret.ts`): uma função comum para gravar uma chave no `.env`.
  - Feito: classe `src/scripts/EnvFile.ts` (`set`, `setIfEmpty`, `save`, `randomSecret`); os dois scripts a usam, e o nome errado `createJwtSecret` sumiu. A busca da chave passou a ser ancorada (`^CHAVE=`): com a regex antiga, `OLD_APP_SECRET=...` era alterado no lugar de `APP_SECRET`. Rodados numa pasta temporária (não no `.env` real), com o resultado conferido.
- [x] **6.4. Textos do Swagger desatualizados** (antes 4.4): "código de 6 dígitos" (é alfanumérico), "válido por 1 hora" (depende do `JWT_EXPIRES_IN`), "Autentication"; respostas de erro (4xx) não documentadas.
  - Feito: textos corrigidos (código alfanumérico de 6 caracteres, validade pelo `JWT_EXPIRES_IN`, `Authentication`, erros de digitação). Respostas 4xx documentadas com `ErrorResponses.of(...)` (`shared/infra/http/schemas`), com o mesmo corpo que o `HttpErrorHandler` envia. Como o serializer valida a resposta pelo schema, um schema de erro incompatível transformaria o erro em 500: uma mutação nesse sentido derrubou 17 testes. O `HttpServer.spec.ts` confere as respostas e a tag do `/login` no OpenAPI.
- [x] **6.5. Regex do `Zipcode`** (antes 4.5; `/^\d{5}-\d{3}?/`): sem `# Plano de refatoração: boas práticas, SOLID, Clean Architecture e DDD

Revisão do código feita em 11/12/2026, depois da auditoria de segurança (ver `SECURITY_TODO.md`). Replanejado em 14/12/2026 para seguir o DDD: o projeto é uma base para projetos grandes.

Regra principal: **nenhuma refatoração pode enfraquecer a segurança.** Se um item entrar em conflito com algum dos invariantes abaixo, o invariante vence e o item é revisto.

Como trabalhamos (igual ao `SECURITY_TODO.md`):
- Um item por vez.
- Para cada item: apresentar o plano, aplicar as alterações, verificar (`npm run check` e `npm test`) e fazer um commit separado.
- Não fazer refactors fora do escopo do item.
- Marque com `[x]` antes do commit, no mesmo commit.
- Todo item respeita os princípios de DDD abaixo. Se um item precisar quebrar um princípio, isso é discutido antes.

A ordem importa: a **Fase 0** cria a rede de testes que protege os comportamentos de segurança; só depois mexemos na arquitetura. Na arquitetura, primeiro os módulos e a estrutura (Fase 3), depois o modelo de domínio (Fase 4): assim cada item seguinte já edita os arquivos no lugar definitivo.

---

## 🔒 Invariantes de segurança (não podem mudar)

Todo item deve manter estes comportamentos. Os testes da Fase 0 devem cobrir cada um.

1. **Sem enumeração de usuários** em login, envio de código e validação de código: mesma resposta e mesma mensagem (`Invalid credentials`), exista o usuário ou não. O login compara com um hash falso (`dummyHash`) quando o usuário não existe, para o tempo de resposta ser igual.
2. **E-mails de código nas rotas públicas** são enviados em segundo plano (`sendInBackground`): o tempo de resposta não pode depender de o e-mail existir.
3. **Códigos de segurança**: guardados só como HMAC, comparados em tempo constante, com incremento atômico de tentativas (`incrementAttempts` com `lt`), apagados ao chegar em `MAX_ATTEMPTS`, expiram em 10 minutos e são de uso único.
4. **Tokens**: tipo conferido em cada uso (`access`, `refresh`, `password-reset`); o refresh token é de uso único (`consume` atômico) e reutilizá-lo revoga todas as sessões (`banAll`); a troca de senha revoga todas as sessões; o logout revoga a sessão inteira.
5. **JWT**: algoritmo fixo (`HS256`), `issuer` e `audience` conferidos, mensagem genérica para o cliente.
6. **Erros**: 5xx e erros inesperados respondem com mensagem genérica e vão para o log com a stack; o log escapa valores vindos do cliente.
7. **Autorização**: o usuário só altera e apaga o próprio cadastro (`UserPolicy`), e a checagem acontece antes do caso de uso.
8. **HTTP**: rate limits (global e por rota) registrados antes das rotas; helmet/CSP; cookie do refresh token `httpOnly`, `secure`, `sameSite=strict` e restrito a `/tokens/refresh`; Swagger só em `development`.
9. **Senhas**: bcrypt, limite de 72 bytes, regras de força do `Password`.
10. **Configuração**: o servidor não sobe com `.env` inválido; `APP_TRUST_PROXY` não aceita `true` nem número de proxies.

---
## 🧭 Princípios de arquitetura (DDD)

O projeto tem que respeitar o DDD. Estes princípios valem para todo item e para todo código novo.

1. **Módulos por conceito de negócio**, não por tipo de peça. Cada módulo tem as próprias camadas (`domain`, `application`, `infra`). Uma funcionalidade nova entra como um módulo novo; nenhum arquivo central cresce com ela.
2. **Regra de dependência**: `domain` não importa nada de `application`, `infra` nem de bibliotecas externas; `application` não importa `infra`. Só o composition root (`src/main/` e o arquivo de montagem de cada módulo) conhece as implementações.
3. **Fronteira entre módulos**: um módulo só usa outro pela **API pública** dele (`index.ts`, com casos de uso e tipos de saída). Nunca pelo repositório, pela entidade ou pela infra de outro módulo. Entre módulos, entidades são referenciadas pelo id.
4. **Agregados** guardam as próprias regras (entidades com comportamento, não só dados). Os casos de uso orquestram: buscam o agregado, chamam o método dele e salvam. Um repositório por agregado.
5. **Value objects** para conceitos com regra de formato ou de igualdade (`Email`, `Password`, códigos), imutáveis e validados na criação.
6. **Linguagem ubíqua**: os nomes no código seguem o glossário abaixo. Um conceito novo entra no glossário antes de entrar no código.
7. **Shared kernel mínimo** (`src/shared/`): só o que todos os módulos precisam (erros base, `Email`, porta de log, configuração, servidor HTTP, cliente do banco). Regra de negócio de um módulo não vai para o shared.
8. **Testes de arquitetura** garantem as regras 2 e 3: um teste que lê os imports e falha se uma camada ou um módulo atravessar a fronteira.

### Linguagem ubíqua (glossário)

| Termo | Significado | No código hoje |
|---|---|---|
| Usuário (user) | A pessoa cadastrada: dados de perfil, e-mail, senha (hash) e se o e-mail foi verificado. Não usar "conta"/"account": em sistemas com contabilidade, conta tem outro significado. | `User` |
| Credenciais | Username e senha usados no login. | `UserAuthenticationInputDTO` |
| Sessão | Um login. Tem um id (`sessionId`) e os tokens emitidos para ela; revogar a sessão revoga os tokens. | `session_id` nos `Token` |
| Token de acesso / de renovação / de redefinição | `access`, `refresh`, `password-reset`. Cada um vale só para o próprio uso. | `Token` + `TTokenType` |
| Código de segurança | Código curto enviado por e-mail para verificar o e-mail ou redefinir a senha. Uso único, expira e tem limite de tentativas. | `SecurityCode` |
| Verificação de e-mail | Confirmar que o usuário recebe e-mails no endereço cadastrado. | `email_verified_at` |
| Redefinição de senha | Trocar a senha sem a senha atual: código → token de redefinição → nova senha. | `password_reset` / `password-reset` |

### Mapa de módulos

`users` e `auth` formam o contexto **Identidade**. São muito ligados (o login lê o usuário; a troca de senha revoga as sessões), por isso conversam só pelas APIs públicas:

| Módulo | Agregados | Responsabilidade | Usa de outro módulo |
|---|---|---|---|
| `users` | Usuário (`User`) | cadastro, perfil (`/me`), exclusão, verificação de e-mail (marcar como verificado), troca de senha (`/users/password-reset`) | `auth`: abrir sessão, revogar todas as sessões, enviar e conferir código de segurança |
| `auth` | Sessão/Token, Código de segurança | login, renovação, logout, códigos de segurança, token de redefinição de senha, limpeza de expirados | `users`: conferir credenciais, buscar usuário por e-mail |

Um contexto novo (ex.: pedidos) entra como outro módulo em `src/modules/` e referencia o usuário só pelo id.

Atenção (segurança): conferir as credenciais passa a ser uma operação da API pública do `users`. A defesa de tempo do login (comparar com o `dummyHash` quando o usuário não existe, invariante 1) vai junto e continua coberta pelos testes.

---

## Fase 0: rede de segurança (testes)

- [x] **0.1. Testes que passam sem verificar nada** (`UserCreateUseCase.spec.ts`, `UserUpdateUseCase.spec.ts`, `Password.spec.ts`)
  Alguns testes usam `try/catch` sem `expect.assertions`, e outros têm `if (!user) return;`. Se o erro não for lançado, ou o usuário não for encontrado, o teste passa sem verificar nada. Exemplo: o segundo teste do `UserUpdateUseCase.spec.ts` depende de o primeiro ter renomeado o usuário para `newUsername`; se não encontrar, sai com `return` e passa.
  - Correção: trocar por `await expect(...).rejects.toMatchObject(...)` e por `expect(user).not.toBeNull()`.
  - Verificação: quebrar a regra de propósito (ex.: tirar a checagem de username duplicado) e ver o teste falhar.

- [x] **0.2. Testes de ponta a ponta dos invariantes** (`src/infra/http/SecurityInvariants.spec.ts`)
  Testes pelas rotas (`server.inject`) com os repositórios fake, cobrindo os invariantes 1, 2, 3, 4, 7 e o cookie do 8:
  - rotas de código, login e validação de código respondem igual para usuário existente e inexistente;
  - as rotas públicas de código respondem sem esperar o envio do e-mail;
  - o código vale uma vez e só para o seu tipo;
  - o refresh token reutilizado revoga todas as sessões; o logout revoga a sessão; o logout geral revoga todas;
  - a troca de senha revoga todas as sessões e o próprio token de reset;
  - token `access` não redefine senha e token `password-reset` não acessa rotas privadas;
  - um usuário não altera nem apaga o cadastro de outro.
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
  - Correção posterior: o `rootDir: "."` no `tsconfig.json` fez o `tsc-alias` (que lia o `tsconfig.json`) deixar aliases sem resolver no `dist` local, e o `npm start` falhava com `ERR_MODULE_NOT_FOUND`. O build dentro do Docker não foi afetado. O `build` passou a rodar `tsc-alias --project tsconfig.build.json`.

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

Os demais itens da Fase 2 foram redistribuídos no replanejamento DDD (Fases 3 a 5). O número antigo aparece entre parênteses.

---

## Fase 3: módulos e estrutura (DDD estratégico)

Problemas encontrados:
- As pastas são por camada (`domain/`, `app/`, `infra/`), com `auth` e `user` misturados em cada uma; os módulos só existem na montagem (`src/main/modules`). Já há inconsistência: o `UserChangePasswordUseCase` fica em `use-cases/user/`, mas é usado pelo fluxo de redefinição de senha (`AuthModule`).
- Os casos de uso de autenticação usam o `IUserRepository` direto (login, códigos, redefinição), e os de usuário usam peças de autenticação direto (`ITokenRepository` na troca de senha, `SessionTokenIssuer` na verificação de e-mail). Não há fronteira entre os módulos.
- `Logger.ts` solto na raiz de `src/`, usado por todas as camadas.
- `domain/` guarda portas técnicas (`ITokenManager`, `IMail`, `IPasswordHasher`, `ICodeHasher`, `IRandomCode`) e de configuração (`IEnvFileValidator`, `IPrimitiveValidator`), e importa tipos de bibliotecas (`ms` em `ITokenManager` e `IEnvFileValidator`; `Stream`/`Buffer` do Node em `IMail`).
- `infra/http/validators/zod/EnvFileValidator.ts`: a validação do `.env` não tem relação com HTTP.
- `infra/services/` mistura criptografia, e-mail e job agendado; o `VerificationCodeMail` fica em outra pasta (`infra/emails`).
- Nomes inconsistentes: `Router/` com maiúscula; `domain/validator` no singular; DTOs de autenticação em `dtos/user/`; pastas nomeadas pela biblioteca (`schemas/zod`, `validators/zod`); `resources/` (são presenters).
- DTOs duplicados: `UserAuthenticationOutputDTO` e `UserEmailVerifyOutputDTO` são iguais.

Estrutura proposta:

```
src/
  main.ts                       # cria o Container e sobe o servidor
  main/
    Container.ts                # composition root: cria os módulos e liga as APIs públicas
    Repositories.ts, Services.ts  # (até a mudança para dentro dos módulos)
  shared/                       # shared kernel (mínimo)
    domain/
      errors/                   # AppError e subclasses
      value-objects/            # Email
    application/
      ports/                    # ILogger
    infra/
      config/                   # env, validador do .env, DatabaseUrl
      database/                 # PrismaClient, schema, migrations, generated
      http/                     # HttpServer, HttpErrorHandler, rate limit, tipos do Fastify
      logging/                  # FileLogger
      mail/                     # Nodemailer (IMail)
  modules/
    users/
      index.ts                  # API pública do módulo
      UsersModule.ts            # montagem do módulo (hoje main/modules/UserModule.ts)
      domain/                   # User (agregado), Password, Cellphone, Zipcode, IUserRepository
      application/
        ports/                  # IPasswordHasher
        dtos/
        use-cases/
      infra/
        persistence/            # UserRepositoryPrisma, UserMapper
        crypto/                 # BcryptHasher
        http/                   # controller, rotas, schemas, presenters, policies
    auth/
      index.ts
      AuthModule.ts             # hoje main/modules/AuthModule.ts
      domain/                   # SecurityCode, Session/Token, repositórios, TokenPolicy
      application/
        ports/                  # ITokenManager, ICodeHasher, IRandomCode, IVerificationCodeSender
        services/               # SessionTokenIssuer, SecurityCodeVerifier
        dtos/
        use-cases/
      infra/
        persistence/            # CodeRepositoryPrisma, TokenRepositoryPrisma, mappers
        crypto/                 # HmacCodeHasher, RandomCode
        jwt/                    # JWTTokenManager
        mail/                   # VerificationCodeMail, templates/
        jobs/                   # ExpiredDataCleaner
        http/                   # controller, rotas, middleware, cookie, schemas
  scripts/
tests/
  fakes/                        # dublês (fora do build)
  helpers/
  architecture/                 # testes das regras de dependência
```

Atenção: mover arquivos muda os imports em massa. Os itens de movimentação (3.2, 3.3, 3.4) são commits **só de movimentação**, sem mudar lógica, para o diff ficar fácil de revisar. Conferir os aliases no `package.json`, no `tsconfig.json` e no `jest.config.js` (provavelmente `#shared/*` e `#modules/*` no lugar de `#app`, `#domain` e `#infra`), e rodar `npm run build` para conferir o `dist` (incluindo os templates `.html`).

- [x] **3.1. Princípios de DDD, linguagem ubíqua e mapa de módulos** (este documento)
- [x] **3.2. Shared kernel** (`src/shared/`): mover `AppError`, `Email`, `Logger`, a configuração (`env.ts`, validador do `.env`, `DatabaseUrl`; antes 3.3), o cliente Prisma, o `Nodemailer` e o servidor HTTP (`HttpServer`, `HttpErrorHandler`, rate limit).
  - Atenção: o `prisma.config.ts` importa o `DatabaseUrl`, que não pode importar nada do projeto.
  - Feito: alias `#shared/*`. A pasta do Prisma (schema, migrations, client gerado) foi para `src/shared/infra/database/prisma/`, com os caminhos atualizados no `prisma.config.ts`, no `Dockerfile`, no `.gitignore` e no `.dockerignore`. O `IMail` foi para `shared/application/ports/`. Ficaram para depois: `Router/` (3.8) e o `PrimitiveValidator`/`IPrimitiveValidator`, sem uso (6.1).
  - Pendente: o `HttpServer` ainda depende de código dos módulos (`Router`, `TRouterDeps`) até o 3.8 (resolvido no 3.8). O campo `auth` do `TRequest` também é um conceito do `auth` dentro do shared; fica para o 5.5.
- [x] **3.3. Módulo `users`**: mover o usuário (`User`, `Password`, `Cellphone`, `Zipcode`, `IUserRepository`), os casos de uso de usuário, o `IPasswordHasher`/`BcryptHasher`, o `UserRepositoryPrisma` e a parte HTTP (controller, schemas, presenters, policy). A montagem sai de `main/modules/UserModule.ts` para `modules/users/UsersModule.ts`. Junto: os nomes de pasta da Fase 3 antiga (`resources/` → `presenters/`, sem os níveis `zod/`).
  - Feito: alias `#modules/*`. Pastas em `src/modules/users/`: `domain/{entities,repositories,value-objects}`, `application/{ports,dtos,use-cases}`, `infra/{persistence,crypto,http/{controllers,schemas,presenters,policies}}`. O `UserModule` virou `UsersModule`. Só imports mudaram (e o nome da classe).
  - O `Fields` (campos dos schemas) foi junto porque depende do `Password`; o `AuthenticationSchemas` o importa. A troca de senha e a verificação de e-mail ficaram no `users`, como diz o mapa de módulos.
  - Pendente até o 3.4/3.7: `auth` ainda importa direto do `users` (`IUserRepository`, `IPasswordHasher`/`BcryptHasher`, `UserChangePasswordUseCase`, `UserSchemas`, `UserResource`, `Password`), e o `users` importa peças do `auth` (ainda em `src/app`, `src/domain` e `src/infra`): `UserCreateSecurityCodeUseCase`, `SessionTokenIssuer`, `Code`/`ICodeRepository`, `ITokenRepository`, `ICodeHasher`, `VerificationCodeMail` e `RefreshTokenCookie`; os specs usam `JWTTokenManager`, `HmacCodeHasher` e `RandomCode` reais. O `UsersModule` ainda recebe `IRepositories`/`IServices` de `src/main/`.
- [x] **3.4. Módulo `auth`**: mover `Code`, `Token`, os repositórios deles, as portas técnicas que hoje estão em `domain/` (antes 3.2, tirando os tipos de bibliotecas: `ms` → tipo próprio), JWT, HMAC, `RandomCode`, `VerificationCodeMail`, `ExpiredDataCleaner` (antes 3.4) e a parte HTTP (controller, middleware, cookie, schemas). DTOs de auth em `dtos/` do módulo, com um `SessionTokensDTO` no lugar dos dois iguais (antes 3.6).
  - Até o item 3.7, `auth` ainda importa coisas de `users` direto (ex.: `IUserRepository` no login). O teste de módulos só é ligado no 3.7.
  - Feito: pastas em `src/modules/auth/`: `domain/{entities,repositories}`, `application/{ports,services,dtos,use-cases}`, `infra/{persistence,crypto,jwt,mail,jobs,http/{controllers,cookies,middlewares,schemas}}`. O template do e-mail foi junto com o `VerificationCodeMail`. O `SessionTokensDTO` substitui o `UserAuthenticationOutputDTO` e o `UserEmailVerifyOutputDTO`. No `ITokenManager`, o `StringValue` do `ms` virou o tipo próprio `TDuration`, com unidade obrigatória (sem unidade, o `jsonwebtoken` lê a string em milissegundos).
  - Ficaram em `src/infra/http/`: `Router/` (3.8), `SecurityInvariants.spec.ts` (3.8) e o código sem uso `ErrorSchema`/`PrimitiveValidator`, além do `IPrimitiveValidator` em `src/domain/` (6.1).
- [x] **3.5. Fakes para `tests/fakes/`** — junto com o item 1.8.
- [x] **3.6. Testes de arquitetura** (`tests/architecture/`): um teste que lê os imports de `src/` e falha se `domain` importar `application`, `infra` ou biblioteca externa, ou se `application` importar `infra`.
  - Verificação: um import proibido de propósito faz o teste falhar.
  - Feito: `tests/architecture/LayerRules.spec.ts`, com o `SourceImports` (lê os imports de `src/`, resolve os aliases pelo `tsconfig.json` e acha a camada pela pasta). Specs ficam de fora (podem montar a infra). Exceção explícita: o domínio pode usar o `crypto` do Node (`randomUUID` e o `timingSafeEqual` do `Code`, invariante 3). Três imports proibidos de propósito (domínio → application, domínio → `zod`, application → infra por caminho relativo) fizeram o teste falhar.
- [x] **3.7. Fronteira entre `users` e `auth`**: cada módulo expõe a API pública no `index.ts`, e o outro passa a usar só ela (ver o mapa de módulos). Ligar no teste de arquitetura a regra "módulo só importa outro pelo `index.ts`".
  - `users` expõe: conferir credenciais, buscar usuário por e-mail, marcar e-mail como verificado.
  - `auth` expõe: abrir sessão, revogar todas as sessões, criar código de segurança.
  - Segurança: é o item mais delicado desta fase. A conferência de credenciais leva junto o `dummyHash` (invariante 1); a troca de senha continua revogando todas as sessões (invariante 4). O `SecurityInvariants.spec.ts` tem que passar sem alteração nas asserções.
  - Feito: `IUsersApi` (`UsersApi.ts`: `verifyCredentials`, `findByEmail`, que devolvem só `{ id, email, emailVerified }`) e `IAuthApi` (`AuthApi.ts`: `openSession`, `revokeAllSessions`, `sendSecurityCode`, `sendSecurityCodeInBackground`, `verifySecurityCode`), exportadas pelo `index.ts` de cada módulo. A `UsersApi` não depende de outro módulo: o `Container` a cria primeiro, o `AuthModule` a recebe e expõe a `IAuthApi`, que o `UsersModule` recebe. Assim não há ciclo na montagem.
  - A conferência de credenciais (`UserCredentialsVerifyUseCase`, com o `dummyHash`) foi para o `users`. As rotas `/me` e `/users/password-reset` passaram para o `UserController` (o mapa já dava a troca de senha ao `users`); a rota continua atrás do `AuthMiddleware.passwordReset`.
  - Adiantados de outros itens: `SecurityCodeVerifier` (do 4.1; a lógica repetida nos dois casos de uso), `SecurityCodeSender` com a porta `IVerificationCodeSender` (do 5.2) e a identidade no lugar da entidade com o hash (5.3). O `Fields` foi para `shared/infra/http/schemas` com os campos genéricos; `username` e `newPassword` ficaram no `UserFields` do `users`.
  - Verificação: `tests/architecture/ModuleRules.spec.ts` (import direto de outro módulo, por alias ou caminho relativo, faz o teste falhar). Mutações: sem `dummyHash`, troca de senha sem revogar, sem limite de tentativas, código não consumido no sucesso e envio em segundo plano trocado por espera; cada uma derrubou testes. O `SecurityInvariants.spec.ts` não mudou. Só a asserção `toBeInstanceOf(User)` do `UserCreateSecurityCodeUseCase.spec.ts` mudou, porque o retorno agora é a identidade (o teste confere que o hash não vaza).
- [x] **3.8. Rotas por módulo**: cada módulo registra as próprias rotas (hoje todas estão em `PublicRoutes`/`PrivateRoutes`), e o `Container` só junta os módulos. `Router/` → `routes/`.
  - Segurança: os rate limits continuam registrados antes das rotas, e cada rota privada continua atrás do `AuthMiddleware` certo (`access` ou `password-reset`) (invariantes 4 e 8). Conferir com o `HttpServer.spec.ts` e o `SecurityInvariants.spec.ts`.
  - Feito: interface `IHttpRoutes` no shared; `AuthRoutes` e `UserRoutes` em `infra/http/routes/` de cada módulo; o `HttpServer` recebe a lista e não conhece os módulos. O `Router/` foi removido. O `ExpiredDataCleaner` passou a ser montado pelo `AuthModule`; o `Container` só junta os módulos. O `SecurityInvariants.spec.ts` foi para `tests/integration/`, sem mudanças.
  - O `HttpServer` cria **um** `RateLimits` e o passa a todos os módulos. Um por módulo separaria os contadores: `/codes/email-verify` (users) e `/codes/password-reset` (auth) deixariam de dividir o limite por e-mail. Novo teste `tests/integration/RouteRateLimits.spec.ts` confere o limite de cada rota sensível no app montado; antes, tirar o `rateLimits.login` da rota não derrubava nenhum teste.
  - Regra nova no teste de arquitetura: o shared não importa módulos, o composition root nem as pastas antigas.

---

## Fase 4: modelo de domínio (DDD tático)

- [x] **4.1. Agregado Código de segurança** (`auth`; antes 2.4, 2.10 e 2.11)
  Hoje o `Code` é quase só dados, e as ~25 linhas de busca, incremento de tentativas, comparação e limpeza se repetem no `UserEmailVerifyUseCase` e no `UserCreatePasswordResetTokenUseCase`. A validade de 10 minutos também aparece em mais de um lugar.
  - Correção: o `SecurityCode` cria o código com a validade e o tipo, sabe se expirou, se atingiu o limite de tentativas e se o valor confere. Um serviço de aplicação `SecurityCodeVerifier.verify(email, code, type)` orquestra, e os dois casos de uso passam a usá-lo.
  - O `SecurityCodeVerifier.verify(userId, code, type)` já foi criado no 3.7; falta o comportamento no agregado.
  - Feito: `Code` virou `SecurityCode` (e `ISecurityCodeRepository`, `SecurityCodeRepositoryPrisma`, `SecurityCodeRepositoryFake`); a tabela não mudou. O agregado tem `create` (validade em `VALIDITY_MINUTES`), `isFor`, `isExpired`, `accepts` (tempo constante + validade) e `isLastAttempt`, com campos `readonly`. O `SecurityCodeVerifier` só orquestra; o incremento atômico continua no repositório, antes da comparação. Mutações (aceitar expirado, limite errado, nunca apagar no limite, tipo trocado, validade em horas) derrubaram testes.
  - Segurança: é o trecho mais sensível do projeto (invariante 3). O incremento de tentativas continua **atômico no banco e antes da comparação** (a entidade decide a regra, o repositório garante a atomicidade); comparação em tempo constante; `deleteAll` no limite e no sucesso; mesma mensagem em todos os caminhos. Os testes atuais dos dois casos de uso devem passar sem alteração.
- [x] **4.2. Agregado Sessão** (`auth`; antes 2.10 e 2.11)
  Os `Token` são linhas soltas; as regras (uso único do refresh, revogação da sessão, revogação geral, validades de 7 dias e 10 minutos, `maxAge` do cookie) ficam espalhadas no `SessionTokenIssuer`, no `RefreshTokenCookie` e nos casos de uso.
  - Correção: uma `TokenPolicy` com as validades, usada pelo emissor e pelo cookie; entidade com comportamento (`revoke`, tipo conferido) e nomes do glossário. Decisão pendente: chamar o agregado de `Session` (com os tokens dentro) ou manter `Token`. A tabela não precisa mudar.
  - Segurança: `consume` e `banAll` continuam operações atômicas do repositório (invariante 4). As validades atuais não mudam.
  - Decisão: manter a entidade `Token`. Cada linha da tabela é um token emitido, e `consume`, `banSession` e `banAll` são atômicos por linha no banco; um agregado `Session` com os tokens dentro obrigaria a carregar e salvar a sessão inteira, e o `consume` atômico ficaria mais difícil de garantir. A Sessão continua sendo o conceito do glossário (`session_id`).
  - Feito: `domain/policies/TokenPolicy.ts` (7 dias do refresh, 10 minutos da redefinição), usada pelo `SessionTokenIssuer`, pelo `UserCreatePasswordResetTokenUseCase` e pelo `RefreshTokenCookie` (`maxAge`). `Token` com campos `readonly`, `isRevoked()` e `belongsTo(userId, sessionId)`. O `AuthMiddleware` e o refresh conferem o dono do registro (a observação "JWT sem vínculo com o dono" abaixo). No refresh, um id desconhecido segue o caminho de antes (`consume` falha e revoga tudo). Testes novos simulam o `JWT_SECRET` vazado; o `Max-Age` do cookie passou a ser testado. Mutações (token revogado aceito, sem vínculo no middleware e no refresh, validades erradas) derrubaram testes.
- [x] **4.3. Agregado Usuário** (`users`; antes 2.10)
  Todos os campos do `User` são públicos e mutáveis; o `UserUpdateUseCase` altera a entidade campo a campo e a passa ao repositório como se fosse o DTO.
  - Correção: `User.updateProfile(input)`, `User.verifyEmail()`, `User.changePassword(hash)`, campos `readonly` onde fizer sentido. Opcional: um value object `PasswordHash` para o compilador barrar a troca com a senha em texto (complemento do item 1.2).
  - Feito: `User` imutável (todos os campos `readonly`), com `updateProfile` (devolve uma instância nova e só copia os campos de perfil: um campo extra no input, como `password`, é ignorado) e `isEmailVerified` (usado pela `UsersApi`). O `UserUpdateUseCase` não altera mais a entidade campo a campo.
  - Decisão (segurança): sem `save(user)` gravando o usuário inteiro. A senha e a verificação de e-mail continuam sendo gravadas pelo repositório campo a campo (`changePassword`, `emailVerify`): regravar o usuário inteiro abriria um *lost update*, em que uma edição de perfil concorrente desfaria uma troca de senha. Por isso não foram criados `verifyEmail()`/`changePassword()` na entidade (ficariam sem uso). O `PasswordHash` (opcional) não foi feito.
  - O fake deixou de criar objetos comuns com spread (perdiam os métodos). Mutações (mass assignment, todo e-mail verificado, username ignorado) derrubaram testes.
- [x] **4.4. Mappers e repositórios por agregado** (antes 2.9)
  - O mapeamento linha → `User` aparece 6 vezes: extrair `UserMapper.toDomain/toPersistence` (e os mappers de `SecurityCode` e da sessão);
  - `findFirst` em campos únicos → `findUnique`;
  - `create` grava com `...user` / `...code`: um campo novo na entidade iria para o banco sem ninguém decidir. Mapear os campos explicitamente.
  - O mesmo para `UserController.create`, que repassa `...request.body` ao caso de uso (o Zod remove campos extras hoje, mas o mapeamento explícito não depende disso).
  - Feito: `UserMapper`, `SecurityCodeMapper` e `TokenMapper` em `infra/persistence/` de cada módulo, campo a campo; o tipo de retorno é a linha do Prisma, então um campo esquecido não compila. `findUnique` em `users` (id, email, username), `codes.id` e `tokens.id`; o `findByUserId` dos códigos continua com `findFirst` (`user_id` não é único). `create` grava com os campos explícitos; o `UserController.create` monta o DTO campo a campo.
  - Verificação: script temporário contra o Postgres de desenvolvimento (criar, buscar pelos três campos, atualizar perfil, trocar senha, verificar e-mail, códigos com incremento atômico, tokens com consume e banAll, exclusão em cascata), e `findUnique` com `undefined` lançando erro em vez de devolver uma linha.
- [x] **4.5. Eventos de domínio** — *avaliar quando surgir a necessidade*
  Ex.: `UserRegistered` disparando o envio do código de verificação, para o `users` não chamar o `auth` direto. Só vale a pena com mais de um interessado no mesmo evento; até lá, a chamada pela API pública basta.
  - Segurança: se for adotado, o envio de código nas rotas públicas continua sem esperar o SMTP (invariante 2).
  - Avaliado (não adotado por enquanto): há um único interessado (o cadastro dispara o envio do código), atendido pela `IAuthApi.sendSecurityCode`. Um barramento de eventos acrescentaria indireção e esconderia a ordem que o invariante 2 exige. Rever quando um segundo módulo precisar reagir ao mesmo fato (ex.: `UserRegistered`).

---

## Fase 5: aplicação e infraestrutura

- [x] **5.1. `env` global importado dentro da infra** (antes 2.3; `JWTTokenManager`, `Nodemailer`, `HmacCodeHasher`, `Prisma`, `HttpServer`)
  As classes leem `env` direto; o `HttpServer.spec.ts` precisa **alterar** o `env` global para testar. O `env.ts` também repete cada variável à mão.
  - Correção: cada classe recebe sua configuração no construtor (ex.: `new JWTTokenManager({ secret, issuer, audience, expiresIn })`), montada no composition root. O `env.ts` passa a validar `process.env` direto, e o resultado é congelado (`Object.freeze`).
  - Segurança: a validação do `.env` continua bloqueando a subida (invariante 10). Segredos não podem ganhar valor padrão.
  - Feito: `JWTTokenManager`, `HmacCodeHasher`, `Nodemailer`, `Prisma.createClient` e `HttpServer` recebem a configuração no construtor (um `Pick` do tipo do `.env`); o `Services` e o `main.ts` montam com o `env`. O `env.ts` passa o `process.env` direto ao validador e congela o resultado. As conversões que ele fazia (porta padrão 3000, `LOGGER`/`MAIL_TLS` só com 'true', `JWT_EXPIRES_IN` padrão 1h) foram para o schema, com um teste para cada caso, conferidos contra o código antigo. Nenhum segredo ganhou valor padrão. O `HttpServer.spec.ts` passa a configuração em vez de alterar o `env` global.
  - Regra nova no teste de arquitetura: só o composition root e os scripts importam o `env`.
  - Verificação: com `APP_SECRET` curto e `JWT_SECRET` vazio, `node dist/main.js` sai com código 1 e lista os dois campos; com o `.env` válido, o servidor sobe e responde.
- [x] **5.2. Fluxo nos controllers** (antes 2.5; `UserController.create`, `emailVerifySendCode`, `AuthController.createPasswordResetCode`, `me`, `logout`, `logoutAllDevices`)
  Os controllers orquestram "criar usuário + gerar código + enviar e-mail" e chamam repositórios direto (`me`, `logout`). O controller deveria só traduzir HTTP ↔ caso de uso (SRP).
  - Correção:
    - `RegisterUserUseCase` (criar + código + e-mail) e `SendSecurityCodeUseCase` (gerar + enviar), usando a porta `IVerificationCodeSender` implementada pelo `VerificationCodeMail`;
    - `LogoutUseCase`, `LogoutAllDevicesUseCase`, e o `me` usando o `UserFindByIdUseCase` (hoje sem uso).
  - Segurança: o envio nas rotas públicas continua **sem esperar** o SMTP, e a resposta continua igual com ou sem usuário (invariantes 1 e 2).
  - Feito: o `SecurityCodeSender`, a porta `IVerificationCodeSender` e o `/me` com o `UserFindByIdUseCase` vieram no 3.7. Agora: `UserRegisterUseCase` (cria e envia o código), `UserLogoutUseCase` e `UserLogoutAllDevicesUseCase`. Nenhum controller usa repositório. Mutações (logout sem revogar, cadastro sem código) derrubaram testes.
  - A falha do SMTP no cadastro continua igual (ver observações): resolver muda o comportamento da rota e fica para decisão.
- [x] **5.3. Caso de uso devolvendo a entidade com o hash** (antes 2.6; `UserCreateSecurityCodeUseCase`)
  Devolve `{ code, user }` com o `User` inteiro (hash da senha incluído) para o controller, que só usa o e-mail.
  - Correção: devolver só o necessário (`{ code, email }`), ou nada, depois do item 5.2.
  - Feito no 3.7: devolve `{ code, user }` com a identidade (`UserIdentityDTO`: id, e-mail e se está verificado), sem perfil nem hash. O `UserCreateSecurityCodeUseCase.spec.ts` confere o formato.
- [x] **5.4. Logger concreto usado em todo lugar** (antes 2.7 e 3.1; `src/Logger.ts`)
  `HttpErrorHandler`, `ExpiredDataCleaner` e `VerificationCodeMail` criam `new Logger()` como padrão e tipam com `Pick<Logger, ...>`.
  - Correção: porta `ILogger` no shared kernel; `FileLogger` na infra; injetado pelo composition root.
  - Segurança: manter o escape de valores do cliente e a stack só nos erros (invariante 6).
  - Feito: porta `ILogger` (com o `TLogContext`) em `shared/application/ports`; o `Logger` virou `FileLogger implements ILogger`. `HttpErrorHandler`, `HttpServer`, `VerificationCodeMail` e `ExpiredDataCleaner` recebem o logger obrigatório pelo construtor (sem `new Logger()` como padrão). O `Services` cria o `FileLogger`; o `Container` o expõe para o `main.ts`. Nos testes, o `LoggerFake` silencioso substitui os `spyOn` no protótipo. O `FileLogger.spec.ts` (escape e stack) não mudou além do nome. No app real, um 401 gravou a linha de WARN no arquivo do dia.
- [x] **5.5. Tipo `TRequest` próprio no lugar do Fastify** (antes 2.8; `HttpServer.ts`, controllers, middleware)
  `TRequest` duplica parte do `FastifyRequest` e obriga `request.auth!` nos controllers.
  - Correção: *module augmentation* (`declare module 'fastify' { interface FastifyRequest { auth?: TAuth } }`) e um helper `requireAuth(request)` que lança 401 se faltar.
  - Feito: `shared/infra/http/RequestAuth.ts` com o tipo `TRequestAuth`, a *module augmentation* e `RequestAuth.require(request)` (401 se faltar). O `TRequest` virou um alias do `FastifyRequest` (body, params e query por rota). Os `request.auth!` saíram dos controllers; o `UserPolicy` já falhava do lado seguro (403 sem identidade) e ficou igual.
  - Decisão (pendência do 3.2): a identidade da requisição fica no shared, porque todos os módulos a usam (políticas, controllers e o log do `HttpErrorHandler`); quem a preenche continua sendo o `AuthMiddleware` do `auth`.
- [x] **5.6. `Validator.parseError` decide pelo nome da subclasse** (antes 2.12; validador do `.env`)
  `this.constructor.name === 'EnvFileValidator'` fere o OCP/LSP (a base conhece a filha, e o nome some com minificação).
  - Correção: a mensagem vira parâmetro (ou método sobrescrito).
  - Feito: `parseError(error, message = 'Invalid input')`; o `EnvFileValidator` passa a própria mensagem (o mesmo texto de antes). Teste novo confere a mensagem; sem o parâmetro, ele falha.

---

## Fase 6: limpeza

- [x] **6.1. Código sem uso** (antes 4.1): `UserListUseCase` (e `IUserRepository.list`, cujo fake usa `new RegExp(search)` com texto do usuário), `PrimitiveValidator`/`IPrimitiveValidator`, `ErrorSchema`, `UserResource.collection`, `UserPolicy.create` e `UserPolicy.changePassword`, `IRandomCode.number`, `Nodemailer.verify`. O `UserFindByIdUseCase` passa a ser usado no item 5.2.
  - Segurança: se o `list` voltar a ser usado, a busca precisa de paginação, limite e rota autenticada.
  - Feito: removidos `UserListUseCase` e `IUserRepository.list` (com a busca por `RegExp` do fake), `PrimitiveValidator`/`IPrimitiveValidator`, `ErrorSchema`, `UserResource.collection`, `UserPolicy.create` (sempre `true`, chamado no cadastro sem proteger nada) e `UserPolicy.changePassword`, `IRandomCode.number` e `Nodemailer.verify`. Com isso `src/app`, `src/domain` e `src/infra` deixaram de existir, e os aliases `#app`, `#domain` e `#infra` saíram do `package.json` e dos tsconfigs.
- [x] **6.2. Nomes** (antes 4.2): `createJwtSecret` dentro do `create_app_secret.ts`; `Code.expires_in` guarda uma data de expiração (renomear para `expires_at` exige migration; o projeto é uma base, então dá para juntar de novo na migration inicial).
  - Feito: `codes.expires_in` virou `expires_at` com uma migration nova (`RENAME COLUMN`, escrita à mão: o Prisma geraria DROP + ADD e perderia os dados). Não refiz a migration inicial, porque isso exigiria resetar o banco de desenvolvimento; juntar as migrations continua como ideia em aberto. Conferido no Postgres: `migrate deploy` aplicou, `migrate diff` sem diferenças, e criar/buscar/apagar expirados funcionou. O `createJwtSecret` do `create_app_secret.ts` sai no 6.3.
- [x] **6.3. Scripts de segredo duplicados** (antes 4.3; `create_app_secret.ts`, `create_jwt_secret.ts`): uma função comum para gravar uma chave no `.env`.
  - Feito: classe `src/scripts/EnvFile.ts` (`set`, `setIfEmpty`, `save`, `randomSecret`); os dois scripts a usam, e o nome errado `createJwtSecret` sumiu. A busca da chave passou a ser ancorada (`^CHAVE=`): com a regex antiga, `OLD_APP_SECRET=...` era alterado no lugar de `APP_SECRET`. Rodados numa pasta temporária (não no `.env` real), com o resultado conferido.
- [x] **6.4. Textos do Swagger desatualizados** (antes 4.4): "código de 6 dígitos" (é alfanumérico), "válido por 1 hora" (depende do `JWT_EXPIRES_IN`), "Autentication"; respostas de erro (4xx) não documentadas.
  - Feito: textos corrigidos (código alfanumérico de 6 caracteres, validade pelo `JWT_EXPIRES_IN`, `Authentication`, erros de digitação). Respostas 4xx documentadas com `ErrorResponses.of(...)` (`shared/infra/http/schemas`), com o mesmo corpo que o `HttpErrorHandler` envia. Como o serializer valida a resposta pelo schema, um schema de erro incompatível transformaria o erro em 500: uma mutação nesse sentido derrubou 17 testes. O `HttpServer.spec.ts` confere as respostas e a tag do `/login` no OpenAPI.
 e com um `?` que não faz o que parece. Hoje funciona por causa do limite de 9 caracteres; deixar `^\d{5}-\d{3}# Plano de refatoração: boas práticas, SOLID, Clean Architecture e DDD

Revisão do código feita em 11/12/2026, depois da auditoria de segurança (ver `SECURITY_TODO.md`). Replanejado em 14/12/2026 para seguir o DDD: o projeto é uma base para projetos grandes.

Regra principal: **nenhuma refatoração pode enfraquecer a segurança.** Se um item entrar em conflito com algum dos invariantes abaixo, o invariante vence e o item é revisto.

Como trabalhamos (igual ao `SECURITY_TODO.md`):
- Um item por vez.
- Para cada item: apresentar o plano, aplicar as alterações, verificar (`npm run check` e `npm test`) e fazer um commit separado.
- Não fazer refactors fora do escopo do item.
- Marque com `[x]` antes do commit, no mesmo commit.
- Todo item respeita os princípios de DDD abaixo. Se um item precisar quebrar um princípio, isso é discutido antes.

A ordem importa: a **Fase 0** cria a rede de testes que protege os comportamentos de segurança; só depois mexemos na arquitetura. Na arquitetura, primeiro os módulos e a estrutura (Fase 3), depois o modelo de domínio (Fase 4): assim cada item seguinte já edita os arquivos no lugar definitivo.

---

## 🔒 Invariantes de segurança (não podem mudar)

Todo item deve manter estes comportamentos. Os testes da Fase 0 devem cobrir cada um.

1. **Sem enumeração de usuários** em login, envio de código e validação de código: mesma resposta e mesma mensagem (`Invalid credentials`), exista o usuário ou não. O login compara com um hash falso (`dummyHash`) quando o usuário não existe, para o tempo de resposta ser igual.
2. **E-mails de código nas rotas públicas** são enviados em segundo plano (`sendInBackground`): o tempo de resposta não pode depender de o e-mail existir.
3. **Códigos de segurança**: guardados só como HMAC, comparados em tempo constante, com incremento atômico de tentativas (`incrementAttempts` com `lt`), apagados ao chegar em `MAX_ATTEMPTS`, expiram em 10 minutos e são de uso único.
4. **Tokens**: tipo conferido em cada uso (`access`, `refresh`, `password-reset`); o refresh token é de uso único (`consume` atômico) e reutilizá-lo revoga todas as sessões (`banAll`); a troca de senha revoga todas as sessões; o logout revoga a sessão inteira.
5. **JWT**: algoritmo fixo (`HS256`), `issuer` e `audience` conferidos, mensagem genérica para o cliente.
6. **Erros**: 5xx e erros inesperados respondem com mensagem genérica e vão para o log com a stack; o log escapa valores vindos do cliente.
7. **Autorização**: o usuário só altera e apaga o próprio cadastro (`UserPolicy`), e a checagem acontece antes do caso de uso.
8. **HTTP**: rate limits (global e por rota) registrados antes das rotas; helmet/CSP; cookie do refresh token `httpOnly`, `secure`, `sameSite=strict` e restrito a `/tokens/refresh`; Swagger só em `development`.
9. **Senhas**: bcrypt, limite de 72 bytes, regras de força do `Password`.
10. **Configuração**: o servidor não sobe com `.env` inválido; `APP_TRUST_PROXY` não aceita `true` nem número de proxies.

---
## 🧭 Princípios de arquitetura (DDD)

O projeto tem que respeitar o DDD. Estes princípios valem para todo item e para todo código novo.

1. **Módulos por conceito de negócio**, não por tipo de peça. Cada módulo tem as próprias camadas (`domain`, `application`, `infra`). Uma funcionalidade nova entra como um módulo novo; nenhum arquivo central cresce com ela.
2. **Regra de dependência**: `domain` não importa nada de `application`, `infra` nem de bibliotecas externas; `application` não importa `infra`. Só o composition root (`src/main/` e o arquivo de montagem de cada módulo) conhece as implementações.
3. **Fronteira entre módulos**: um módulo só usa outro pela **API pública** dele (`index.ts`, com casos de uso e tipos de saída). Nunca pelo repositório, pela entidade ou pela infra de outro módulo. Entre módulos, entidades são referenciadas pelo id.
4. **Agregados** guardam as próprias regras (entidades com comportamento, não só dados). Os casos de uso orquestram: buscam o agregado, chamam o método dele e salvam. Um repositório por agregado.
5. **Value objects** para conceitos com regra de formato ou de igualdade (`Email`, `Password`, códigos), imutáveis e validados na criação.
6. **Linguagem ubíqua**: os nomes no código seguem o glossário abaixo. Um conceito novo entra no glossário antes de entrar no código.
7. **Shared kernel mínimo** (`src/shared/`): só o que todos os módulos precisam (erros base, `Email`, porta de log, configuração, servidor HTTP, cliente do banco). Regra de negócio de um módulo não vai para o shared.
8. **Testes de arquitetura** garantem as regras 2 e 3: um teste que lê os imports e falha se uma camada ou um módulo atravessar a fronteira.

### Linguagem ubíqua (glossário)

| Termo | Significado | No código hoje |
|---|---|---|
| Usuário (user) | A pessoa cadastrada: dados de perfil, e-mail, senha (hash) e se o e-mail foi verificado. Não usar "conta"/"account": em sistemas com contabilidade, conta tem outro significado. | `User` |
| Credenciais | Username e senha usados no login. | `UserAuthenticationInputDTO` |
| Sessão | Um login. Tem um id (`sessionId`) e os tokens emitidos para ela; revogar a sessão revoga os tokens. | `session_id` nos `Token` |
| Token de acesso / de renovação / de redefinição | `access`, `refresh`, `password-reset`. Cada um vale só para o próprio uso. | `Token` + `TTokenType` |
| Código de segurança | Código curto enviado por e-mail para verificar o e-mail ou redefinir a senha. Uso único, expira e tem limite de tentativas. | `SecurityCode` |
| Verificação de e-mail | Confirmar que o usuário recebe e-mails no endereço cadastrado. | `email_verified_at` |
| Redefinição de senha | Trocar a senha sem a senha atual: código → token de redefinição → nova senha. | `password_reset` / `password-reset` |

### Mapa de módulos

`users` e `auth` formam o contexto **Identidade**. São muito ligados (o login lê o usuário; a troca de senha revoga as sessões), por isso conversam só pelas APIs públicas:

| Módulo | Agregados | Responsabilidade | Usa de outro módulo |
|---|---|---|---|
| `users` | Usuário (`User`) | cadastro, perfil (`/me`), exclusão, verificação de e-mail (marcar como verificado), troca de senha (`/users/password-reset`) | `auth`: abrir sessão, revogar todas as sessões, enviar e conferir código de segurança |
| `auth` | Sessão/Token, Código de segurança | login, renovação, logout, códigos de segurança, token de redefinição de senha, limpeza de expirados | `users`: conferir credenciais, buscar usuário por e-mail |

Um contexto novo (ex.: pedidos) entra como outro módulo em `src/modules/` e referencia o usuário só pelo id.

Atenção (segurança): conferir as credenciais passa a ser uma operação da API pública do `users`. A defesa de tempo do login (comparar com o `dummyHash` quando o usuário não existe, invariante 1) vai junto e continua coberta pelos testes.

---

## Fase 0: rede de segurança (testes)

- [x] **0.1. Testes que passam sem verificar nada** (`UserCreateUseCase.spec.ts`, `UserUpdateUseCase.spec.ts`, `Password.spec.ts`)
  Alguns testes usam `try/catch` sem `expect.assertions`, e outros têm `if (!user) return;`. Se o erro não for lançado, ou o usuário não for encontrado, o teste passa sem verificar nada. Exemplo: o segundo teste do `UserUpdateUseCase.spec.ts` depende de o primeiro ter renomeado o usuário para `newUsername`; se não encontrar, sai com `return` e passa.
  - Correção: trocar por `await expect(...).rejects.toMatchObject(...)` e por `expect(user).not.toBeNull()`.
  - Verificação: quebrar a regra de propósito (ex.: tirar a checagem de username duplicado) e ver o teste falhar.

- [x] **0.2. Testes de ponta a ponta dos invariantes** (`src/infra/http/SecurityInvariants.spec.ts`)
  Testes pelas rotas (`server.inject`) com os repositórios fake, cobrindo os invariantes 1, 2, 3, 4, 7 e o cookie do 8:
  - rotas de código, login e validação de código respondem igual para usuário existente e inexistente;
  - as rotas públicas de código respondem sem esperar o envio do e-mail;
  - o código vale uma vez e só para o seu tipo;
  - o refresh token reutilizado revoga todas as sessões; o logout revoga a sessão; o logout geral revoga todas;
  - a troca de senha revoga todas as sessões e o próprio token de reset;
  - token `access` não redefine senha e token `password-reset` não acessa rotas privadas;
  - um usuário não altera nem apaga o cadastro de outro.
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
  - Correção posterior: o `rootDir: "."` no `tsconfig.json` fez o `tsc-alias` (que lia o `tsconfig.json`) deixar aliases sem resolver no `dist` local, e o `npm start` falhava com `ERR_MODULE_NOT_FOUND`. O build dentro do Docker não foi afetado. O `build` passou a rodar `tsc-alias --project tsconfig.build.json`.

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

Os demais itens da Fase 2 foram redistribuídos no replanejamento DDD (Fases 3 a 5). O número antigo aparece entre parênteses.

---

## Fase 3: módulos e estrutura (DDD estratégico)

Problemas encontrados:
- As pastas são por camada (`domain/`, `app/`, `infra/`), com `auth` e `user` misturados em cada uma; os módulos só existem na montagem (`src/main/modules`). Já há inconsistência: o `UserChangePasswordUseCase` fica em `use-cases/user/`, mas é usado pelo fluxo de redefinição de senha (`AuthModule`).
- Os casos de uso de autenticação usam o `IUserRepository` direto (login, códigos, redefinição), e os de usuário usam peças de autenticação direto (`ITokenRepository` na troca de senha, `SessionTokenIssuer` na verificação de e-mail). Não há fronteira entre os módulos.
- `Logger.ts` solto na raiz de `src/`, usado por todas as camadas.
- `domain/` guarda portas técnicas (`ITokenManager`, `IMail`, `IPasswordHasher`, `ICodeHasher`, `IRandomCode`) e de configuração (`IEnvFileValidator`, `IPrimitiveValidator`), e importa tipos de bibliotecas (`ms` em `ITokenManager` e `IEnvFileValidator`; `Stream`/`Buffer` do Node em `IMail`).
- `infra/http/validators/zod/EnvFileValidator.ts`: a validação do `.env` não tem relação com HTTP.
- `infra/services/` mistura criptografia, e-mail e job agendado; o `VerificationCodeMail` fica em outra pasta (`infra/emails`).
- Nomes inconsistentes: `Router/` com maiúscula; `domain/validator` no singular; DTOs de autenticação em `dtos/user/`; pastas nomeadas pela biblioteca (`schemas/zod`, `validators/zod`); `resources/` (são presenters).
- DTOs duplicados: `UserAuthenticationOutputDTO` e `UserEmailVerifyOutputDTO` são iguais.

Estrutura proposta:

```
src/
  main.ts                       # cria o Container e sobe o servidor
  main/
    Container.ts                # composition root: cria os módulos e liga as APIs públicas
    Repositories.ts, Services.ts  # (até a mudança para dentro dos módulos)
  shared/                       # shared kernel (mínimo)
    domain/
      errors/                   # AppError e subclasses
      value-objects/            # Email
    application/
      ports/                    # ILogger
    infra/
      config/                   # env, validador do .env, DatabaseUrl
      database/                 # PrismaClient, schema, migrations, generated
      http/                     # HttpServer, HttpErrorHandler, rate limit, tipos do Fastify
      logging/                  # FileLogger
      mail/                     # Nodemailer (IMail)
  modules/
    users/
      index.ts                  # API pública do módulo
      UsersModule.ts            # montagem do módulo (hoje main/modules/UserModule.ts)
      domain/                   # User (agregado), Password, Cellphone, Zipcode, IUserRepository
      application/
        ports/                  # IPasswordHasher
        dtos/
        use-cases/
      infra/
        persistence/            # UserRepositoryPrisma, UserMapper
        crypto/                 # BcryptHasher
        http/                   # controller, rotas, schemas, presenters, policies
    auth/
      index.ts
      AuthModule.ts             # hoje main/modules/AuthModule.ts
      domain/                   # SecurityCode, Session/Token, repositórios, TokenPolicy
      application/
        ports/                  # ITokenManager, ICodeHasher, IRandomCode, IVerificationCodeSender
        services/               # SessionTokenIssuer, SecurityCodeVerifier
        dtos/
        use-cases/
      infra/
        persistence/            # CodeRepositoryPrisma, TokenRepositoryPrisma, mappers
        crypto/                 # HmacCodeHasher, RandomCode
        jwt/                    # JWTTokenManager
        mail/                   # VerificationCodeMail, templates/
        jobs/                   # ExpiredDataCleaner
        http/                   # controller, rotas, middleware, cookie, schemas
  scripts/
tests/
  fakes/                        # dublês (fora do build)
  helpers/
  architecture/                 # testes das regras de dependência
```

Atenção: mover arquivos muda os imports em massa. Os itens de movimentação (3.2, 3.3, 3.4) são commits **só de movimentação**, sem mudar lógica, para o diff ficar fácil de revisar. Conferir os aliases no `package.json`, no `tsconfig.json` e no `jest.config.js` (provavelmente `#shared/*` e `#modules/*` no lugar de `#app`, `#domain` e `#infra`), e rodar `npm run build` para conferir o `dist` (incluindo os templates `.html`).

- [x] **3.1. Princípios de DDD, linguagem ubíqua e mapa de módulos** (este documento)
- [x] **3.2. Shared kernel** (`src/shared/`): mover `AppError`, `Email`, `Logger`, a configuração (`env.ts`, validador do `.env`, `DatabaseUrl`; antes 3.3), o cliente Prisma, o `Nodemailer` e o servidor HTTP (`HttpServer`, `HttpErrorHandler`, rate limit).
  - Atenção: o `prisma.config.ts` importa o `DatabaseUrl`, que não pode importar nada do projeto.
  - Feito: alias `#shared/*`. A pasta do Prisma (schema, migrations, client gerado) foi para `src/shared/infra/database/prisma/`, com os caminhos atualizados no `prisma.config.ts`, no `Dockerfile`, no `.gitignore` e no `.dockerignore`. O `IMail` foi para `shared/application/ports/`. Ficaram para depois: `Router/` (3.8) e o `PrimitiveValidator`/`IPrimitiveValidator`, sem uso (6.1).
  - Pendente: o `HttpServer` ainda depende de código dos módulos (`Router`, `TRouterDeps`) até o 3.8 (resolvido no 3.8). O campo `auth` do `TRequest` também é um conceito do `auth` dentro do shared; fica para o 5.5.
- [x] **3.3. Módulo `users`**: mover o usuário (`User`, `Password`, `Cellphone`, `Zipcode`, `IUserRepository`), os casos de uso de usuário, o `IPasswordHasher`/`BcryptHasher`, o `UserRepositoryPrisma` e a parte HTTP (controller, schemas, presenters, policy). A montagem sai de `main/modules/UserModule.ts` para `modules/users/UsersModule.ts`. Junto: os nomes de pasta da Fase 3 antiga (`resources/` → `presenters/`, sem os níveis `zod/`).
  - Feito: alias `#modules/*`. Pastas em `src/modules/users/`: `domain/{entities,repositories,value-objects}`, `application/{ports,dtos,use-cases}`, `infra/{persistence,crypto,http/{controllers,schemas,presenters,policies}}`. O `UserModule` virou `UsersModule`. Só imports mudaram (e o nome da classe).
  - O `Fields` (campos dos schemas) foi junto porque depende do `Password`; o `AuthenticationSchemas` o importa. A troca de senha e a verificação de e-mail ficaram no `users`, como diz o mapa de módulos.
  - Pendente até o 3.4/3.7: `auth` ainda importa direto do `users` (`IUserRepository`, `IPasswordHasher`/`BcryptHasher`, `UserChangePasswordUseCase`, `UserSchemas`, `UserResource`, `Password`), e o `users` importa peças do `auth` (ainda em `src/app`, `src/domain` e `src/infra`): `UserCreateSecurityCodeUseCase`, `SessionTokenIssuer`, `Code`/`ICodeRepository`, `ITokenRepository`, `ICodeHasher`, `VerificationCodeMail` e `RefreshTokenCookie`; os specs usam `JWTTokenManager`, `HmacCodeHasher` e `RandomCode` reais. O `UsersModule` ainda recebe `IRepositories`/`IServices` de `src/main/`.
- [x] **3.4. Módulo `auth`**: mover `Code`, `Token`, os repositórios deles, as portas técnicas que hoje estão em `domain/` (antes 3.2, tirando os tipos de bibliotecas: `ms` → tipo próprio), JWT, HMAC, `RandomCode`, `VerificationCodeMail`, `ExpiredDataCleaner` (antes 3.4) e a parte HTTP (controller, middleware, cookie, schemas). DTOs de auth em `dtos/` do módulo, com um `SessionTokensDTO` no lugar dos dois iguais (antes 3.6).
  - Até o item 3.7, `auth` ainda importa coisas de `users` direto (ex.: `IUserRepository` no login). O teste de módulos só é ligado no 3.7.
  - Feito: pastas em `src/modules/auth/`: `domain/{entities,repositories}`, `application/{ports,services,dtos,use-cases}`, `infra/{persistence,crypto,jwt,mail,jobs,http/{controllers,cookies,middlewares,schemas}}`. O template do e-mail foi junto com o `VerificationCodeMail`. O `SessionTokensDTO` substitui o `UserAuthenticationOutputDTO` e o `UserEmailVerifyOutputDTO`. No `ITokenManager`, o `StringValue` do `ms` virou o tipo próprio `TDuration`, com unidade obrigatória (sem unidade, o `jsonwebtoken` lê a string em milissegundos).
  - Ficaram em `src/infra/http/`: `Router/` (3.8), `SecurityInvariants.spec.ts` (3.8) e o código sem uso `ErrorSchema`/`PrimitiveValidator`, além do `IPrimitiveValidator` em `src/domain/` (6.1).
- [x] **3.5. Fakes para `tests/fakes/`** — junto com o item 1.8.
- [x] **3.6. Testes de arquitetura** (`tests/architecture/`): um teste que lê os imports de `src/` e falha se `domain` importar `application`, `infra` ou biblioteca externa, ou se `application` importar `infra`.
  - Verificação: um import proibido de propósito faz o teste falhar.
  - Feito: `tests/architecture/LayerRules.spec.ts`, com o `SourceImports` (lê os imports de `src/`, resolve os aliases pelo `tsconfig.json` e acha a camada pela pasta). Specs ficam de fora (podem montar a infra). Exceção explícita: o domínio pode usar o `crypto` do Node (`randomUUID` e o `timingSafeEqual` do `Code`, invariante 3). Três imports proibidos de propósito (domínio → application, domínio → `zod`, application → infra por caminho relativo) fizeram o teste falhar.
- [x] **3.7. Fronteira entre `users` e `auth`**: cada módulo expõe a API pública no `index.ts`, e o outro passa a usar só ela (ver o mapa de módulos). Ligar no teste de arquitetura a regra "módulo só importa outro pelo `index.ts`".
  - `users` expõe: conferir credenciais, buscar usuário por e-mail, marcar e-mail como verificado.
  - `auth` expõe: abrir sessão, revogar todas as sessões, criar código de segurança.
  - Segurança: é o item mais delicado desta fase. A conferência de credenciais leva junto o `dummyHash` (invariante 1); a troca de senha continua revogando todas as sessões (invariante 4). O `SecurityInvariants.spec.ts` tem que passar sem alteração nas asserções.
  - Feito: `IUsersApi` (`UsersApi.ts`: `verifyCredentials`, `findByEmail`, que devolvem só `{ id, email, emailVerified }`) e `IAuthApi` (`AuthApi.ts`: `openSession`, `revokeAllSessions`, `sendSecurityCode`, `sendSecurityCodeInBackground`, `verifySecurityCode`), exportadas pelo `index.ts` de cada módulo. A `UsersApi` não depende de outro módulo: o `Container` a cria primeiro, o `AuthModule` a recebe e expõe a `IAuthApi`, que o `UsersModule` recebe. Assim não há ciclo na montagem.
  - A conferência de credenciais (`UserCredentialsVerifyUseCase`, com o `dummyHash`) foi para o `users`. As rotas `/me` e `/users/password-reset` passaram para o `UserController` (o mapa já dava a troca de senha ao `users`); a rota continua atrás do `AuthMiddleware.passwordReset`.
  - Adiantados de outros itens: `SecurityCodeVerifier` (do 4.1; a lógica repetida nos dois casos de uso), `SecurityCodeSender` com a porta `IVerificationCodeSender` (do 5.2) e a identidade no lugar da entidade com o hash (5.3). O `Fields` foi para `shared/infra/http/schemas` com os campos genéricos; `username` e `newPassword` ficaram no `UserFields` do `users`.
  - Verificação: `tests/architecture/ModuleRules.spec.ts` (import direto de outro módulo, por alias ou caminho relativo, faz o teste falhar). Mutações: sem `dummyHash`, troca de senha sem revogar, sem limite de tentativas, código não consumido no sucesso e envio em segundo plano trocado por espera; cada uma derrubou testes. O `SecurityInvariants.spec.ts` não mudou. Só a asserção `toBeInstanceOf(User)` do `UserCreateSecurityCodeUseCase.spec.ts` mudou, porque o retorno agora é a identidade (o teste confere que o hash não vaza).
- [x] **3.8. Rotas por módulo**: cada módulo registra as próprias rotas (hoje todas estão em `PublicRoutes`/`PrivateRoutes`), e o `Container` só junta os módulos. `Router/` → `routes/`.
  - Segurança: os rate limits continuam registrados antes das rotas, e cada rota privada continua atrás do `AuthMiddleware` certo (`access` ou `password-reset`) (invariantes 4 e 8). Conferir com o `HttpServer.spec.ts` e o `SecurityInvariants.spec.ts`.
  - Feito: interface `IHttpRoutes` no shared; `AuthRoutes` e `UserRoutes` em `infra/http/routes/` de cada módulo; o `HttpServer` recebe a lista e não conhece os módulos. O `Router/` foi removido. O `ExpiredDataCleaner` passou a ser montado pelo `AuthModule`; o `Container` só junta os módulos. O `SecurityInvariants.spec.ts` foi para `tests/integration/`, sem mudanças.
  - O `HttpServer` cria **um** `RateLimits` e o passa a todos os módulos. Um por módulo separaria os contadores: `/codes/email-verify` (users) e `/codes/password-reset` (auth) deixariam de dividir o limite por e-mail. Novo teste `tests/integration/RouteRateLimits.spec.ts` confere o limite de cada rota sensível no app montado; antes, tirar o `rateLimits.login` da rota não derrubava nenhum teste.
  - Regra nova no teste de arquitetura: o shared não importa módulos, o composition root nem as pastas antigas.

---

## Fase 4: modelo de domínio (DDD tático)

- [x] **4.1. Agregado Código de segurança** (`auth`; antes 2.4, 2.10 e 2.11)
  Hoje o `Code` é quase só dados, e as ~25 linhas de busca, incremento de tentativas, comparação e limpeza se repetem no `UserEmailVerifyUseCase` e no `UserCreatePasswordResetTokenUseCase`. A validade de 10 minutos também aparece em mais de um lugar.
  - Correção: o `SecurityCode` cria o código com a validade e o tipo, sabe se expirou, se atingiu o limite de tentativas e se o valor confere. Um serviço de aplicação `SecurityCodeVerifier.verify(email, code, type)` orquestra, e os dois casos de uso passam a usá-lo.
  - O `SecurityCodeVerifier.verify(userId, code, type)` já foi criado no 3.7; falta o comportamento no agregado.
  - Feito: `Code` virou `SecurityCode` (e `ISecurityCodeRepository`, `SecurityCodeRepositoryPrisma`, `SecurityCodeRepositoryFake`); a tabela não mudou. O agregado tem `create` (validade em `VALIDITY_MINUTES`), `isFor`, `isExpired`, `accepts` (tempo constante + validade) e `isLastAttempt`, com campos `readonly`. O `SecurityCodeVerifier` só orquestra; o incremento atômico continua no repositório, antes da comparação. Mutações (aceitar expirado, limite errado, nunca apagar no limite, tipo trocado, validade em horas) derrubaram testes.
  - Segurança: é o trecho mais sensível do projeto (invariante 3). O incremento de tentativas continua **atômico no banco e antes da comparação** (a entidade decide a regra, o repositório garante a atomicidade); comparação em tempo constante; `deleteAll` no limite e no sucesso; mesma mensagem em todos os caminhos. Os testes atuais dos dois casos de uso devem passar sem alteração.
- [x] **4.2. Agregado Sessão** (`auth`; antes 2.10 e 2.11)
  Os `Token` são linhas soltas; as regras (uso único do refresh, revogação da sessão, revogação geral, validades de 7 dias e 10 minutos, `maxAge` do cookie) ficam espalhadas no `SessionTokenIssuer`, no `RefreshTokenCookie` e nos casos de uso.
  - Correção: uma `TokenPolicy` com as validades, usada pelo emissor e pelo cookie; entidade com comportamento (`revoke`, tipo conferido) e nomes do glossário. Decisão pendente: chamar o agregado de `Session` (com os tokens dentro) ou manter `Token`. A tabela não precisa mudar.
  - Segurança: `consume` e `banAll` continuam operações atômicas do repositório (invariante 4). As validades atuais não mudam.
  - Decisão: manter a entidade `Token`. Cada linha da tabela é um token emitido, e `consume`, `banSession` e `banAll` são atômicos por linha no banco; um agregado `Session` com os tokens dentro obrigaria a carregar e salvar a sessão inteira, e o `consume` atômico ficaria mais difícil de garantir. A Sessão continua sendo o conceito do glossário (`session_id`).
  - Feito: `domain/policies/TokenPolicy.ts` (7 dias do refresh, 10 minutos da redefinição), usada pelo `SessionTokenIssuer`, pelo `UserCreatePasswordResetTokenUseCase` e pelo `RefreshTokenCookie` (`maxAge`). `Token` com campos `readonly`, `isRevoked()` e `belongsTo(userId, sessionId)`. O `AuthMiddleware` e o refresh conferem o dono do registro (a observação "JWT sem vínculo com o dono" abaixo). No refresh, um id desconhecido segue o caminho de antes (`consume` falha e revoga tudo). Testes novos simulam o `JWT_SECRET` vazado; o `Max-Age` do cookie passou a ser testado. Mutações (token revogado aceito, sem vínculo no middleware e no refresh, validades erradas) derrubaram testes.
- [x] **4.3. Agregado Usuário** (`users`; antes 2.10)
  Todos os campos do `User` são públicos e mutáveis; o `UserUpdateUseCase` altera a entidade campo a campo e a passa ao repositório como se fosse o DTO.
  - Correção: `User.updateProfile(input)`, `User.verifyEmail()`, `User.changePassword(hash)`, campos `readonly` onde fizer sentido. Opcional: um value object `PasswordHash` para o compilador barrar a troca com a senha em texto (complemento do item 1.2).
  - Feito: `User` imutável (todos os campos `readonly`), com `updateProfile` (devolve uma instância nova e só copia os campos de perfil: um campo extra no input, como `password`, é ignorado) e `isEmailVerified` (usado pela `UsersApi`). O `UserUpdateUseCase` não altera mais a entidade campo a campo.
  - Decisão (segurança): sem `save(user)` gravando o usuário inteiro. A senha e a verificação de e-mail continuam sendo gravadas pelo repositório campo a campo (`changePassword`, `emailVerify`): regravar o usuário inteiro abriria um *lost update*, em que uma edição de perfil concorrente desfaria uma troca de senha. Por isso não foram criados `verifyEmail()`/`changePassword()` na entidade (ficariam sem uso). O `PasswordHash` (opcional) não foi feito.
  - O fake deixou de criar objetos comuns com spread (perdiam os métodos). Mutações (mass assignment, todo e-mail verificado, username ignorado) derrubaram testes.
- [x] **4.4. Mappers e repositórios por agregado** (antes 2.9)
  - O mapeamento linha → `User` aparece 6 vezes: extrair `UserMapper.toDomain/toPersistence` (e os mappers de `SecurityCode` e da sessão);
  - `findFirst` em campos únicos → `findUnique`;
  - `create` grava com `...user` / `...code`: um campo novo na entidade iria para o banco sem ninguém decidir. Mapear os campos explicitamente.
  - O mesmo para `UserController.create`, que repassa `...request.body` ao caso de uso (o Zod remove campos extras hoje, mas o mapeamento explícito não depende disso).
  - Feito: `UserMapper`, `SecurityCodeMapper` e `TokenMapper` em `infra/persistence/` de cada módulo, campo a campo; o tipo de retorno é a linha do Prisma, então um campo esquecido não compila. `findUnique` em `users` (id, email, username), `codes.id` e `tokens.id`; o `findByUserId` dos códigos continua com `findFirst` (`user_id` não é único). `create` grava com os campos explícitos; o `UserController.create` monta o DTO campo a campo.
  - Verificação: script temporário contra o Postgres de desenvolvimento (criar, buscar pelos três campos, atualizar perfil, trocar senha, verificar e-mail, códigos com incremento atômico, tokens com consume e banAll, exclusão em cascata), e `findUnique` com `undefined` lançando erro em vez de devolver uma linha.
- [x] **4.5. Eventos de domínio** — *avaliar quando surgir a necessidade*
  Ex.: `UserRegistered` disparando o envio do código de verificação, para o `users` não chamar o `auth` direto. Só vale a pena com mais de um interessado no mesmo evento; até lá, a chamada pela API pública basta.
  - Segurança: se for adotado, o envio de código nas rotas públicas continua sem esperar o SMTP (invariante 2).
  - Avaliado (não adotado por enquanto): há um único interessado (o cadastro dispara o envio do código), atendido pela `IAuthApi.sendSecurityCode`. Um barramento de eventos acrescentaria indireção e esconderia a ordem que o invariante 2 exige. Rever quando um segundo módulo precisar reagir ao mesmo fato (ex.: `UserRegistered`).

---

## Fase 5: aplicação e infraestrutura

- [x] **5.1. `env` global importado dentro da infra** (antes 2.3; `JWTTokenManager`, `Nodemailer`, `HmacCodeHasher`, `Prisma`, `HttpServer`)
  As classes leem `env` direto; o `HttpServer.spec.ts` precisa **alterar** o `env` global para testar. O `env.ts` também repete cada variável à mão.
  - Correção: cada classe recebe sua configuração no construtor (ex.: `new JWTTokenManager({ secret, issuer, audience, expiresIn })`), montada no composition root. O `env.ts` passa a validar `process.env` direto, e o resultado é congelado (`Object.freeze`).
  - Segurança: a validação do `.env` continua bloqueando a subida (invariante 10). Segredos não podem ganhar valor padrão.
  - Feito: `JWTTokenManager`, `HmacCodeHasher`, `Nodemailer`, `Prisma.createClient` e `HttpServer` recebem a configuração no construtor (um `Pick` do tipo do `.env`); o `Services` e o `main.ts` montam com o `env`. O `env.ts` passa o `process.env` direto ao validador e congela o resultado. As conversões que ele fazia (porta padrão 3000, `LOGGER`/`MAIL_TLS` só com 'true', `JWT_EXPIRES_IN` padrão 1h) foram para o schema, com um teste para cada caso, conferidos contra o código antigo. Nenhum segredo ganhou valor padrão. O `HttpServer.spec.ts` passa a configuração em vez de alterar o `env` global.
  - Regra nova no teste de arquitetura: só o composition root e os scripts importam o `env`.
  - Verificação: com `APP_SECRET` curto e `JWT_SECRET` vazio, `node dist/main.js` sai com código 1 e lista os dois campos; com o `.env` válido, o servidor sobe e responde.
- [x] **5.2. Fluxo nos controllers** (antes 2.5; `UserController.create`, `emailVerifySendCode`, `AuthController.createPasswordResetCode`, `me`, `logout`, `logoutAllDevices`)
  Os controllers orquestram "criar usuário + gerar código + enviar e-mail" e chamam repositórios direto (`me`, `logout`). O controller deveria só traduzir HTTP ↔ caso de uso (SRP).
  - Correção:
    - `RegisterUserUseCase` (criar + código + e-mail) e `SendSecurityCodeUseCase` (gerar + enviar), usando a porta `IVerificationCodeSender` implementada pelo `VerificationCodeMail`;
    - `LogoutUseCase`, `LogoutAllDevicesUseCase`, e o `me` usando o `UserFindByIdUseCase` (hoje sem uso).
  - Segurança: o envio nas rotas públicas continua **sem esperar** o SMTP, e a resposta continua igual com ou sem usuário (invariantes 1 e 2).
  - Feito: o `SecurityCodeSender`, a porta `IVerificationCodeSender` e o `/me` com o `UserFindByIdUseCase` vieram no 3.7. Agora: `UserRegisterUseCase` (cria e envia o código), `UserLogoutUseCase` e `UserLogoutAllDevicesUseCase`. Nenhum controller usa repositório. Mutações (logout sem revogar, cadastro sem código) derrubaram testes.
  - A falha do SMTP no cadastro continua igual (ver observações): resolver muda o comportamento da rota e fica para decisão.
- [x] **5.3. Caso de uso devolvendo a entidade com o hash** (antes 2.6; `UserCreateSecurityCodeUseCase`)
  Devolve `{ code, user }` com o `User` inteiro (hash da senha incluído) para o controller, que só usa o e-mail.
  - Correção: devolver só o necessário (`{ code, email }`), ou nada, depois do item 5.2.
  - Feito no 3.7: devolve `{ code, user }` com a identidade (`UserIdentityDTO`: id, e-mail e se está verificado), sem perfil nem hash. O `UserCreateSecurityCodeUseCase.spec.ts` confere o formato.
- [x] **5.4. Logger concreto usado em todo lugar** (antes 2.7 e 3.1; `src/Logger.ts`)
  `HttpErrorHandler`, `ExpiredDataCleaner` e `VerificationCodeMail` criam `new Logger()` como padrão e tipam com `Pick<Logger, ...>`.
  - Correção: porta `ILogger` no shared kernel; `FileLogger` na infra; injetado pelo composition root.
  - Segurança: manter o escape de valores do cliente e a stack só nos erros (invariante 6).
  - Feito: porta `ILogger` (com o `TLogContext`) em `shared/application/ports`; o `Logger` virou `FileLogger implements ILogger`. `HttpErrorHandler`, `HttpServer`, `VerificationCodeMail` e `ExpiredDataCleaner` recebem o logger obrigatório pelo construtor (sem `new Logger()` como padrão). O `Services` cria o `FileLogger`; o `Container` o expõe para o `main.ts`. Nos testes, o `LoggerFake` silencioso substitui os `spyOn` no protótipo. O `FileLogger.spec.ts` (escape e stack) não mudou além do nome. No app real, um 401 gravou a linha de WARN no arquivo do dia.
- [x] **5.5. Tipo `TRequest` próprio no lugar do Fastify** (antes 2.8; `HttpServer.ts`, controllers, middleware)
  `TRequest` duplica parte do `FastifyRequest` e obriga `request.auth!` nos controllers.
  - Correção: *module augmentation* (`declare module 'fastify' { interface FastifyRequest { auth?: TAuth } }`) e um helper `requireAuth(request)` que lança 401 se faltar.
  - Feito: `shared/infra/http/RequestAuth.ts` com o tipo `TRequestAuth`, a *module augmentation* e `RequestAuth.require(request)` (401 se faltar). O `TRequest` virou um alias do `FastifyRequest` (body, params e query por rota). Os `request.auth!` saíram dos controllers; o `UserPolicy` já falhava do lado seguro (403 sem identidade) e ficou igual.
  - Decisão (pendência do 3.2): a identidade da requisição fica no shared, porque todos os módulos a usam (políticas, controllers e o log do `HttpErrorHandler`); quem a preenche continua sendo o `AuthMiddleware` do `auth`.
- [x] **5.6. `Validator.parseError` decide pelo nome da subclasse** (antes 2.12; validador do `.env`)
  `this.constructor.name === 'EnvFileValidator'` fere o OCP/LSP (a base conhece a filha, e o nome some com minificação).
  - Correção: a mensagem vira parâmetro (ou método sobrescrito).
  - Feito: `parseError(error, message = 'Invalid input')`; o `EnvFileValidator` passa a própria mensagem (o mesmo texto de antes). Teste novo confere a mensagem; sem o parâmetro, ele falha.

---

## Fase 6: limpeza

- [x] **6.1. Código sem uso** (antes 4.1): `UserListUseCase` (e `IUserRepository.list`, cujo fake usa `new RegExp(search)` com texto do usuário), `PrimitiveValidator`/`IPrimitiveValidator`, `ErrorSchema`, `UserResource.collection`, `UserPolicy.create` e `UserPolicy.changePassword`, `IRandomCode.number`, `Nodemailer.verify`. O `UserFindByIdUseCase` passa a ser usado no item 5.2.
  - Segurança: se o `list` voltar a ser usado, a busca precisa de paginação, limite e rota autenticada.
  - Feito: removidos `UserListUseCase` e `IUserRepository.list` (com a busca por `RegExp` do fake), `PrimitiveValidator`/`IPrimitiveValidator`, `ErrorSchema`, `UserResource.collection`, `UserPolicy.create` (sempre `true`, chamado no cadastro sem proteger nada) e `UserPolicy.changePassword`, `IRandomCode.number` e `Nodemailer.verify`. Com isso `src/app`, `src/domain` e `src/infra` deixaram de existir, e os aliases `#app`, `#domain` e `#infra` saíram do `package.json` e dos tsconfigs.
- [x] **6.2. Nomes** (antes 4.2): `createJwtSecret` dentro do `create_app_secret.ts`; `Code.expires_in` guarda uma data de expiração (renomear para `expires_at` exige migration; o projeto é uma base, então dá para juntar de novo na migration inicial).
  - Feito: `codes.expires_in` virou `expires_at` com uma migration nova (`RENAME COLUMN`, escrita à mão: o Prisma geraria DROP + ADD e perderia os dados). Não refiz a migration inicial, porque isso exigiria resetar o banco de desenvolvimento; juntar as migrations continua como ideia em aberto. Conferido no Postgres: `migrate deploy` aplicou, `migrate diff` sem diferenças, e criar/buscar/apagar expirados funcionou. O `createJwtSecret` do `create_app_secret.ts` sai no 6.3.
- [x] **6.3. Scripts de segredo duplicados** (antes 4.3; `create_app_secret.ts`, `create_jwt_secret.ts`): uma função comum para gravar uma chave no `.env`.
  - Feito: classe `src/scripts/EnvFile.ts` (`set`, `setIfEmpty`, `save`, `randomSecret`); os dois scripts a usam, e o nome errado `createJwtSecret` sumiu. A busca da chave passou a ser ancorada (`^CHAVE=`): com a regex antiga, `OLD_APP_SECRET=...` era alterado no lugar de `APP_SECRET`. Rodados numa pasta temporária (não no `.env` real), com o resultado conferido.
- [x] **6.4. Textos do Swagger desatualizados** (antes 4.4): "código de 6 dígitos" (é alfanumérico), "válido por 1 hora" (depende do `JWT_EXPIRES_IN`), "Autentication"; respostas de erro (4xx) não documentadas.
  - Feito: textos corrigidos (código alfanumérico de 6 caracteres, validade pelo `JWT_EXPIRES_IN`, `Authentication`, erros de digitação). Respostas 4xx documentadas com `ErrorResponses.of(...)` (`shared/infra/http/schemas`), com o mesmo corpo que o `HttpErrorHandler` envia. Como o serializer valida a resposta pelo schema, um schema de erro incompatível transformaria o erro em 500: uma mutação nesse sentido derrubou 17 testes. O `HttpServer.spec.ts` confere as respostas e a tag do `/login` no OpenAPI.
.
  - Feito: `FORMAT = /^\d{5}-\d{3}$/`. Testes novos (`12345-1234`, `12345123`): sem o limite de 9 caracteres, a regex nova continua recusando e a antiga deixa passar.
- [x] **6.6. Template do e-mail lido do disco a cada envio** (antes 4.6; `VerificationCodeMail`): carregar uma vez.
  - Segurança: hoje só entram no HTML o código (gerado pelo servidor) e o assunto (fixo). Se um dia entrar dado do usuário (ex.: nome), ele precisa ser escapado.
  - Feito: o template é lido uma vez, no construtor (na montagem): sem o arquivo, o servidor não sobe (conferido no build: sai com ENOENT e código 1). Os valores inseridos passaram a ser escapados para HTML, o que não muda a saída de hoje; um teste confere o escape, e tirá-lo derruba o teste.

---

## Observações de segurança fora do escopo do refactor

Encontradas durante a revisão. Não entram nos itens acima porque mudam comportamento; ficam para decisão.

- **Cadastro revela e-mails e usernames existentes**: `POST /users` responde `This email has already been taken.` (409). É uma enumeração de usuários, limitada pelo rate limit de 10 cadastros por hora por IP. Alternativa: responder sempre igual e avisar por e-mail o usuário já cadastrado. É uma troca de usabilidade por privacidade.
- **(Resolvido)** **Falha no SMTP no cadastro**: o `UserRegisterUseCase` esperava o envio do e-mail; se o SMTP falhar, o usuário fica criado e o cliente recebe 500. Não é falha de segurança (o código pode ser reenviado), mas a resposta é enganosa. Decidido: o código é enviado em segundo plano e a rota responde 201; uma falha no SMTP vai para o log, e o código pode ser reenviado por `/codes/email-verify`. Coberto por `tests/integration/Register.spec.ts`.
- **Rate limits em memória**: já documentado no `RateLimits.ts`; com mais de uma instância é preciso um store compartilhado (Redis).
- **(Resolvido no 4.2)** **JWT sem vínculo com o dono do token no banco**: o `AuthMiddleware` confere se o token existe e não foi revogado, mas não se o `userId` do JWT é o dono do registro. Só importa se o `JWT_SECRET` vazar (aí o sistema já está comprometido). Pode entrar no item 4.2.
