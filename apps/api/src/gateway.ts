import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { DbService } from './db/db.service';
import { TelematicsService } from './telematics/telematics.service';
import { AlertsService } from './telematics/alerts.service';
import { TeltonikaGateway } from './telematics/teltonika-gateway';

/**
 * Device gateway process (separate from the HTTP API so a flood of device connections cannot slow the dashboard).
 * Run: node dist/gateway.js   Env: DATABASE_URL, TELTONIKA_PORT (default 5027), GATEWAY_MAX_CONNECTIONS.
 */
async function main() {
  const log = new Logger('Gateway');
  const db = new DbService();
  const gw = new TeltonikaGateway(db, new TelematicsService(new AlertsService(db)));
  const port = await gw.start({ port: Number(process.env.TELTONIKA_PORT ?? 5027), maxConnections: Number(process.env.GATEWAY_MAX_CONNECTIONS ?? 5000) });
  log.log(`Teltonika gateway listening on ${port}`);
  const timer = setInterval(() => log.log(`stats ${JSON.stringify(gw.stats)}`), 15 * 60_000);
  timer.unref();
  const stop = async () => { clearInterval(timer); await gw.stop(); await db.onModuleDestroy(); process.exit(0); };
  process.on('SIGTERM', () => void stop());
  process.on('SIGINT', () => void stop());
}
void main();
