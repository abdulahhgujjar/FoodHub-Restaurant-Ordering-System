// Entry point: connect to MongoDB, then start HTTP + WebSocket on one port.
import http from 'node:http';
import mongoose from 'mongoose';
import { config } from './config.js';
import { createApp } from './app.js';
import { RealtimeServer } from './realtime/RealtimeServer.js';
import { seedIfEmpty } from './seed.js';

await mongoose.connect(config.mongoUrl);
// Build the unique indexes before accepting requests
await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
if (config.seedDemo && (await seedIfEmpty())) console.log('Demo data added');

const server = http.createServer(createApp());
const realtime = new RealtimeServer(server);

server.listen(config.port, () => {
  console.log(`API:       http://localhost:${config.port}/api`);
  console.log(`WebSocket: ws://localhost:${config.port}/ws`);
});

async function shutDown() {
  realtime.close();
  server.close();
  await mongoose.disconnect();
  process.exit(0);
}
process.on('SIGINT', shutDown);
process.on('SIGTERM', shutDown);
