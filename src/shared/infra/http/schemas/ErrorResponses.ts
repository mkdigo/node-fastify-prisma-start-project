import z from 'zod';

/** O corpo que o HttpErrorHandler envia em todo erro. */
const errorBody = z.object({
  message: z.string(),
  errors: z.record(z.string(), z.array(z.string())).optional(),
});

const descriptions = {
  400: 'Dados inválidos',
  401: 'Não autenticado ou credenciais inválidas',
  403: 'Sem permissão',
  404: 'Não encontrado',
  409: 'E-mail ou username já cadastrado',
  422: 'E-mail não verificado',
  429: 'Muitas requisições',
} as const;

type TErrorStatus = keyof typeof descriptions;

/** Respostas de erro para o Swagger, todas com o mesmo corpo. */
export class ErrorResponses {
  public static of<T extends TErrorStatus>(...statuses: T[]) {
    return Object.fromEntries(
      statuses.map((status) => [status, errorBody.describe(descriptions[status])]),
    ) as Record<T, ReturnType<typeof errorBody.describe>>;
  }
}
