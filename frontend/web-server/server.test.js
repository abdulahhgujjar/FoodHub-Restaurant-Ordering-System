// Integration tests for the frontend web server, with a fake API behind it
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { createWebServer } from './server.js';

let web, fakeApi, wsServer, base, publicDir;
const listen = (server) => new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));

beforeAll(async () => {
  publicDir = fs.mkdtempSync(path.join(os.tmpdir(), 'public-'));
  fs.writeFileSync(path.join(publicDir, 'index.html'), '<h1>FoodHub Home</h1>');
  fs.writeFileSync(path.join(publicDir, 'menu.html'), '<h1>FoodHub Menu</h1>');
  fs.mkdirSync(path.join(publicDir, 'assets'));
  fs.writeFileSync(path.join(publicDir, 'assets', 'logo.svg'), '<svg></svg>');

  // Fake API: answers with what it received, and echoes WebSocket messages
  fakeApi = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      res.writeHead(201, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ method: req.method, url: req.url, body, forwardedFor: req.headers['x-forwarded-for'] }));
    });
  });
  wsServer = new WebSocketServer({ server: fakeApi, path: '/ws' });
  wsServer.on('connection', (socket, req) => {
    socket.send(`hello ${new URL(req.url, 'http://x').searchParams.get('token')}`);
    socket.on('message', (m) => socket.send(`echo ${m}`));
  });
  const apiPort = await listen(fakeApi);

  web = createWebServer({ publicDir, apiUrl: `http://127.0.0.1:${apiPort}` });
  base = `http://127.0.0.1:${await listen(web)}`;
});

afterAll(() => {
  web.close();
  wsServer.close();
  fakeApi.close();
  fs.rmSync(publicDir, { recursive: true, force: true });
});

describe('frontend web server', () => {
  it('serves the FoodHub pages and images', async () => {
    expect(await (await fetch(`${base}/`)).text()).toContain('FoodHub Home');
    expect(await (await fetch(`${base}/menu.html`)).text()).toContain('FoodHub Menu');
    expect(await (await fetch(`${base}/menu`)).text()).toContain('FoodHub Menu');
    const image = await fetch(`${base}/assets/logo.svg`);
    expect(image.headers.get('content-type')).toContain('image/svg+xml');
    expect(image.headers.get('x-content-type-options')).toBe('nosniff');
  });

  it('answers unknown pages with 404 and the home page', async () => {
    const res = await fetch(`${base}/no-such-page`);
    expect(res.status).toBe(404);
    expect(await res.text()).toContain('FoodHub Home');
  });

  it('does not serve files outside the public folder', async () => {
    const res = await fetch(`${base}/..%2f..%2fetc%2fpasswd`);
    expect(res.status).toBe(404);
  });

  it('passes API calls on with their method, path and body', async () => {
    const res = await fetch(`${base}/api/orders?x=1`, { method: 'POST', body: '{"a":1}', headers: { 'Content-Type': 'application/json' } });
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ method: 'POST', url: '/api/orders?x=1', body: '{"a":1}' });
  });

  it('tells the API the real visitor address, ignoring a forged one', async () => {
    const res = await fetch(`${base}/api/x`, { headers: { 'X-Forwarded-For': '1.2.3.4' } });
    expect((await res.json()).forwardedFor).toMatch(/127\.0\.0\.1/);
  });

  it('passes WebSocket connections on in both directions', async () => {
    const socket = new WebSocket(`${base.replace('http', 'ws')}/ws?token=abc`);
    const messages = [];
    await new Promise((resolve) => {
      socket.on('message', (m) => {
        messages.push(String(m));
        if (messages.length === 1) socket.send('ping');
        if (messages.length === 2) resolve();
      });
    });
    socket.close();
    expect(messages).toEqual(['hello abc', 'echo ping']);
  });

  it('answers 502 when the API is down', async () => {
    const broken = createWebServer({ publicDir, apiUrl: 'http://127.0.0.1:1' });
    const port = await listen(broken);
    const res = await fetch(`http://127.0.0.1:${port}/api/menu`);
    expect(res.status).toBe(502);
    broken.close();
  });
});
