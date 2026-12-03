import { Logger } from '@nestjs/common';
import { createServer, Server, Socket } from 'net';
import type { DbService } from '../db/db.service';
import type { TelematicsService } from './telematics.service';
import { ack, MAX_AVL_BYTES, readAvl, readImei, toPoint } from './teltonika';

const ACCEPT = Buffer.from([0x01]);
const REFUSE = Buffer.from([0x00]);
const HANDSHAKE_MS = 15_000;
/** Teltonika devices keep the link open between packets (their default send period is up to a few minutes). */
const IDLE_MS = 15 * 60_000;

export interface GatewayOptions { port: number; host?: string; maxConnections?: number }

/**
 * TCP gateway for Teltonika devices (Codec 8 / 8E). One connection per device: IMEI handshake, then AVL packets,
 * each acknowledged with its record count only after the points are committed, so the device resends anything lost.
 *
 * Security: the protocol has no secret, only the IMEI. Only IMEIs registered as Teltonika devices of an active company are
 * accepted. Run the gateway behind the operator's private APN or a firewall limited to the operator's address ranges.
 */
export class TeltonikaGateway {
  private readonly log = new Logger('TeltonikaGateway');
  private server?: Server;
  private readonly open = new Set<Socket>();
  readonly stats = { accepted: 0, refused: 0, packets: 0, records: 0, errors: 0 };

  constructor(private readonly db: DbService, private readonly svc: TelematicsService) {}

  start(o: GatewayOptions): Promise<number> {
    this.server = createServer((s) => this.handle(s));
    this.server.maxConnections = o.maxConnections ?? 5000;
    return new Promise((resolve) => this.server!.listen(o.port, o.host, () => resolve((this.server!.address() as { port: number }).port)));
  }

  /** Stops listening and drops open connections: devices keep unacknowledged records and resend them after reconnecting. */
  stop(): Promise<void> {
    for (const s of this.open) s.destroy();
    return new Promise((resolve) => (this.server ? this.server.close(() => resolve()) : resolve()));
  }

  private handle(sock: Socket) {
    let buf = Buffer.alloc(0);
    let device: { device_id: string; tenant_id: string; imei: string } | null = null;
    let busy = false;
    this.open.add(sock);
    sock.on('close', () => this.open.delete(sock));
    sock.setNoDelay(true);
    sock.setTimeout(HANDSHAKE_MS);
    sock.on('timeout', () => sock.destroy());
    sock.on('error', () => undefined);

    const fail = (why: string) => {
      this.stats.errors++;
      this.log.warn(`closing ${device?.imei ?? sock.remoteAddress}: ${why}`);
      sock.destroy();
    };

    const pump = async () => {
      if (busy) return;
      busy = true;
      try {
        while (!sock.destroyed) {
          if (!device) {
            const r = readImei(buf);
            if (r === null) return;
            if (r === 'invalid') return fail('bad handshake');
            buf = buf.subarray(r.used);
            const d = (await this.db.withoutTenant((c) => c.query('SELECT * FROM fleet.telematics_imei_lookup($1)', [r.imei]))).rows[0];
            if (!d || d.vendor !== 'teltonika' || d.device_status === 'retired' || !['trial', 'active', 'past_due'].includes(d.tenant_status)) {
              this.stats.refused++;
              sock.end(REFUSE);
              return;
            }
            device = { device_id: d.device_id, tenant_id: d.tenant_id, imei: r.imei };
            this.stats.accepted++;
            sock.setTimeout(IDLE_MS);
            sock.write(ACCEPT);
            continue;
          }
          const r = readAvl(buf);
          if (r === null) return;
          if ('error' in r) return fail(r.error);
          buf = buf.subarray(r.used);
          const points = r.packet.records.map(toPoint);
          const dev = device;
          await this.db.withTenant({ tenantId: dev.tenant_id, entityIds: [], branchIds: [] }, (c) => this.svc.ingest(c, dev.tenant_id, dev.device_id, points));
          this.stats.packets++;
          this.stats.records += points.length;
          sock.write(ack(points.length));
        }
      } catch (e) {
        fail((e as Error).message); // not acknowledged: the device keeps the records and resends them
      } finally {
        busy = false;
      }
    };

    sock.on('data', (chunk: Buffer) => {
      buf = Buffer.concat([buf, chunk]);
      if (buf.length > MAX_AVL_BYTES + 64) return fail('too much unacknowledged data');
      void pump().then(() => { if (buf.length && !busy && !sock.destroyed) void pump(); });
    });
  }
}
