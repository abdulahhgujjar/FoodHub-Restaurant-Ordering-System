import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { User } from '../models/User.js';
import { UnauthorisedError, ConflictError } from '../errors.js';
import { cleanLogin, cleanProfile, cleanRegistration } from '../utils/validation.js';

function createSession(user) {
  const token = jwt.sign({ sub: user.id }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
  return { token, user };
}

// Public registration always makes a customer; admins come from the seed data
export async function createAccount(body, role = 'customer') {
  const { name, email, phone, password } = cleanRegistration(body);
  if (await User.exists({ email })) throw new ConflictError('An account with this email already exists');
  const passwordHash = await bcrypt.hash(password, 10);
  return User.create({ name, email, phone, passwordHash, role });
}

export async function register(body) {
  return createSession(await createAccount(body));
}

export async function login(body) {
  const { email, password } = cleanLogin(body);
  const user = await User.findOne({ email });
  // Same message for both cases, so nobody can discover which emails exist
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new UnauthorisedError('Incorrect email or password');
  }
  return createSession(user);
}

export async function updateProfile(user, body) {
  const { name, phone } = cleanProfile(body);
  user.name = name;
  user.phone = phone;
  return user.save();
}

// Used by both the REST API and the WebSocket server. The user is loaded from
// the database every time, so deleted users and role changes apply at once.
export async function authenticateToken(token) {
  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    throw new UnauthorisedError();
  }
  const user = await User.findById(payload.sub);
  if (!user) throw new UnauthorisedError();
  return user;
}
