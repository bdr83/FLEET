#!/usr/bin/env node
// Simulates a Teltonika device against a gateway: handshake, then a few Codec 8 records moving through Kuwait City.
// Usage (after `npm run build`): node scripts/teltonika-sim.js <host> <port> <imei> [records=5]
// The IMEI must be registered as a Teltonika device in the platform, or the gateway answers 00 and closes.
const net = require('net');
const { encodeCodec8, encodeImei } = require('../dist/telematics/teltonika');

const [host = '127.0.0.1', port = '5027', imei, n = '5'] = process.argv.slice(2);
if (!imei) { console.error('usage: node scripts/teltonika-sim.js <host> <port> <imei> [records]'); process.exit(2); }
const now = Date.now();
const records = Array.from({ length: Number(n) }, (_, i) => ({
  at: new Date(now - (Number(n) - i) * 30_000), lat: 29.3375 + i * 0.004, lng: 48.0013 - i * 0.003, speed: 40 + i * 5, angle: 300, satellites: 12,
  io1: [[239, 1], [240, 1]], io2: [[66, 27800]], io4: [[16, 100_000_000 + i * 450]],
}));
const s = net.connect(Number(port), host, () => s.write(encodeImei(imei)));
let stage = 'imei';
s.on('data', (b) => {
  if (stage === 'imei') {
    if (b[0] !== 1) { console.error('gateway refused the IMEI'); s.destroy(); process.exitCode = 1; return; }
    console.log('accepted; sending', records.length, 'records');
    stage = 'avl';
    s.write(encodeCodec8(records));
  } else {
    console.log('acknowledged', b.readUInt32BE(0), 'records');
    s.end();
  }
});
s.on('error', (e) => { console.error(e.message); process.exitCode = 1; });
setTimeout(() => { console.error('timeout'); process.exit(1); }, 10_000).unref();
