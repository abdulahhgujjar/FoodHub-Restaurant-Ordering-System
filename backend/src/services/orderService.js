import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { Order } from '../models/Order.js';
import { MenuItem } from '../models/MenuItem.js';
import { Coupon } from '../models/Coupon.js';
import { getSettings } from '../models/Settings.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../errors.js';
import { events } from '../events.js';
import { cleanOrder, cleanStatus } from '../utils/validation.js';
import { orderTotals, priceLine } from '../utils/pricing.js';

// Customers may cancel only before the kitchen starts cooking
export const CANCELLABLE = ['Order Placed', 'Order Confirmed'];

// user is null for guests (the storefront lets anyone order)
export async function createOrder(body, user) {
  const data = cleanOrder(body);

  const ids = data.items.map((l) => l.itemId).filter((id) => mongoose.isValidObjectId(id));
  const dishes = new Map((await MenuItem.find({ _id: { $in: ids } })).map((d) => [String(d._id), d]));
  const lines = data.items.map((line) => priceLine(line, dishes.get(line.itemId)));

  let coupon = null;
  if (data.couponCode) {
    coupon = await Coupon.findOne({ code: data.couponCode, active: true });
    if (!coupon) throw new ValidationError(`Coupon ${data.couponCode} is not valid any more`);
  }
  const settings = await getSettings();
  const totals = orderTotals({ lines, orderType: data.orderType, coupon, settings });
  if (coupon && totals.discount === 0) {
    throw new ValidationError(`Minimum subtotal of Rs. ${coupon.minOrder.toLocaleString('en')} required for ${coupon.code}`);
  }

  const order = await insertWithUniqueNumber({
    ...data,
    address: placeFor(data),
    items: lines,
    ...totals,
    couponCode: totals.discount ? coupon.code : '',
    userId: user?._id ?? null,
    accessKey: crypto.randomBytes(16).toString('hex'),
  });
  events.emit('order:created', order);
  // The browser that placed the order gets its key, so it can track it later
  return { ...order.toJSON(), accessKey: order.accessKey };
}

// What the receipt shows as the destination
function placeFor({ orderType, address, tableNumber }) {
  if (orderType === 'Delivery') return address;
  if (orderType === 'Takeaway') return 'Takeaway Pickup Counter';
  return `Table ${tableNumber}`;
}

// Order numbers look like FH-482913. Random, so they cannot be guessed from
// another order's number; the unique index catches the rare repeat.
async function insertWithUniqueNumber(data) {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await Order.create({ ...data, orderId: `FH-${crypto.randomInt(100000, 1000000)}` });
    } catch (err) {
      if (err.code !== 11000) throw err;
    }
  }
  throw new Error('Could not create a unique order number');
}

export function listAllOrders() {
  return Order.find().sort({ createdAt: -1 });
}

export function listCustomerOrders(userId) {
  return Order.find({ userId }).sort({ createdAt: -1 });
}

async function findOrder(orderId) {
  const order = typeof orderId === 'string' ? await Order.findOne({ orderId: orderId.trim().toUpperCase() }) : null;
  if (!order) throw new NotFoundError(`Order "${String(orderId)}" was not found`);
  return order;
}

// Orders hold personal details, so only an admin, the customer who placed
// it, or the browser holding its access key may see it.
export function canSee(order, { user, key }) {
  if (user?.role === 'admin') return true;
  if (user && order.userId && String(order.userId) === String(user._id)) return true;
  return typeof key === 'string' && key.length > 0 && safeEqual(key, order.accessKey);
}

function safeEqual(a, b) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export async function getOrder(orderId, viewer) {
  const order = await findOrder(orderId);
  // Same answer as "not found", so order numbers cannot be probed
  if (!canSee(order, viewer)) throw new NotFoundError(`Order "${String(orderId).trim().toUpperCase()}" was not found`);
  return order;
}

export async function updateStatus(orderId, status) {
  const next = cleanStatus(status);
  const order = await findOrder(orderId);
  order.status = next;
  await order.save();
  events.emit('order:updated', order);
  return order;
}

export async function cancelOrder(orderId, viewer) {
  const order = await getOrder(orderId, viewer);
  if (viewer.user?.role !== 'admin' && !CANCELLABLE.includes(order.status)) {
    throw new ForbiddenError('This order is already being prepared and can no longer be cancelled');
  }
  if (order.status === 'Cancelled') return order;
  order.status = 'Cancelled';
  await order.save();
  events.emit('order:updated', order);
  return order;
}
