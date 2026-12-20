import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

const signToken = (userId, config) =>
  jwt.sign({ sub: userId }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });

export async function register(req, res) {
  const { name, email, password } = req.validated.body;

  const exists = await User.exists({ email });
  if (exists) throw new AppError(409, 'An account with this email already exists');

  const user = await User.create({ name, email, password });
  const token = signToken(user.id, req.app.locals.config);
  res.status(201).json({ user, token });
}

export async function login(req, res) {
  const { email, password } = req.validated.body;

  const user = await User.findOne({ email }).select('+password');
  // Same message for unknown email and wrong password: don't reveal which accounts exist
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError(401, 'Invalid email or password');
  }

  const token = signToken(user.id, req.app.locals.config);
  res.json({ user, token });
}

export async function me(req, res) {
  const user = await User.findById(req.userId);
  if (!user) throw new AppError(401, 'User no longer exists');
  res.json({ user });
}
