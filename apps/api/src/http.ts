import type { INestApplication } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { DbErrorFilter } from './common/db-error.filter';
import { requestContext } from './common/observability';

/**
 * HTTP hardening shared by main.ts and the e2e tests, so tests run the same stack as production.
 *
 * - trust proxy: req.ip is the right-most address that is not a private-network hop. Production reaches the
 *   API through q8-nginx (and the dashboard's server), both on private Docker networks, so spoofed
 *   X-Forwarded-For entries added by a client are ignored. TRUST_PROXY overrides (Express syntax), "off" disables.
 * - security headers on every API answer (the API serves JSON and a few images, never HTML).
 */
export function configureHttp(app: INestApplication): void {
  const express = app.getHttpAdapter().getInstance();
  express.disable('x-powered-by');
  const trust = process.env.TRUST_PROXY?.trim();
  if (trust !== 'off') express.set('trust proxy', trust || 'loopback, linklocal, uniquelocal');
  app.use(requestContext);
  app.use(securityHeaders);
  app.useGlobalFilters(new DbErrorFilter(app.getHttpAdapter()));
}

export function securityHeaders(req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), camera=(), microphone=()');
  if (!res.getHeader('Content-Security-Policy')) res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  if (req.secure || req.headers['x-forwarded-proto'] === 'https') res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
}
