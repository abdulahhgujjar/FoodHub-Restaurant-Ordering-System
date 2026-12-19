import { User } from '../models/User.js';
import { Order } from '../models/Order.js';

// Customers with how many orders they placed and how much they spent
// (cancelled orders do not count). Orders placed as a guest with the same
// email address are counted too.
export async function listCustomers() {
  const customers = await User.find({ role: 'customer' }).sort({ createdAt: 1 });
  const totals = await Order.aggregate([
    { $match: { status: { $ne: 'Cancelled' } } },
    { $group: { _id: { $toLower: '$email' }, orders: { $sum: 1 }, spent: { $sum: '$total' } } },
  ]);
  const byEmail = new Map(totals.map((t) => [t._id, t]));
  return customers.map((c) => {
    const t = byEmail.get(c.email);
    return { ...c.toJSON(), orders: t?.orders ?? 0, spent: t?.spent ?? 0 };
  });
}
