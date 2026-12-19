import mongoose from 'mongoose';
import { schemaOptions } from './jsonOptions.js';

const sizeSchema = new mongoose.Schema({ label: String, delta: Number }, { _id: false });
const addonSchema = new mongoose.Schema({ id: String, name: String, price: Number }, { _id: false });

const menuItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    // The category's name, as the storefront filters dishes by name
    category: { type: String, required: true },
    price: { type: Number, required: true, min: 1 },
    rating: { type: Number, default: 4.5 },
    popularity: { type: Number, default: 80 },
    available: { type: Boolean, default: true },
    isVeg: { type: Boolean, default: false },
    isBestSeller: { type: Boolean, default: false },
    image: { type: String, default: 'assets/images/food-fallback.svg' },
    description: { type: String, default: '' },
    ingredients: { type: [String], default: [] },
    allergens: { type: [String], default: [] },
    sizes: { type: [sizeSchema], default: [] },
    addons: { type: [addonSchema], default: [] },
    position: { type: Number, default: 0 },
  },
  schemaOptions
);

export const MenuItem = mongoose.model('MenuItem', menuItemSchema);
