import Fastify, { type FastifyInstance, type FastifyReply } from 'fastify';
import cors from '@fastify/cors';
import type { Config } from './config.js';
import type { Services } from './services.js';
import { runPipeline } from './pipeline.js';
import { RequestError, validateCompileBody } from './validate.js';
import { scanIncludes } from './core/includes.js';
import { scrubPaths } from './core/parse.js';

const VERSION = '0.2.0';

function errorBody(code: string, message: string) {
  return { error: { code, message } };
}

/** Attach Retry-After for the two codes that can retry, and never cache errors. */
function sendError(reply: FastifyReply, error: RequestError) {
  if (error.retryAfterSec !== undefined) {
    reply.header('Retry-After', String(error.retryAfterSec));
  }
  return reply.status(error.status).send(errorBody(error.code, scrubPaths(error.message)));
}

export function buildApp(config: Config, services: Services): FastifyInstance {
  const app = Fastify({
    bodyLimit: config.BODY_LIMIT_BYTES,
    requestTimeout: config.REQUEST_TIMEOUT_MS,
    trustProxy: config.TRUST_PROXY,
    disableRequestLogging: true,
    logger: {
      level: config.LOG_LEVEL,
      // Never let a sketch reach the log, even if it ends up in an error object.
      redact: {
        paths: ['req.body.sketch', 'body.sketch', 'sketch', '*.sketch'],
        censor: '[redacted]',
      },
      formatters: {
        level: (label) => ({ level: label }),
      },
      timestamp: () => `,"time":"${new Date().toISOString()}"`,
    },
  });

  app.register(cors, {
    // Only the exact configured origin is allowed. A string `origin` option
    // would echo the configured value to every caller; a function lets us stay
    // silent for everyone else.
    origin: (origin, callback) => {
      callback(null, origin === undefined || origin === config.ALLOWED_ORIGIN);
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type'],
    maxAge: 600,
  });

  app.addHook('onSend', async (_request, reply, payload) => {
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('X-Frame-Options', 'DENY');
    reply.header('Referrer-Policy', 'no-referrer');
    reply.header('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    reply.header('Cross-Origin-Resource-Policy', 'same-origin');
    reply.header('Cache-Control', 'no-store');
    return payload;
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof RequestError) return sendError(reply, error);

    const code = (error as { code?: string }).code;
    if (code === 'FST_ERR_CTP_BODY_TOO_LARGE') {
      return sendError(
        reply,
        new RequestError(
          413,
          'SKETCH_TOO_LARGE',
          `Request body is larger than ${Math.round(config.BODY_LIMIT_BYTES / 1024)} KB.`
        )
      );
    }
    if (
      code === 'FST_ERR_CTP_INVALID_JSON' ||
      code === 'FST_ERR_CTP_INVALID_JSON_BODY' ||
      code === 'FST_ERR_CTP_EMPTY_JSON_BODY'
    ) {
      return sendError(
        reply,
        new RequestError(400, 'BAD_REQUEST', 'Request body is not valid JSON. Send a JSON object with a "sketch" string.')
      );
    }
    if (code === 'FST_ERR_CTP_INVALID_MEDIA_TYPE') {
      return sendError(
        reply,
        new RequestError(400, 'BAD_REQUEST', 'Send the request with Content-Type: application/json.')
      );
    }

    request.log.error({ err: error }, 'unhandled error');
    return sendError(reply, new RequestError(500, 'INTERNAL', 'The compile service hit an unexpected error.'));
  });

  app.setNotFoundHandler((request, reply) => {
    return reply
      .status(404)
      .send(errorBody('BAD_REQUEST', `No route for ${request.method} ${request.url}.`));
  });

  app.post('/api/compile', async (request, reply) => {
    const startedAt = Date.now();
    let hashPrefix = '-';
    let cached = false;

    try {
      const input = validateCompileBody(request.body, config);

      const scan = scanIncludes(input.sketch);
      if (!scan.ok && scan.violation) {
        const { line, directive, reason } = scan.violation;
        request.log.warn({ outcome: 'forbidden_include', line }, 'compile rejected');
        return sendError(
          reply,
          new RequestError(
            422,
            'FORBIDDEN_INCLUDE',
            `Line ${line}: ${directive} cannot be used here. ${reason}`
          )
        );
      }

      const output = await runPipeline(
        {
          config,
          compiler: services.compiler,
          cache: services.cache,
          queue: services.queue,
          singleFlight: services.singleFlight,
          limiter: services.limiter,
          missLimiter: services.missLimiter,
        },
        { sketch: input.sketch, board: input.board, clientIp: request.ip }
      );

      hashPrefix = output.hash.slice(0, 12);
      cached = output.cached;

      request.log.info(
        {
          outcome: output.result.ok ? 'success' : 'failed',
          hash: hashPrefix,
          cached,
          queueWaitMs: output.queueWaitMs,
          durationMs: output.totalMs,
        },
        'compile finished'
      );

      return reply.status(200).send(output.result);
    } catch (error) {
      if (error instanceof RequestError) {
        request.log.warn(
          { outcome: error.code.toLowerCase(), durationMs: Date.now() - startedAt },
          'compile rejected'
        );
        return sendError(reply, error);
      }
      throw error;
    }
  });

  app.get('/health', async () => ({
    ok: true,
    version: VERSION,
    uptimeSec: Math.round(process.uptime()),
    toolchain: {
      core: `arduino:avr@${config.AVR_CORE_VERSION}`,
      cli: config.ARDUINO_CLI_VERSION,
      fqbn: config.FQBN,
    },
    queue: {
      depth: services.queue.depth,
      running: services.queue.running,
      concurrency: config.COMPILE_CONCURRENCY,
      maxQueue: config.MAX_QUEUE,
      averageDurationMs: Math.round(services.queue.averageDurationMs()),
    },
    cache: { entries: services.cache.memoryEntries },
  }));

  app.get('/version', async () => ({
    version: VERSION,
    toolchain: {
      core: `arduino:avr@${config.AVR_CORE_VERSION}`,
      cli: config.ARDUINO_CLI_VERSION,
    },
    board: config.BOARD,
    limits: {
      sketchBytes: config.SKETCH_MAX_BYTES,
      timeoutMs: config.COMPILE_TIMEOUT_MS,
      rateLimitPerMin: config.RATE_LIMIT_PER_MIN,
    },
  }));

  return app;
}
