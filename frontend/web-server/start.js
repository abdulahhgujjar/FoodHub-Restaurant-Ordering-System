// Starts the frontend web server.
//   PORT     port to listen on (default 8080)
//   API_URL  address of the API (default http://localhost:4000; Docker sets http://api:4000)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createWebServer } from './server.js';

const port = Number(process.env.PORT) || 8080;
const apiUrl = process.env.API_URL || 'http://localhost:4000';
const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

const server = createWebServer({ publicDir, apiUrl });
server.listen(port, () => console.log(`FoodHub website: http://localhost:${port}  (passing /api and /ws to ${apiUrl})`));

const stop = () => server.close(() => process.exit(0));
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
