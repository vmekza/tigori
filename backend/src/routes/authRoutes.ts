import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Coach } from '../models/Coach';
import { asyncHandler } from '../utils/asyncHandler';

export const authRoutes = Router();

type RegisterBody = {
  email?: string;
  password?: string;
  name?: string;
};

type LoginBody = {
  email?: string;
  password?: string;
};

// POST /auth/register
authRoutes.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { email, password, name } = req.body as RegisterBody;

    if (!email || !password) {
      return res.status(400).json({ error: 'email and password are required' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const trimmedName = name?.trim();

    const existing = await Coach.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ error: 'Email already in use' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const coachData: { email: string; passwordHash: string; name?: string } = {
      email: normalizedEmail,
      passwordHash,
    };

    if (trimmedName) coachData.name = trimmedName;

    const coach = await Coach.create(coachData);

    return res.status(201).json({ coachId: coach._id.toString() });
  })
);

// POST /auth/login
authRoutes.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = req.body as LoginBody;

    if (!email || !password) {
      return res.status(400).json({ error: 'email and password are required' });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const coach = await Coach.findOne({ email: normalizedEmail });
    if (!coach) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const ok = await bcrypt.compare(password, coach.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return res.status(500).json({ error: 'JWT_SECRET is not set' });
    }

    const token = jwt.sign({ coachId: coach._id.toString() }, secret, {
      expiresIn: '7d',
    });

    return res.json({ token });
  })
);
