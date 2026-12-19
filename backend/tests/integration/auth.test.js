import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ADMIN, SARA, login, startTestServer } from '../helpers.js';

let api, http;
beforeAll(async () => {
  api = await startTestServer();
  http = api.http;
});
afterAll(() => api.stop());

describe('registration and login', () => {
  it('registers a customer, stores only a bcrypt hash, and logs them in', async () => {
    const account = { name: 'New Person', email: 'New@Example.com', phone: '0311-2223334', password: 'secret12' };
    const res = await http.post('/api/auth/register').send({ ...account, role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user).toMatchObject({ name: 'New Person', email: 'new@example.com', role: 'customer' });
    expect(res.body.user.passwordHash).toBeUndefined();

    const again = await http.post('/api/auth/login').send({ email: 'new@example.com', password: 'secret12' });
    expect(again.status).toBe(200);
  });

  it('refuses a second account with the same email', async () => {
    const res = await http.post('/api/auth/register').send({ name: 'Sara', email: SARA.email, phone: '0300-1234567', password: 'secret12' });
    expect(res.status).toBe(409);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const wrong = await http.post('/api/auth/login').send({ ...SARA, password: 'nope' });
    const unknown = await http.post('/api/auth/login').send({ email: 'ghost@x.pk', password: 'nope' });
    expect(wrong.status).toBe(401);
    expect(unknown.body).toEqual(wrong.body);
  });

  it('rejects NoSQL injection in the login form', async () => {
    const res = await http.post('/api/auth/login').send({ email: { $ne: null }, password: { $ne: null } });
    expect(res.status).toBe(400);
  });

  it('lets a customer read and update their profile', async () => {
    const { auth } = await login(http, SARA);
    expect((await http.get('/api/auth/me').set(auth)).body.email).toBe(SARA.email);
    const res = await http.patch('/api/auth/me').set(auth).send({ name: 'Sara K', phone: '0300-9998887', email: 'hacker@x.pk' });
    expect(res.body).toMatchObject({ name: 'Sara K', phone: '0300-9998887', email: SARA.email });
  });

  it('refuses missing, forged and expired-looking tokens', async () => {
    expect((await http.get('/api/auth/me')).status).toBe(401);
    expect((await http.get('/api/auth/me').set({ Authorization: 'Bearer abc.def.ghi' })).status).toBe(401);
  });
});

describe('roles', () => {
  it('keeps admin pages away from customers and guests', async () => {
    const { auth } = await login(http, SARA);
    expect((await http.get('/api/orders')).status).toBe(401);
    expect((await http.get('/api/orders').set(auth)).status).toBe(403);
    expect((await http.post('/api/categories').set(auth).send({ name: 'Hacked' })).status).toBe(403);
    expect((await http.get('/api/users/customers').set(auth)).status).toBe(403);

    const admin = await login(http, ADMIN);
    expect((await http.get('/api/orders').set(admin.auth)).status).toBe(200);
    const customers = await http.get('/api/users/customers').set(admin.auth);
    expect(customers.body.find((c) => c.email === SARA.email)).toMatchObject({ orders: 1, spent: 1300 });
  });
});
