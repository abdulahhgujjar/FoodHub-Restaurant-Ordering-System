// Categories, dishes and dish reviews
import { Category } from '../models/Category.js';
import { MenuItem } from '../models/MenuItem.js';
import { Review } from '../models/Review.js';
import { ConflictError, NotFoundError, ValidationError } from '../errors.js';
import { storeUpdated } from '../events.js';
import { cleanCategory, cleanMenuItem, cleanReview } from '../utils/validation.js';

// Add-ons offered with a new dish when the admin does not choose any
export const DEFAULT_ADDONS = [
  { id: 'extra-cheese', name: 'Extra Cheddar Cheese', price: 150 },
  { id: 'jalapenos', name: 'Pickled Jalapeños', price: 80 },
  { id: 'garlic-dip', name: 'Roasted Garlic Mayo Dip', price: 90 },
  { id: 'fries-upgrade', name: 'Side Masala Fries', price: 220 },
];

// ---- Categories ----

export function listCategories() {
  return Category.find().sort({ position: 1, createdAt: 1 });
}

export async function createCategory(body) {
  const data = cleanCategory(body);
  const key = data.name.toLowerCase();
  if (await Category.exists({ key })) throw new ConflictError('Category already exists');
  const position = await Category.countDocuments();
  const category = await Category.create({ ...data, key, position });
  storeUpdated('categories');
  return category;
}

export async function updateCategory(id, body) {
  const data = cleanCategory(body);
  const category = await Category.findById(id);
  if (!category) throw new NotFoundError('Category not found');
  const key = data.name.toLowerCase();
  if (key !== category.key && (await Category.exists({ key }))) throw new ConflictError('Category already exists');
  // Dishes store their category's name, so they move with the rename
  if (category.name !== data.name) await MenuItem.updateMany({ category: category.name }, { category: data.name });
  Object.assign(category, data, { key });
  await category.save();
  storeUpdated('categories');
  return category;
}

// Dishes in a removed category stay on the menu, as before
export async function deleteCategory(id) {
  const category = await Category.findByIdAndDelete(id);
  if (!category) throw new NotFoundError('Category not found');
  storeUpdated('categories');
}

// ---- Dishes ----

export function listMenu() {
  return MenuItem.find().sort({ position: 1, createdAt: 1 });
}

export async function getDish(id) {
  const dish = await MenuItem.findById(id);
  if (!dish) throw new NotFoundError('Dish not found');
  return dish;
}

async function requireCategory(name) {
  if (!(await Category.exists({ key: name.toLowerCase() }))) throw new ValidationError('Choose an existing category');
}

export async function createDish(body) {
  const data = cleanMenuItem(body);
  await requireCategory(data.category);
  // New dishes go to the top of the list, as in the original admin page
  const first = await MenuItem.findOne().sort({ position: 1 });
  const dish = await MenuItem.create({
    rating: 4.8,
    popularity: 85,
    sizes: [],
    addons: DEFAULT_ADDONS,
    ...data,
    ingredients: data.ingredients.length ? data.ingredients : ['Fresh Chef Selection'],
    position: (first?.position ?? 0) - 1,
  });
  storeUpdated('menu');
  return dish;
}

export async function updateDish(id, body) {
  const data = cleanMenuItem(body);
  const dish = await getDish(id);
  if (data.category !== dish.category) await requireCategory(data.category);
  // An empty ingredients box keeps the existing list
  if (!data.ingredients.length) delete data.ingredients;
  Object.assign(dish, data);
  await dish.save();
  storeUpdated('menu');
  return dish;
}

export async function setAvailability(id, available) {
  if (typeof available !== 'boolean') throw new ValidationError('available must be true or false');
  const dish = await getDish(id);
  dish.available = available;
  await dish.save();
  storeUpdated('menu');
  return dish;
}

export async function deleteDish(id) {
  const dish = await MenuItem.findByIdAndDelete(id);
  if (!dish) throw new NotFoundError('Dish not found');
  await Review.deleteMany({ itemId: dish._id });
  storeUpdated('menu');
}

// ---- Reviews ----

// { "<dish id>": [ { author, rating, text, date }, ... newest first ] }
export async function reviewsByDish() {
  const reviews = await Review.find().sort({ createdAt: -1 });
  const map = {};
  for (const r of reviews) {
    const key = String(r.itemId);
    (map[key] ||= []).push(r.toJSON());
  }
  return map;
}

export async function addReview(dishId, body, user) {
  const { rating, text } = cleanReview(body);
  const dish = await getDish(dishId);
  const review = await Review.create({
    itemId: dish._id,
    userId: user?._id ?? null,
    author: user ? user.name : 'FoodHub Guest',
    rating,
    text,
  });
  // The dish's star rating moves towards the average of its reviews
  const [{ avg }] = await Review.aggregate([{ $match: { itemId: dish._id } }, { $group: { _id: null, avg: { $avg: '$rating' } } }]);
  dish.rating = Number(((dish.rating + avg) / 2).toFixed(1));
  await dish.save();
  storeUpdated('reviews');
  return review;
}
