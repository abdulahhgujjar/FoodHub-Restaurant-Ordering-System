// npm run db:reset — deletes everything and puts the demo data back.
import mongoose from 'mongoose';
import { config } from './config.js';
import { seedIfEmpty } from './seed.js';

await mongoose.connect(config.mongoUrl);
await mongoose.connection.dropDatabase();
await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
await seedIfEmpty();
console.log(`Database ${mongoose.connection.name} reset with the demo data`);
await mongoose.disconnect();
