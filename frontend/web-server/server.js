// Node.js web server for the frontend container.
//
//   browser ──► this server ──► /api/*  and  /ws  ──► API container (Node.js)
//                    └────────► everything else: the FoodHub pages (public/)
//
// The browser only ever talks to this one address, so no cross-origin setup is
// needed, and only this container has to be reachable from other computers.
import express from 'express';
import http from 'node:http';
import net from 'node:net';

export function createWebServer({ publicDir, apiUrl }) {
  const api = new URL(apiUrl);
  const app = express();
  app.disable('x-powered-by');

  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'SAMEORIGIN',
      'Referrer-Policy': 'same-origin',
    });
    next();
  });

  // REST API calls are passed on unchanged (the body is streamed, not parsed)
  app.use('/api', (req, res) => proxyRequest(req, res, api));

  // The HTML pages, CSS, scripts and images. Pages are always checked again,
  // so visitors get changes at once; images may be kept for a day.
  app.use('/assets', express.static(`${publicDir}/assets`, { maxAge: '1d' }));
  app.use(express.static(publicDir, { maxAge: 0, extensions: ['html'] }));
  app.use((req, res) => res.status(404).sendFile('index.html', { root: publicDir }));

  const server = http.createServer(app);
  server.on('upgrade', (req, socket, head) => {
    if (req.url === '/ws' || req.url.startsWith('/ws?')) proxyUpgrade(req, socket, head, api);
    else socket.destroy();
  });
  return server;
}

// The API rate-limits failed logins per visitor, so it must see the real
// visitor address. Any X-Forwarded-For sent by the browser is replaced, so a
// visitor cannot pretend to be someone else.
function upstreamHeaders(req, api) {
  return { ...req.headers, host: api.host, 'x-forwarded-for': req.socket.remoteAddress };
}

function proxyRequest(req, res, api) {
  const upstream = http.request(
    { hostname: api.hostname, port: api.port, method: req.method, path: req.originalUrl, headers: upstreamHeaders(req, api) },
    (answer) => {
      res.writeHead(answer.statusCode, answer.headers);
      answer.pipe(res);
    }
  );
  upstream.on('error', () => {
    if (res.headersSent) return res.end();
    res.status(502).json({ message: 'The FoodHub server is not reachable. Please try again in a moment.' });
  });
  req.pipe(upstream);
}

// WebSockets start as an HTTP "upgrade" request. We open a TCP connection to
// the API, repeat the request, then copy bytes both ways until either closes.
// (The /ws address contains the login token, so nothing here is logged.)
function proxyUpgrade(req, socket, head, api) {
  const upstream = net.connect(api.port || 80, api.hostname, () => {
    let request = `${req.method} ${req.url} HTTP/1.1\r\n`;
    for (const [name, value] of Object.entries(upstreamHeaders(req, api))) {
      for (const v of [].concat(value)) request += `${name}: ${v}\r\n`;
    }
    upstream.write(`${request}\r\n`);
    if (head?.length) upstream.write(head);
    upstream.pipe(socket);
    socket.pipe(upstream);
  });
  const close = () => {
    upstream.destroy();
    socket.destroy();
  };
  upstream.on('error', close);
  socket.on('error', close);
}
