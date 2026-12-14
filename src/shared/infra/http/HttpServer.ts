import Fastify, {
  FastifyInstance,
  FastifyReply,
  HookHandlerDoneFunction,
} from 'fastify';
import cors from '@fastify/cors';
import fastifyCookie from '@fastify/cookie';
import fastifyHelmet from '@fastify/helmet';
import fastifyRateLimit from '@fastify/rate-limit';
import fastifySwagger from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
} from 'fastify-type-provider-zod';

import type { TEnvValidatorOutput } from '#shared/infra/config/IEnvFileValidator.js';
import { TooManyRequestsError } from '#shared/domain/errors/AppError.js';
import { HttpErrorHandler } from './errors/HttpErrorHandler.js';
import { ILogger } from '#shared/application/ports/ILogger.js';
import { IHttpRoutes } from './IHttpRoutes.js';
import { RateLimits } from './rate-limit/RateLimits.js';

export type TServer = FastifyInstance;

interface RequestConfig {
  Body?: any;
  Params?: any;
  Query?: any;
}

export type TRequest<T extends RequestConfig = any> = {
  ip: string;
  url: string;
  raw: {
    socket?: {
      destroyed: boolean;
    };
  };
  body: T['Body'] extends undefined ? any : T['Body'];
  params: T['Params'] extends undefined ? any : T['Params'];
  query: T['Query'] extends undefined ? any : T['Query'];
  auth?: {
    tokenId: string;
    sessionId: string;
    user: {
      id: string;
    };
  };
  headers: {
    authorization?: string;
  };
  cookies?: {
    refreshToken?: string;
  };
};

export type TReply = FastifyReply;

export type TDone = HookHandlerDoneFunction;

type THttpServerConfig = Pick<
  TEnvValidatorOutput,
  | 'NODE_ENV'
  | 'APP_NAME'
  | 'APP_PORT'
  | 'APP_CORS_ORIGIN'
  | 'APP_TRUST_PROXY'
  | 'APP_SECRET'
  | 'LOGGER'
>;

export class HttpServer {
  readonly server: TServer;

  constructor(
    private readonly modules: IHttpRoutes[],
    private readonly config: THttpServerConfig,
    private readonly logger: ILogger,
  ) {
    this.server = Fastify({
      logger: config.LOGGER,
      trustProxy: config.APP_TRUST_PROXY,
    });
  }

  /** Registra plugins, rotas e o handler de erros, sem abrir a porta. */
  public async build(): Promise<TServer> {
    await this.pluginsRegister();

    // Antes das rotas: os contextos delas herdam o handler no registro.
    this.server.setErrorHandler(new HttpErrorHandler(this.logger).handle);

    await this.server.register(this.routes);

    return this.server;
  }

  private routes = (server: TServer) => {
    // Um só RateLimits para todos os módulos: rotas que usam o mesmo limite
    // compartilham o contador, mesmo em módulos diferentes.
    const rateLimits = new RateLimits(server);
    for (const module of this.modules) {
      server.register((moduleServer: TServer) =>
        module.register(moduleServer, rateLimits),
      );
    }
  };

  public async run(): Promise<void> {
    this.closeOnSignals();
    await this.build();

    try {
      await this.server.listen({ port: this.config.APP_PORT, host: '0.0.0.0' });
      console.log(`Server running on port ${this.config.APP_PORT}`);
    } catch (error) {
      console.error(error);
      process.exit(1);
    }
  }

  // process.on, e não once: o tsx (npm run dev) encerra o processo na hora
  // se não houver mais nenhum listener do sinal.
  private closeOnSignals(): void {
    let closing = false;
    const close = (signal: NodeJS.Signals) => {
      if (closing) return;
      closing = true;
      console.log(`${signal} received, closing the server.`);
      this.server.close().catch((error) => {
        console.error(error);
        process.exitCode = 1;
      });
    };
    process.on('SIGINT', () => close('SIGINT'));
    process.on('SIGTERM', () => close('SIGTERM'));
  }

  private async pluginsRegister() {
    await this.server.register(cors, {
      origin: this.config.APP_CORS_ORIGIN,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
    });

    // A API só devolve JSON: a CSP não permite carregar nada.
    await this.server.register(fastifyHelmet, {
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
    });

    await this.server.register(fastifyCookie, {
      secret: this.config.APP_SECRET,
    });

    // Limite global por IP. As rotas sensíveis têm limites próprios
    // (ver RateLimits). Precisa ser registrado antes das rotas.
    await this.server.register(fastifyRateLimit, {
      global: true,
      max: 100,
      timeWindow: '1 minute',
      errorResponseBuilder: (request, context) =>
        new TooManyRequestsError(
          `Too many requests. Try again in ${context.after}.`,
        ),
    });

    if (this.config.NODE_ENV === 'development') {
      // 1. Register the Swagger Generator
      await this.server.register(fastifySwagger, {
        openapi: {
          info: {
            title: `${this.config.APP_NAME} API`,
            description: `Documentação da ${this.config.APP_NAME} API`,
            version: '1.0.0',
          },
          servers: [{ url: `http://localhost:${this.config.APP_PORT}` }],
          components: {
            securitySchemes: {
              bearerAuth: {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT',
                description: 'Insira o token JWT',
              },
            },
          },
        },
        transform: jsonSchemaTransform,
      });

      // 2. Register the UI Web Interface
      await this.server.register(fastifySwaggerUi, {
        routePrefix: '/documentation',
        staticCSP:
          "default-src 'self'; base-uri 'self'; font-src 'self' https: data:; frame-ancestors 'self'; img-src 'self' data: validator.swagger.io; object-src 'none'; script-src 'self'; script-src-attr 'none'; style-src 'self' https:",
        uiConfig: {
          docExpansion: 'full',
          deepLinking: false,
        },
      });
    }

    this.server.setValidatorCompiler(validatorCompiler);
    this.server.setSerializerCompiler(serializerCompiler);
  }
}
