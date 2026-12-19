// WebSocket server. Listens for application events and pushes them to the
// right browsers as JSON: { "type": "order:updated", "payload": {...} }
//
// Browsers connect to /ws (with ?token=<login token> when logged in). A guest
// following an order on the tracking page sends
//   { "type": "track", "orderId": "FH-123456", "key": "<order key>" }
// and from then on receives that order's status changes.
import { WebSocketServer } from 'ws';
import { authenticateToken } from '../services/authService.js';
import { canSee } from '../services/orderService.js';
import { Order } from '../models/Order.js';
import { events } from '../events.js';
import { AppError } from '../errors.js';

const HEARTBEAT_MS = 30_000;
const MAX_TRACKED = 20;
export const CLOSE_UNAUTHORISED = 4401; // tells the browser to log out
const CLOSE_SERVER_ERROR = 1011; // the browser will try again

export class RealtimeServer {
  // socket -> { user, role, tracked: Set of order numbers }
  #clients = new Map();
  #listeners = {
    // Menu, categories, coupons, settings or reviews: public, so everyone
    'store:updated': (payload) => this.#send('store:updated', payload, () => true),
    'order:created': (order) => this.#sendOrder('order:created', order),
    'order:updated': (order) => this.#sendOrder('order:updated', order),
    'contact:created': (message) => this.#send('contact:created', message, ({ role }) => role === 'admin'),
  };

  constructor(httpServer) {
    this.wss = new WebSocketServer({ server: httpServer, path: '/ws', maxPayload: 1024 });
    this.wss.on('connection', (socket, req) => this.#onConnection(socket, req));
    for (const [name, listener] of Object.entries(this.#listeners)) events.on(name, listener);
    this.heartbeat = setInterval(() => this.#checkConnections(), HEARTBEAT_MS);
  }

  async #onConnection(socket, req) {
    socket.isAlive = true;
    socket.on('pong', () => (socket.isAlive = true));
    socket.on('close', () => this.#clients.delete(socket));
    socket.on('error', (err) => console.warn('WebSocket error:', err.message));
    socket.on('message', (data) => this.#onMessage(socket, data).catch(() => {}));

    try {
      const token = new URL(req.url, 'http://localhost').searchParams.get('token');
      // No token = a guest. A token that is present but invalid is refused.
      const user = token ? await authenticateToken(token) : null;
      if (socket.readyState !== socket.OPEN) return;
      this.#clients.set(socket, { user, role: user?.role ?? 'guest', tracked: new Set() });
      // From now on this browser will not miss any events
      socket.send(JSON.stringify({ type: 'connection:ready', payload: {} }));
    } catch (err) {
      socket.close(err instanceof AppError ? CLOSE_UNAUTHORISED : CLOSE_SERVER_ERROR);
    }
  }

  // The only message browsers send: "keep me updated about this order"
  async #onMessage(socket, data) {
    const client = this.#clients.get(socket);
    let message;
    try {
      message = JSON.parse(data);
    } catch {
      return;
    }
    if (!client || message?.type !== 'track' || typeof message.orderId !== 'string') return;
    if (client.tracked.size >= MAX_TRACKED) return;
    const order = await Order.findOne({ orderId: message.orderId.trim().toUpperCase() });
    if (order && canSee(order, { user: client.user, key: message.key })) {
      client.tracked.add(order.orderId);
      socket.send(JSON.stringify({ type: 'track:ready', payload: { orderId: order.orderId } }));
    }
  }

  // Orders hold personal details (address, phone), so only admins, the
  // customer who placed the order, and browsers that proved they hold the
  // order's key may receive them.
  #sendOrder(type, order) {
    const ownerId = order.userId ? String(order.userId) : null;
    this.#send(type, order.toJSON(), ({ role, user, tracked }) =>
      role === 'admin' || (ownerId && String(user?._id) === ownerId) || tracked.has(order.orderId)
    );
  }

  #send(type, payload, isAllowed) {
    const message = JSON.stringify({ type, payload });
    for (const [socket, client] of this.#clients) {
      if (isAllowed(client) && socket.readyState === socket.OPEN) socket.send(message);
    }
  }

  // Ping every browser; drop those that did not answer the previous ping
  #checkConnections() {
    for (const socket of this.wss.clients) {
      if (!socket.isAlive) {
        socket.terminate();
        continue;
      }
      socket.isAlive = false;
      socket.ping();
    }
  }

  close() {
    clearInterval(this.heartbeat);
    for (const [name, listener] of Object.entries(this.#listeners)) events.off(name, listener);
    for (const socket of this.wss.clients) socket.terminate();
    this.wss.close();
  }
}
