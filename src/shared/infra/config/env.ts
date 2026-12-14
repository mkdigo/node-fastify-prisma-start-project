import { EnvFileValidator } from './EnvFileValidator.js';

/**
 * Configuração lida e validada uma vez: o servidor não sobe com .env
 * inválido. Congelada para ninguém alterá-la em tempo de execução.
 * Só o composition root (main.ts, src/main) e os scripts a importam; as
 * classes recebem a parte que usam pelo construtor.
 */
export const env = Object.freeze(new EnvFileValidator().execute(process.env));
