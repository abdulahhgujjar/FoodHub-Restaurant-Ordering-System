import mongoose from 'mongoose';
import { schemaOptions } from './jsonOptions.js';

export const ORDER_TYPES = ['Delivery', 'Takeaway', 'Dine-in'];
export const PAYMENT_METHODS = ['Cash on Delivery', 'Credit/Debit Card (Demo)', 'Easypaisa (Demo)', 'JazzCash (Demo)'];
export const ORDER_STATUSES = ['Order Placed', 'Order Confirmed', 'Preparing Your Food', 'Out for Delivery', 'Delivered', 'Cancelled'];

const lineSchema = new mongoose.Schema(
  {
    itemId: String,
    name: String,
    price: Number, // price of one, including size and add-ons
    qty: Number,
    size: { type: String, default: '' },
    addons: { type: [{ _id: false, id: String, name: String, price: Number }], default: [] },
    instructions: { type: String, default: '' },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    // The number customers see and type into the tracking page, e.g. FH-482913
    orderId: { type: String, required: true, unique: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    // Secret given only to the browser that placed the order, so a guest can
    // track it without an account. Never sent anywhere else.
    accessKey: { type: String, required: true },
    customerName: String,
    phone: String,
    email: String,
    address: String,
    city: String,
    instructions: { type: String, default: '' },
    orderType: { type: String, enum: ORDER_TYPES },
    tableNumber: { type: String, default: '' },
    paymentMethod: { type: String, enum: PAYMENT_METHODS },
    items: [lineSchema],
    subtotal: Number,
    deliveryFee: Number,
    discount: Number,
    couponCode: { type: String, default: '' },
    total: Number,
    status: { type: String, enum: ORDER_STATUSES, default: 'Order Placed' },
  },
  schemaOptions
);

// The storefront knows orders by their FH- number, so that is the "id" it gets
orderSchema.set('toJSON', {
  ...schemaOptions.toJSON,
  transform(doc, json) {
    schemaOptions.toJSON.transform(doc, json);
    json.id = json.orderId;
    delete json.orderId;
    json.userId = json.userId ? String(json.userId) : null;
    return json;
  },
});

export const Order = mongoose.model('Order', orderSchema);
