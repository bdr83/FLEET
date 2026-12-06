import { ArgumentsHost, Catch, HttpException } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import type { Request, Response } from 'express';
import { reportError } from './error-report';
import { countError } from './observability';

const LIMIT_PREFIX = 'plan_limit:';

/**
 * Plan limits live in the database (batch 12), so any route that adds a vehicle, driver, user or task can hit one.
 * This turns that one database refusal into 402 plan_limit_reached with the limit's name, wherever it was raised.
 * Everything else goes to Nest's default handling; server errors (500) are also counted and reported (batch 13).
 */
@Catch()
export class DbErrorFilter extends BaseExceptionFilter {
  catch(e: unknown, host: ArgumentsHost) {
    const err = e as { code?: string; message?: string; detail?: string };
    if (err?.code === 'P0001' && typeof err.message === 'string' && err.message.startsWith(LIMIT_PREFIX) && host.getType() === 'http') {
      const res = host.switchToHttp().getResponse<Response>();
      res.status(402).json({ statusCode: 402, error: 'Payment Required', message: 'plan_limit_reached', limit: err.message.slice(LIMIT_PREFIX.length), detail: err.detail ?? null });
      return;
    }
    // anything that becomes a 500 is a bug or an outage: count it and report it with the request id
    const status = e instanceof HttpException ? e.getStatus() : (e as { statusCode?: number; status?: number })?.statusCode ?? (e as { status?: number })?.status ?? 500;
    if (status >= 500 && host.getType() === 'http') {
      const req = host.switchToHttp().getRequest<Request & { id?: string }>();
      countError(err?.code ? 'db' : 'unhandled');
      reportError(e, { requestId: req?.id, method: req?.method, route: req?.route?.path ?? 'unmatched' });
    }
    super.catch(e, host);
  }
}
