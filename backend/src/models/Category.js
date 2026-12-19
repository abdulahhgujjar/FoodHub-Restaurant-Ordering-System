import mongoose from 'mongoose';
import { schemaOptions } from './jsonOptions.js';

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    // Lower-case copy of the name, so "Pizza" and "pizza" count as the same category
    key: { type: String, required: true, unique: true },
    icon: { type: String, default: 'fa-utensils' },
    position: { type: Number, default: 0 },
  },
  schemaOptions
);

categorySchema.set('toJSON', {
  ...schemaOptions.toJSON,
  transform(doc, json) {
    schemaOptions.toJSON.transform(doc, json);
    delete json.key;
    return json;
  },
});

export const Category = mongoose.model('Category', categorySchema);
