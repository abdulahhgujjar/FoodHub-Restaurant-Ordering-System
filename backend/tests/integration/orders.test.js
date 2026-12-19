import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ADMIN, SARA, findDish, login, orderBody, startTestServer } from '../helpers.js';

let api, http, admin, burger, pizza;
beforeAll(async () => {
  api = await startTestServer();
  http = api.http;
  admin = (await login(http, ADMIN)).auth;
  burger = await findDish(http, 'FoodHub Double Smash Burger');
  pizza = await findDish(http, 'Chicken Fajita Supreme Pizza');
});
afterAll(() => api.stop());

describe('placing orders', () => {
  it('works out prices on the server and ignores prices sent by the browser', async () => {
    const res = await http.post('/api/orders').send(
      orderBody(pizza, {
        items: [{ itemId: pizza.id, qty: 2, size: 'Medium (12")', addons: [{ id: 'extra-cheese', price: 0 }], price: 1 }],
        total: 1,
      })
    );
    expect(res.status).toBe(201);
    const unit = 1490 + 450 + 150;
    expect(res.body).toMatchObject({
      status: 'Order Placed',
      subtotal: unit * 2,
      deliveryFee: 0, // above the free delivery threshold
      discount: 0,
      total: unit * 2,
      userId: null,
    });
    expect(res.body.id).toMatch(/^FH-\d{6}$/);
    expect(res.body.items[0]).toMatchObject({ name: pizza.name, price: unit, qty: 2, size: 'Medium (12")' });
    expect(res.body.accessKey).toMatch(/^[a-f0-9]{32}$/);
  });

  it('charges delivery below the threshold and applies a valid coupon', async () => {
    const res = await http.post('/api/orders').send(orderBody(burger, { couponCode: 'food10' }));
    expect(res.body).toMatchObject({ subtotal: 980, discount: 98, deliveryFee: 150, total: 1032, couponCode: 'FOOD10' });
  });

  it('does not charge delivery for takeaway, and records the table for dine-in', async () => {
    const takeaway = await http.post('/api/orders').send(orderBody(burger, { orderType: 'Takeaway', address: '' }));
    expect(takeaway.body).toMatchObject({ deliveryFee: 0, address: 'Takeaway Pickup Counter' });
    const dineIn = await http.post('/api/orders').send(orderBody(burger, { orderType: 'Dine-in', tableNumber: 'T-05' }));
    expect(dineIn.body).toMatchObject({ deliveryFee: 0, tableNumber: 'T-05', address: 'Table T-05' });
  });

  it('refuses unknown or under-minimum coupons, sold-out dishes and bad details', async () => {
    expect((await http.post('/api/orders').send(orderBody(burger, { couponCode: 'FREEFOOD' }))).body.message).toContain('not valid');
    expect((await http.post('/api/orders').send(orderBody(burger, { couponCode: 'FAMILY500' }))).body.message).toContain('Minimum');
    expect((await http.post('/api/orders').send(orderBody(burger, { phone: 'abc' }))).status).toBe(400);
    expect((await http.post('/api/orders').send(orderBody({ id: 'not-a-dish' }))).status).toBe(400);

    await http.patch(`/api/menu/${burger.id}/availability`).set(admin).send({ available: false });
    expect((await http.post('/api/orders').send(orderBody(burger))).body.message).toContain('sold out');
    await http.patch(`/api/menu/${burger.id}/availability`).set(admin).send({ available: true });
  });

  it('links orders to a logged-in customer', async () => {
    const { auth, user } = await login(http, SARA);
    const res = await http.post('/api/orders').set(auth).send(orderBody(burger));
    expect(res.body.userId).toBe(user.id);
    const mine = (await http.get('/api/orders/mine').set(auth)).body;
    expect(mine.map((o) => o.id)).toContain(res.body.id);
    expect(mine.every((o) => o.userId === user.id)).toBe(true);
    expect(mine[0].accessKey).toBeUndefined();
  });
});

describe('tracking and privacy', () => {
  it('shows an order only to its key holder, its customer and admins', async () => {
    const placed = (await http.post('/api/orders').send(orderBody(burger))).body;

    const guest = await http.get(`/api/orders/${placed.id}`);
    expect(guest.status).toBe(404);
    const wrongKey = await http.get(`/api/orders/${placed.id}`).set('X-Order-Key', 'f'.repeat(32));
    expect(wrongKey.status).toBe(404);
    const withKey = await http.get(`/api/orders/${placed.id.toLowerCase()}`).set('X-Order-Key', placed.accessKey);
    expect(withKey.body).toMatchObject({ id: placed.id, customerName: 'Test Customer' });
    expect(withKey.body.accessKey).toBeUndefined();

    const sara = await login(http, SARA);
    expect((await http.get(`/api/orders/${placed.id}`).set(sara.auth)).status).toBe(404);
    expect((await http.get(`/api/orders/${placed.id}`).set(admin)).status).toBe(200);
    // Seed orders are visible to admins
    expect((await http.get('/api/orders/FH-102401').set(admin)).body.customerName).toBe('Ayesha Siddiqui');
  });
});

describe('status changes and cancelling', () => {
  it('lets the admin move an order through the stages', async () => {
    const placed = (await http.post('/api/orders').send(orderBody(burger))).body;
    const res = await http.patch(`/api/orders/${placed.id}/status`).set(admin).send({ status: 'Preparing Your Food' });
    expect(res.body.status).toBe('Preparing Your Food');
    expect((await http.patch(`/api/orders/${placed.id}/status`).set(admin).send({ status: 'Eaten' })).status).toBe(400);
  });

  it('lets the customer cancel only before cooking starts', async () => {
    const first = (await http.post('/api/orders').send(orderBody(burger))).body;
    const key = { 'X-Order-Key': first.accessKey };
    expect((await http.patch(`/api/orders/${first.id}/cancel`)).status).toBe(404);
    expect((await http.patch(`/api/orders/${first.id}/cancel`).set(key)).body.status).toBe('Cancelled');

    const second = (await http.post('/api/orders').send(orderBody(burger))).body;
    await http.patch(`/api/orders/${second.id}/status`).set(admin).send({ status: 'Preparing Your Food' });
    const late = await http.patch(`/api/orders/${second.id}/cancel`).set({ 'X-Order-Key': second.accessKey });
    expect(late.status).toBe(403);
    // The admin can still cancel it
    expect((await http.patch(`/api/orders/${second.id}/cancel`).set(admin)).body.status).toBe('Cancelled');
  });
});
