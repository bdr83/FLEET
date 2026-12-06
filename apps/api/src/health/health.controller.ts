import { Controller, Get, Headers, Header, NotFoundException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { createHash, timingSafeEqual } from 'crypto';
import { DbService } from '../db/db.service';
import { renderMetrics } from '../common/observability';

const digest = (s: string) => createHash('sha256').update(s).digest();

@Controller()
export class HealthController {
  constructor(private readonly db: DbService) {}

  /** Liveness for the proxy and the deploy script: answers even when the database is down ("degraded"). */
  @Get('health')
  async health() {
    const ok = await this.db.ping().catch(() => false);
    return { status: ok ? 'ok' : 'degraded', version: process.env.APP_VERSION ?? 'dev' };
  }

  /** Readiness for an uptime monitor: 503 unless the database answers. */
  @Get('health/ready')
  async ready() {
    if (!(await this.db.ping().catch(() => false))) throw new ServiceUnavailableException('database');
    return { status: 'ok' };
  }

  /**
   * Prometheus metrics (batch 13). Off unless METRICS_TOKEN is set; then the scraper sends it as a bearer token.
   * Counts and timings only: no company, user, location or request content.
   */
  @Get('v1/metrics')
  @Header('content-type', 'text/plain; version=0.0.4; charset=utf-8')
  @Header('cache-control', 'no-store')
  metrics(@Headers('authorization') authz?: string) {
    const token = process.env.METRICS_TOKEN;
    if (!token || token.length < 16) throw new NotFoundException();
    const given = authz?.startsWith('Bearer ') ? authz.slice(7) : '';
    if (!timingSafeEqual(digest(given), digest(token))) throw new UnauthorizedException();
    return renderMetrics({ pool: this.db.poolStats() });
  }
}
