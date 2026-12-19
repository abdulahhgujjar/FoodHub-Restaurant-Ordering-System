// Menu, categories, coupons, settings, reviews and contact messages
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ADMIN, SARA, findDish, login, startTestServer } from '../helpers.js';

let api, http, admin;
beforeAll(async () => {
  api = await startTestServer();
  http = api.http;
  admin = (await login(http, ADMIN)).auth;
});
afterAll(() => api.stop());

describe('public data', () => {
  it('serves the seeded menu, categories, coupons and settings', async () => {
    const menu = (await http.get('/api/menu')).body;
    expect(menu).toHaveLength(36);
    expect(menu[0]).toMatchObject({ name: 'FoodHub Double Smash Burger', category: 'Burgers', price: 980 });
    expect(menu[0].id).toMatch(/^[a-f0-9]{24}$/);
    expect((await http.get('/api/categories')).body.map((c) => c.name)).toContain('Meal Deals');
    expect((await http.get('/api/coupons')).body.map((c) => c.code)).toEqual(['FOOD10', 'WEEKEND15', 'STUDENT20', 'FAMILY500']);
    expect((await http.get('/api/settings')).body).toMatchObject({ restaurantName: 'FoodHub', deliveryFee: 150, freeDeliveryAbove: 2500 });
  });

  it('answers 404 for unknown dishes and 400 for malformed ids', async () => {
    expect((await http.get('/api/menu/64b000000000000000000000')).status).toBe(404);
    expect((await http.get('/api/menu/not-an-id')).status).toBe(400);
    expect((await http.get('/api/nothing-here')).status).toBe(404);
  });
});

describe('category CRUD (admin)', () => {
  it('creates, renames and deletes a category; dishes follow the rename', async () => {
    const created = await http.post('/api/categories').set(admin).send({ name: 'Seafood', icon: 'fa-fish' });
    expect(created.status).toBe(201);
    expect((await http.post('/api/categories').set(admin).send({ name: 'seafood' })).status).toBe(409);

    const dish = await http
      .post('/api/menu')
      .set(admin)
      .send({ name: 'Grilled Prawns', category: 'Seafood', price: 1800, description: 'Garlic butter prawns', image: 'assets/images/bbq-tikka.jpg' });
    expect(dish.status).toBe(201);

    const renamed = await http.put(`/api/categories/${created.body.id}`).set(admin).send({ name: 'Sea Food', icon: 'fa-fish' });
    expect(renamed.body.name).toBe('Sea Food');
    expect((await http.get(`/api/menu/${dish.body.id}`)).body.category).toBe('Sea Food');

    expect((await http.delete(`/api/categories/${created.body.id}`).set(admin)).status).toBe(204);
    // Dishes stay on the menu, as on the original admin page
    expect((await http.get(`/api/menu/${dish.body.id}`)).status).toBe(200);
  });
});

describe('menu CRUD (admin)', () => {
  it('adds a dish at the top with default add-ons, edits it, toggles it and deletes it', async () => {
    const res = await http
      .post('/api/menu')
      .set(admin)
      .send({ name: 'Chicken Karahi Pizza', category: 'Pizza', price: '1600', description: 'Fusion pizza', isVeg: false, isBestSeller: true });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ price: 1600, available: true, ingredients: ['Fresh Chef Selection'] });
    expect(res.body.addons).toHaveLength(4);
    expect((await http.get('/api/menu')).body[0].name).toBe('Chicken Karahi Pizza');

    const edited = await http.put(`/api/menu/${res.body.id}`).set(admin).send({ ...res.body, price: 1700, ingredients: [] });
    expect(edited.body).toMatchObject({ price: 1700, ingredients: ['Fresh Chef Selection'] });

    const off = await http.patch(`/api/menu/${res.body.id}/availability`).set(admin).send({ available: false });
    expect(off.body.available).toBe(false);

    expect((await http.delete(`/api/menu/${res.body.id}`).set(admin)).status).toBe(204);
    expect((await http.get(`/api/menu/${res.body.id}`)).status).toBe(404);
  });

  it('refuses dishes in categories that do not exist', async () => {
    const res = await http.post('/api/menu').set(admin).send({ name: 'Ghost', category: 'Nope', price: 100, description: 'Not real' });
    expect(res.status).toBe(400);
  });
});

describe('coupon CRUD (admin)', () => {
  it('creates, disables, edits and deletes a coupon', async () => {
    expect((await http.post('/api/coupons').set(admin).send({ code: 'save25', type: 'percent', value: 25, minOrder: 1000 })).status).toBe(201);
    expect((await http.post('/api/coupons').set(admin).send({ code: 'SAVE25', type: 'flat', value: 5 })).status).toBe(409);
    expect((await http.get('/api/coupons')).body.map((c) => c.code)).toContain('SAVE25');

    await http.patch('/api/coupons/SAVE25/active').set(admin).send({ active: false });
    expect((await http.get('/api/coupons')).body.map((c) => c.code)).not.toContain('SAVE25');
    expect((await http.get('/api/coupons/all').set(admin)).body.find((c) => c.code === 'SAVE25').active).toBe(false);

    expect((await http.put('/api/coupons/save25').set(admin).send({ value: 30 })).body.value).toBe(30);
    expect((await http.delete('/api/coupons/SAVE25').set(admin)).status).toBe(204);
    expect((await http.delete('/api/coupons/SAVE25').set(admin)).status).toBe(404);
  });
});

describe('settings (admin)', () => {
  it('saves new delivery charges and keeps fields the form does not send', async () => {
    const current = (await http.get('/api/settings')).body;
    const res = await http
      .put('/api/settings')
      .set(admin)
      .send({ ...current, deliveryFee: 200, openingHours: { weekdays: '10:00 AM – 11:00 PM' } });
    expect(res.status).toBe(200);
    expect(res.body.deliveryFee).toBe(200);
    expect(res.body.openingHours).toMatchObject({ weekdays: '10:00 AM – 11:00 PM', friday: current.openingHours.friday });
    await http.put('/api/settings').set(admin).send(current);
  });
});

describe('reviews', () => {
  it('lets guests and customers review a dish and updates its rating', async () => {
    const dish = await findDish(http, 'New York Berry Cheesecake');
    const guest = await http.post(`/api/menu/${dish.id}/reviews`).send({ rating: 3, text: 'Nice but sweet' });
    expect(guest.body.author).toBe('FoodHub Guest');

    const { auth } = await login(http, SARA);
    const mine = await http.post(`/api/menu/${dish.id}/reviews`).set(auth).send({ rating: 5, text: 'Perfect!' });
    expect(mine.body.author).toBe('Sara Khan (Demo)');

    const map = (await http.get('/api/menu/reviews')).body;
    expect(map[dish.id].map((r) => r.text)).toEqual(['Perfect!', 'Nice but sweet']);
    expect((await http.get(`/api/menu/${dish.id}`)).body.rating).not.toBe(dish.rating);
  });
});

describe('contact messages', () => {
  it('saves a message that only admins can read and delete', async () => {
    const msg = { name: 'Ali Hassan', phone: '0300-1234567', email: 'ali@x.pk', subject: 'Catering', message: 'Do you cater for 50 people?' };
    const res = await http.post('/api/contact').send(msg);
    expect(res.status).toBe(201);
    expect((await http.get('/api/contact')).status).toBe(401);
    const inbox = (await http.get('/api/contact').set(admin)).body;
    expect(inbox[0]).toMatchObject(msg);
    expect((await http.delete(`/api/contact/${inbox[0].id}`).set(admin)).status).toBe(204);
  });

  it('rejects incomplete messages', async () => {
    expect((await http.post('/api/contact').send({ name: 'A' })).status).toBe(400);
  });
});
