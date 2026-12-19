// WebSocket messages between browsers: the admin dashboard, logged-in
// customers and guests following an order on the tracking page.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ADMIN, SARA, findDish, login, openSocket, orderBody, pause, startTestServer } from '../helpers.js';
import { CLOSE_UNAUTHORISED } from '../../src/realtime/RealtimeServer.js';

let api, http, admin, sara, burger;
const sockets = [];
async function connect(token) {
  const client = await openSocket(api.wsUrl, token);
  sockets.push(client.socket);
  await client.waitFor('connection:ready');
  return client;
}

beforeAll(async () => {
  api = await startTestServer();
  http = api.http;
  admin = await login(http, ADMIN);
  sara = await login(http, SARA);
  burger = await findDish(http, 'FoodHub Double Smash Burger');
});
afterAll(async () => {
  sockets.forEach((s) => s.close());
  await api.stop();
});

describe('live order updates', () => {
  it('tells the admin about new orders and the customer about status changes', async () => {
    const adminWs = await connect(admin.token);
    const saraWs = await connect(sara.token);
    const strangerWs = await connect();

    const placed = (await http.post('/api/orders').set(sara.auth).send(orderBody(burger))).body;
    expect((await adminWs.waitFor('order:created')).id).toBe(placed.id);

    await http.patch(`/api/orders/${placed.id}/status`).set(admin.auth).send({ status: 'Out for Delivery' });
    const update = await saraWs.waitFor('order:updated');
    expect(update).toMatchObject({ id: placed.id, status: 'Out for Delivery' });
    expect(update.accessKey).toBeUndefined();
    await adminWs.waitFor('order:updated');

    // Personal details never reach other people
    await pause(100);
    expect(strangerWs.messages.filter((m) => m.type.startsWith('order:'))).toEqual([]);
  });

  it('lets a guest follow an order only with its key', async () => {
    const placed = (await http.post('/api/orders').send(orderBody(burger))).body;
    const guest = await connect();
    const snooper = await connect();

    guest.socket.send(JSON.stringify({ type: 'track', orderId: placed.id, key: placed.accessKey }));
    snooper.socket.send(JSON.stringify({ type: 'track', orderId: placed.id, key: 'wrong' }));
    snooper.socket.send('not json');
    await guest.waitFor('track:ready');

    await http.patch(`/api/orders/${placed.id}/status`).set(admin.auth).send({ status: 'Order Confirmed' });
    expect((await guest.waitFor('order:updated')).status).toBe('Order Confirmed');
    await pause(100);
    expect(snooper.messages).toEqual([]);
  });
});

describe('live menu updates', () => {
  it('tells every browser, guests too, when the admin changes the menu or coupons', async () => {
    const guest = await connect();
    await http.patch(`/api/menu/${burger.id}/availability`).set(admin.auth).send({ available: false });
    expect(await guest.waitFor('store:updated')).toEqual({ part: 'menu' });
    await http.patch('/api/coupons/FOOD10/active').set(admin.auth).send({ active: false });
    expect(await guest.waitFor('store:updated')).toEqual({ part: 'coupons' });
  });

  it('tells only admins about contact messages', async () => {
    const adminWs = await connect(admin.token);
    const saraWs = await connect(sara.token);
    await http.post('/api/contact').send({ name: 'Ali', phone: '0300-1234567', email: 'a@b.pk', subject: 'Hello', message: 'A question about catering' });
    expect((await adminWs.waitFor('contact:created')).subject).toBe('Hello');
    await pause(100);
    expect(saraWs.messages).toEqual([]);
  });
});

describe('connection security', () => {
  it('closes connections with an invalid token', async () => {
    const client = await openSocket(api.wsUrl, 'forged.token.value');
    sockets.push(client.socket);
    expect(await client.closed).toBe(CLOSE_UNAUTHORISED);
  });
});
