// Demo data: the same menu, coupons, settings, sample orders and reviews the
// original FoodHub pages had built in, plus demo accounts.
//   Admin:    admin@foodhub.com / Admin123
//   Customer: sara@foodhub.com  / Demo1234
import crypto from 'node:crypto';
import { readFile } from 'node:fs/promises';
import bcrypt from 'bcryptjs';
import { Category } from './models/Category.js';
import { MenuItem } from './models/MenuItem.js';
import { Coupon } from './models/Coupon.js';
import { Settings } from './models/Settings.js';
import { User } from './models/User.js';
import { Order } from './models/Order.js';
import { Review } from './models/Review.js';

const demo = JSON.parse(await readFile(new URL('./seed/demoData.json', import.meta.url), 'utf8'));

export const DEMO_ACCOUNTS = [
  { name: 'FoodHub Admin', email: 'admin@foodhub.com', phone: '0300-1234567', password: 'Admin123', role: 'admin' },
  { name: 'Sara Khan (Demo)', email: 'sara@foodhub.com', phone: '0300-7654321', password: 'Demo1234', role: 'customer' },
];

const daysAgo = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

// Adds the demo data only when the database has no users yet. Returns true if it did.
export async function seedIfEmpty() {
  if (await User.exists({})) return false;

  const users = {};
  for (const { password, ...account } of DEMO_ACCOUNTS) {
    users[account.email] = await User.create({ ...account, passwordHash: await bcrypt.hash(password, 10) });
  }

  await Category.insertMany(demo.categories.map((c, position) => ({ ...c, key: c.name.toLowerCase(), position })));

  // The original pages used ids like "item-1"; the database makes its own
  const dishIds = {};
  const dishes = await MenuItem.insertMany(demo.menu.map(({ id: _oldId, ...dish }, position) => ({ ...dish, position })));
  demo.menu.forEach((dish, i) => (dishIds[dish.id] = String(dishes[i]._id)));

  await Coupon.insertMany(demo.coupons);
  await Settings.create({ _id: 'restaurant', ...demo.settings });

  const sara = users['sara@foodhub.com'];
  const orders = [
    ...demo.orders,
    // So the demo customer's profile has an order history
    {
      id: 'FH-102405',
      customerName: sara.name,
      phone: sara.phone,
      email: sara.email,
      address: 'Flat 3, Block 2, Gulshan-e-Iqbal',
      city: 'Karachi',
      instructions: '',
      orderType: 'Delivery',
      tableNumber: '',
      paymentMethod: 'Cash on Delivery',
      items: [{ itemId: 'item-15', name: 'Karachi Special Mutton Biryani', price: 1150, qty: 1, size: 'Single Serving', addons: [] }],
      subtotal: 1150,
      deliveryFee: 150,
      discount: 0,
      couponCode: '',
      total: 1300,
      status: 'Delivered',
      daysAgo: 3,
      userId: sara._id,
    },
  ];
  for (const { id, daysAgo: age, ...order } of orders) {
    const created = daysAgo(age);
    await Order.create({
      ...order,
      orderId: id,
      accessKey: crypto.randomBytes(16).toString('hex'),
      items: order.items.map((line) => ({ ...line, itemId: dishIds[line.itemId] })),
      createdAt: created,
      updatedAt: created,
    });
  }

  for (const [oldId, reviews] of Object.entries(demo.reviews)) {
    await Review.insertMany(
      reviews.map((r, i) => ({ itemId: dishIds[oldId], author: r.author, rating: r.rating, text: r.text, createdAt: daysAgo(2 + i) }))
    );
  }
  return true;
}
