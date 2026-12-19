// All settings come from environment variables, so the same code runs on a
// laptop, in Docker and in the CI pipeline.
const env = process.env;
const isProduction = env.NODE_ENV === 'production';

if (isProduction && !env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in production');
}

export const config = {
  port: Number(env.PORT) || 4000,
  mongoUrl: env.MONGO_URL || 'mongodb://127.0.0.1:27017/foodhub',
  jwtSecret: env.JWT_SECRET || 'development-only-secret',
  jwtExpiresIn: '8h',
  seedDemo: env.SEED_DEMO ? env.SEED_DEMO === 'true' : !isProduction,
};
