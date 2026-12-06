import { ArgumentsHost, Catch } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import type { Response } from 'express';

const LIMIT_PREFIX = 'plan_limit:';

/**
 * Plan limits live in the database (batch 12), so any route that adds a vehicle, driver, user or task can hit one.
 * This turns that one database refusal into 402 plan_limit_reached with the limit's name, wherever it was raised.
 * Everything else goes to Nest's default handling unchanged.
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
    super.catch(e, host);
  }
}
