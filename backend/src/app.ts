import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import path from 'node:path';
import { apiRouter } from './routes';
import { openApiDocument } from './docs/openapi';
import { parseCookieHeader } from './utils/cookies';
import { requestContext } from './middleware/requestContext';
import { sanitizeRequest } from './middleware/sanitize';
import { originCheck } from './middleware/originCheck';
import { generalLimiter } from './middleware/rateLimit';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (env.frontendOrigins.includes(origin)) return callback(null, true);
        try {
          const hostname = new URL(origin).hostname.toLowerCase();
          if (hostname === 'localhost' || hostname === '127.0.0.1') return callback(null, true);
          if (env.frontendOriginSuffixes.some((suffix) => hostname.endsWith(suffix.toLowerCase()))) {
            return callback(null, true);
          }
        } catch {
          return callback(null, false);
        }
        return callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    }),
  );
  app.use(compression());
  app.use(express.json({ limit: '512kb' }));
  app.use(express.urlencoded({ extended: false, limit: '512kb' }));
  app.use((req, _res, next) => {
    req.cookies = parseCookieHeader(req.headers.cookie);
    next();
  });
  app.use(requestContext);
  app.use(sanitizeRequest);
  app.use(originCheck);
  app.use(generalLimiter);

  app.get('/', (_req, res) => {
    res.json({
      success: true,
      data: {
        name: 'Sunphora API',
        version: '1.0.0',
        docs: '/api/docs',
        health: '/api/v1/health',
      },
    });
  });

  app.use('/uploads/public', express.static(path.resolve(process.cwd(), 'uploads', 'public'), { fallthrough: false, maxAge: '1d' }));

  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiDocument, { customSiteTitle: 'Sunphora API Docs' }));
  app.get('/api/docs.json', (_req, res) => res.json(openApiDocument));

  app.use('/api/v1', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
