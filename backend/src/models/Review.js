import mongoose from 'mongoose';
import { schemaOptions } from './jsonOptions.js';

const reviewSchema = new mongoose.Schema(
  {
    itemId: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    author: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    text: { type: String, required: true },
  },
  schemaOptions
);

export const Review = mongoose.model('Review', reviewSchema);
