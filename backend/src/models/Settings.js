import mongoose from 'mongoose';

// One document holds the restaurant's details and delivery charges
const settingsSchema = new mongoose.Schema(
  {
    _id: { type: String, default: 'restaurant' },
    restaurantName: { type: String, default: 'FoodHub' },
    tagline: { type: String, default: 'Delicious Food, Delivered to Your Door.' },
    address: { type: String, default: '' },
    phone: { type: String, default: '' },
    whatsappNumber: { type: String, default: '' },
    email: { type: String, default: '' },
    deliveryFee: { type: Number, default: 150 },
    freeDeliveryAbove: { type: Number, default: 2500 },
    openingHours: {
      weekdays: { type: String, default: '' },
      friday: { type: String, default: '' },
      weekend: { type: String, default: '' },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, json) {
        delete json._id;
        delete json.__v;
        delete json.createdAt;
        return json;
      },
    },
  }
);

export const Settings = mongoose.model('Settings', settingsSchema);

export async function getSettings() {
  return (await Settings.findById('restaurant')) || Settings.create({ _id: 'restaurant' });
}
