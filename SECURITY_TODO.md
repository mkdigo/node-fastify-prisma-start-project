# Melhorias pendentes: próximos passos

A auditoria de segurança de 11/12/2026 (20 itens) foi concluída. Os detalhes de cada correção estão nos commits `513b1d1` a `9543712` (`git log 513b1d1^..9543712`).

Esta lista reúne o que ficou de fora da auditoria.

Como trabalhamos:
- Um item por vez.
- Para cada item: apresentar o plano, aplicar as alterações, verificar e fazer um commit separado.
- Não fazer refactors fora do escopo do item.
- Marque com `[x]` antes do commit, no mesmo commit.

A ordem considera o risco e as dependências entre os itens. O item 7 fica por último porque os itens anteriores podem criar migrations.

---

## 🟠 Segurança

- [x] **1. Containers de dev expostos na rede** (`docker-compose.yml`)
  Já resolvido: os containers tinham sido recriados com as portas em `127.0.0.1` (conferido com `docker inspect` e `netstat`).
  O compose já publica o Postgres e o PgAdmin só em `127.0.0.1`, mas os containers em execução foram criados antes dessa mudança e continuam em `0.0.0.0`.
  - Correção: recriar os containers com `docker compose up -d`. Os dados ficam no volume `.docker/db` e não são perdidos.
  - Verificação: `docker ps` mostra as portas em `127.0.0.1`, e a aplicação continua conectando ao banco.

- [x] **2. Limpeza da tabela `codes`** (`CodeRepositoryPrisma.ts`)
  Os códigos vencidos que não foram usados ficam na tabela para sempre, como acontecia com a `tokens` antes do item 19 da auditoria. A coluna `expires_in` guarda um timestamp em segundos.
  - Correção:
    - adicionar `deleteExpired()` ao `ICodeRepository`, implementado no Prisma e no fake;
    - avaliar se vale um índice em `expires_in`;
    - fazer a limpeza periódica dos códigos rodar junto com a dos tokens, de um destes jeitos:
      - generalizar o `ExpiredTokenCleaner` para um limpador de dados expirados;
      - ou criar um segundo limpador no `HttpServer.run()`.
  - Verificação: testes do repositório fake e do limpador, e um código vencido apagado no banco de dev ao subir o servidor.

- [x] **3. Vulnerabilidades moderadas em dependências de desenvolvimento** (`package.json`)
  O `npm audit` aponta vulnerabilidades moderadas no `jest` e no `copyfiles` (via `glob`/`minimatch`). Elas não vão para produção.
  - `jest`: há correção disponível. Atualizar e rodar a suíte inteira.
  - `copyfiles`: sem correção. Ele só copia os templates `.html` no `build:html`. Trocar por um script Node curto (`fs.cpSync`) ou por um pacote mantido, e remover o `copyfiles`.
  - Verificação: `npm audit` sem esses avisos, `npm run build` gerando os templates em `dist`, e os testes passando.
  - Feito: `copyfiles` trocado por `src/scripts/copy_html.ts`, e `overrides` de `glob`/`minimatch` só nos pacotes do jest. Remover esses overrides quando o jest passar a usar um `glob` corrigido.

## 🟡 Qualidade

- [x] **4. Teste do Nodemailer envia e-mail real** (`Nodemailer.spec.ts`)
  O teste "should be able to send an email" envia pelo SMTP do `.env` (hoje o Mailtrap) a cada `npm test`. Sem rede, ou com o SMTP fora do ar, a suíte falha.
  - Correção: rodar esse teste só quando uma variável pedir (ex.: `MAIL_INTEGRATION_TEST=true`). Também tirar o `try/catch`, que hoje é desnecessário.
  - Verificação: `npm test` passa sem enviar e-mail, e o teste ainda envia quando a variável é definida.

- [x] **5. Título do Swagger fixo** (`HttpServer.ts`)
  O título e a descrição estão fixos como `'Powerlifting API'`. Correção: usar o `APP_NAME`.

- [x] **6. Dockerfile sem uso** (`.docker/builder/Dockerfile`)
  Nenhum compose nem script faz referência a ele. Correção: confirmar que não é usado e apagar.

## 🔵 Fechamento da base

- [x] **7. Juntar as migrations em uma inicial** (`src/infra/database/prisma/migrations`)
  Hoje são 3 migrations, e as duas últimas são ajustes da auditoria. Como o projeto é uma base, uma migration inicial única é mais limpa para os projetos futuros.
  - Correção: apagar as migrations e gerar uma nova `create_initial_tables` a partir do `schema.prisma` atual.
  - Atenção: exige resetar o banco de dev (`npm run db:reset` e depois `npm run migrate:dev`), o que apaga os dados locais.
  - Verificação: `prisma migrate status` limpo, os testes passando e o servidor subindo.
  - Feito sem reset: a nova migration foi marcada como aplicada no banco de dev com `prisma migrate resolve --applied`, e os dados foram mantidos. Outro banco que já tenha as migrations antigas aplicadas precisa do mesmo ajuste.
