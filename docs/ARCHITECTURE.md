# Arquitetura

## Princípios (DDD)

O projeto é uma base para projetos grandes e tem que respeitar o DDD. Estes princípios valem para todo código novo.

1. **Módulos por conceito de negócio**, não por tipo de peça. Cada módulo tem as próprias camadas (`domain`, `application`, `infra`). Uma funcionalidade nova entra como um módulo novo; nenhum arquivo central cresce com ela.
2. **Regra de dependência**: `domain` não importa nada de `application`, `infra` nem de bibliotecas externas (só o `crypto` do Node); `application` não importa `infra`. Só o composition root (`src/main/` e os `*Module.ts`/`*Api.ts` de cada módulo) conhece as implementações.
3. **Fronteira entre módulos**: um módulo só usa outro pela **API pública** dele (o `index.ts`: a classe de montagem, a `I<Módulo>Api` e os tipos de saída). Nunca pelo repositório, pela entidade ou pela infra de outro módulo. Entre módulos, entidades são referenciadas pelo id.
4. **Agregados** guardam as próprias regras (entidades com comportamento, não só dados). Os casos de uso orquestram: buscam o agregado, chamam o método dele e salvam. Um repositório por agregado.
5. **Value objects** para conceitos com regra de formato ou de igualdade (`Email`, `Password`, `Cellphone`, `Zipcode`), imutáveis e validados na criação.
6. **Linguagem ubíqua**: os nomes no código seguem o glossário abaixo. Um conceito novo entra no glossário antes de entrar no código.
7. **Shared kernel mínimo** (`src/shared/`): só o que todos os módulos precisam (erros base, `Email`, porta de log, configuração, servidor HTTP, cliente do banco). Regra de negócio de um módulo não vai para o shared.
8. **Testes de arquitetura** garantem as regras 2 e 3: um teste que lê os imports e falha se uma camada ou um módulo atravessar a fronteira.

## Estrutura de pastas

```
src/
  main.ts                 # sobe o servidor: env -> Prisma -> Container -> HttpServer
  main/                   # composition root: escolhe as implementações e monta os módulos
    Container.ts          # monta os módulos, na ordem das dependências entre eles
    Repositories.ts       # IRepositories + implementação Prisma
    Services.ts           # IServices + implementações (hasher, JWT, e-mail, logger)
  shared/                 # shared kernel: só o que todos os módulos usam
    domain/               # AppError e subclasses, value objects comuns (Email)
    application/ports/    # portas comuns (ILogger, IMail)
    infra/                # config (env e validação), database (Prisma, schema, migrations),
                          # http (HttpServer, RateLimits, RequestAuth, erros, campos), logging, mail
  modules/<módulo>/       # um contexto de negócio (ver abaixo)
  scripts/                # scripts do npm (segredos, db:reset, make:module, copy_html)
tests/
  architecture/           # testes que leem os imports e barram quebras de camada e de módulo
  fakes/                  # repositórios, logger e mail falsos
  helpers/                # TestServices, TestApis
  integration/            # ponta a ponta com o Container (invariantes, rate limits, cadastro)
```

### Um módulo

As pastas têm sempre estes nomes e lugares. Cada módulo cria só as que usa, mesmo que fiquem com um arquivo só; o `npm run make:module -- <módulo>` já cria as mais comuns.

```
modules/<módulo>/
  index.ts                # API pública: o que outros módulos podem importar
  <Módulo>Module.ts       # monta casos de uso, controller e rotas do módulo
  <Módulo>Api.ts          # (se outros módulos usarem este) interface I<Módulo>Api + implementação
  domain/
    entities/             # agregados e entidades, com as regras
    value-objects/        # conceitos com regra de formato (Cellphone, Zipcode)
    repositories/         # interfaces dos repositórios (um por agregado)
    policies/             # regras de domínio que não são de uma entidade (ex.: TokenPolicy)
  application/
    use-cases/            # um caso de uso por arquivo, com execute()
    services/             # lógica de aplicação reaproveitada por mais de um caso de uso
    dtos/                 # entrada e saída dos casos de uso e da API pública
    ports/                # interfaces de serviços técnicos (hasher, tokens, envio de e-mail)
  infra/
    http/                 # controllers, routes, schemas (Zod), presenters, policies, middlewares, cookies
    persistence/          # <Entidade>RepositoryPrisma e <Entidade>Mapper
    crypto/, jwt/, mail/, jobs/   # implementações das portas e tarefas periódicas
```

**Onde fica cada coisa:**
- Usado por um módulo só: dentro dele, mesmo que pareça genérico. Vai para o `shared` quando um segundo módulo precisar (ex.: o `BcryptHasher`, se surgir outra entidade com senha).
- Regra de negócio nunca vai para o `shared`.
- Uma porta (interface) fica em `application/ports` do módulo que a usa; a implementação, em `infra`. Quem escolhe a implementação é o `src/main/Services.ts` (ou o `Repositories.ts`, para repositórios).

## Regras

### Garantidas por teste

Quebrar uma destas faz o `npm test` falhar (`tests/architecture`):

1. `domain` não importa `application`, `infra` nem pacotes (só o `crypto` do Node). `application` não importa `infra`. (`LayerRules.spec.ts`)
2. Um módulo só importa outro pelo `index.ts` dele. (`ModuleRules.spec.ts`)
3. O `shared` não importa módulos nem o `src/main`. (`ModuleRules.spec.ts`)
4. Só o `src/main.ts`, o `src/main/` e os `src/scripts/` importam o `env`. (`ModuleRules.spec.ts`)

Os invariantes de segurança (`docs/SECURITY.md`) são cobertos por `tests/integration/SecurityInvariants.spec.ts`.

### Por disciplina

Nenhum teste barra estas; vale conferir na revisão:

1. **Classes, não funções exportadas**, para montagem, helpers e serviços. Arquivos pequenos: dividir quando crescerem.
2. **Configuração pelo construtor**: a classe recebe um `Pick` do tipo do `.env` (ex.: `JWTTokenManager`, `HttpServer`) ou o valor (ex.: `HmacCodeHasher`), e nunca importa o `env`.
3. **Montagem só no `src/main`, nos `*Module.ts` e nos `*Api.ts`**: casos de uso, serviços e controllers recebem as dependências no construtor; nenhum deles faz `new` de repositório, de serviço técnico ou de outro caso de uso.
4. **Entre módulos, só DTOs**: a API pública devolve tipos de saída (ex.: `UserIdentityDTO`), nunca a entidade (que tem o hash da senha).
5. **Entidades e value objects imutáveis**: campos públicos `readonly`; os métodos que alteram devolvem uma instância nova.
6. **Mapper campo a campo** entre a linha do banco e a entidade, sem espalhar objetos (`...row`): um campo novo só vai para o banco, ou vem dele, se alguém decidir no mapper.
7. **`findUnique` quando o campo é único** no schema.
8. **Rotas privadas por padrão**: rota nova entra no grupo com `authMiddleware.defaultLogin`. Uma rota pública que confere senha ou código, ou que envia e-mail, ganha um limite próprio do `RateLimits`, além do global. O `RateLimits` é um só para todos os módulos: rotas com o mesmo limite dividem o contador.
9. **Autorização antes do caso de uso**: o controller chama a policy (ex.: `UserPolicy.update`) antes de executar.
10. **Toda rota declara o schema da resposta** (Zod): só os campos declarados saem, e a entidade passa por um presenter (ex.: `UserResource`).
11. **Mudança no schema do banco tem migration própria** (`npm run migrate:dev`); migrations aplicadas não são editadas.

## Convenções de nomes

| O quê | Padrão | Exemplo |
|---|---|---|
| Módulo (pasta) | plural, minúsculas, hífen | `users`, `purchase-orders` |
| Entidade | singular, PascalCase | `User`, `SecurityCode` |
| Interface | prefixo `I` | `IUserRepository`, `IAuthApi` |
| Tipo | prefixo `T` | `TCodeType`, `TUserIdParams` |
| DTO | sufixo `DTO`, sem `T` | `UserIdentityDTO` |
| Caso de uso | `<Entidade><Ação>UseCase` | `UserRegisterUseCase` |
| Repositório | `I<Entidade>Repository` / `<Entidade>RepositoryPrisma` | `ITokenRepository` / `TokenRepositoryPrisma` |
| HTTP | `<Entidade>Controller`, `<Entidade>Routes`, `<Entidade>Schemas`, `<Entidade>Resource`, `<Entidade>Policy` | `UserController` |
| Teste | `<Arquivo>.spec.ts` ao lado do arquivo; fakes em `tests/fakes` | `User.spec.ts` |

## Nova funcionalidade, passo a passo

1. `npm run make:module -- <módulo>` (ou só um caso de uso novo, se o conceito já tem módulo).
2. Termos novos no glossário abaixo.
3. Model no `schema.prisma` e `npm run migrate:dev`.
4. Entidade, value objects e interface do repositório (`domain`); `RepositoryPrisma` e `Mapper` (`infra/persistence`), registrados no `src/main/Repositories.ts`, e o fake em `tests/fakes`.
5. Casos de uso (`application`), montados no `<Módulo>Module.ts`.
6. Schemas, controller, presenter, policy e rotas (`infra/http`), seguindo as regras acima.
7. Testes: unitários ao lado dos arquivos e, se a funcionalidade toca segurança, de integração em `tests/integration`.

## Glossário e módulos

### Linguagem ubíqua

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

Conferir as credenciais é uma operação da API pública do `users`: a defesa de tempo do login (comparar com o `dummyHash` quando o usuário não existe, invariante 1 de `docs/SECURITY.md`) fica junto com o hash da senha.

## Decisões de arquitetura

- **Eventos de domínio**: não adotados por enquanto. Há um único interessado (o cadastro dispara o envio do código), atendido pela `IAuthApi`. Um barramento de eventos acrescentaria indireção e esconderia a ordem que o invariante 2 de `docs/SECURITY.md` exige. Rever quando um segundo módulo precisar reagir ao mesmo fato (ex.: `UserRegistered`).
- **Senha e verificação de e-mail gravadas campo a campo** (`changePassword`, `emailVerify`), sem `save(user)` regravando o usuário inteiro: uma edição de perfil concorrente desfaria uma troca de senha (*lost update*).
- **Mesma estrutura de pastas em todo módulo**, mesmo com pastas de um arquivo só: a previsibilidade vale mais que as pastas a mais.
