# Segurança

Regra principal: **nenhuma mudança pode enfraquecer a segurança.** Se uma funcionalidade ou refatoração entrar em conflito com algum invariante abaixo, o invariante vence e a mudança é revista.

Os invariantes são cobertos por `tests/integration/SecurityInvariants.spec.ts` e pelos testes de cada peça. Uma mudança que precise alterar as asserções desse arquivo deve ser discutida antes.

## Invariantes (não podem mudar)

Todo código novo deve manter estes comportamentos.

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

## Decisões em aberto

Pontos conhecidos que mudam comportamento e ficam para decisão:

- **Cadastro revela e-mails e usernames existentes**: `POST /users` responde `This email has already been taken.` (409). É uma enumeração de usuários, limitada pelo rate limit de 10 cadastros por hora por IP. Alternativa: responder sempre igual e avisar por e-mail o usuário já cadastrado. É uma troca de usabilidade por privacidade.
- **Rate limits em memória**: documentado no `RateLimits.ts`; com mais de uma instância é preciso um store compartilhado (Redis).
- **`overrides` de `glob`/`minimatch` no `package.json`**: corrigem vulnerabilidades moderadas só nos pacotes do jest (desenvolvimento). Remover quando o jest passar a usar um `glob` corrigido (conferir com `npm audit`).
