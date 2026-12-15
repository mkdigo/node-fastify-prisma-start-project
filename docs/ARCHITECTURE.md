# Arquitetura

## Princípios (DDD)

O projeto é uma base para projetos grandes e tem que respeitar o DDD. Estes princípios valem para todo código novo.

1. **Módulos por conceito de negócio**, não por tipo de peça. Cada módulo tem as próprias camadas (`domain`, `application`, `infra`). Uma funcionalidade nova entra como um módulo novo; nenhum arquivo central cresce com ela.
2. **Regra de dependência**: `domain` não importa nada de `application`, `infra` nem de bibliotecas externas (só o `crypto` do Node); `application` não importa `infra`. Só o composition root (`src/main/` e o arquivo de montagem de cada módulo) conhece as implementações.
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

Conferir as credenciais é uma operação da API pública do `users`: a defesa de tempo do login (comparar com o `dummyHash` quando o usuário não existe, invariante 1 de `docs/SECURITY.md`) fica junto com o hash da senha.

Para criar um módulo novo com essa estrutura: `npm run make:module -- <módulo>` (ver README).

## Decisões de arquitetura

- **Eventos de domínio**: não adotados por enquanto. Há um único interessado (o cadastro dispara o envio do código), atendido pela `IAuthApi`. Um barramento de eventos acrescentaria indireção e esconderia a ordem que o invariante 2 de `docs/SECURITY.md` exige. Rever quando um segundo módulo precisar reagir ao mesmo fato (ex.: `UserRegistered`).
- **Senha e verificação de e-mail gravadas campo a campo** (`changePassword`, `emailVerify`), sem `save(user)` regravando o usuário inteiro: uma edição de perfil concorrente desfaria uma troca de senha (*lost update*).
- **Estrutura de pastas igual em todo módulo**, mesmo com pastas de um arquivo só: a previsibilidade vale mais que as pastas a mais.
