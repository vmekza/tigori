import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Coach } from '../models/Coach';
import { asyncHandler } from '../utils/asyncHandler';
import { logEvent } from '../utils/logger';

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

function signToken(coachId: string) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not set');

  return jwt.sign({ coachId }, secret, { expiresIn: '7d' });
}

// POST /auth/register
authRoutes.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { email, password, name } = req.body as RegisterBody;

    if (!email || !password) {
      logEvent('warn', 'validation_failed', {
        route: '/auth/register',
        reason: 'missing_email_or_password',
      });

      return res.status(400).json({ error: 'email and password are required' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const trimmedName = name?.trim();

    const existing = await Coach.findOne({ email: normalizedEmail });
    if (existing) {
      logEvent('warn', 'validation_failed', {
        route: '/auth/register',
        reason: 'email_already_in_use',
        email: normalizedEmail,
      });

      return res.status(409).json({ error: 'Email already in use' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const coach = await Coach.create({
      email: normalizedEmail,
      passwordHash,
      ...(trimmedName ? { name: trimmedName } : {}),
    });

    const token = signToken(coach._id.toString());

    logEvent('info', 'coach_registered', {
      coachId: coach._id.toString(),
    });

    return res.status(201).json({
      coachId: coach._id.toString(),
      token,
    });
  }),
);

// POST /auth/login
authRoutes.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = req.body as LoginBody;

    if (!email || !password) {
      logEvent('warn', 'validation_failed', {
        route: '/auth/login',
        reason: 'missing_email_or_password',
      });

      return res.status(400).json({ error: 'email and password are required' });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const coach = await Coach.findOne({ email: normalizedEmail });
    if (!coach) {
      logEvent('warn', 'validation_failed', {
        route: '/auth/login',
        reason: 'invalid_credentials',
        email: normalizedEmail,
      });

      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const ok = await bcrypt.compare(password, coach.passwordHash);
    if (!ok) {
      logEvent('warn', 'validation_failed', {
        route: '/auth/login',
        reason: 'invalid_credentials',
        coachId: coach._id.toString(),
      });

      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = signToken(coach._id.toString());

    logEvent('info', 'coach_logged_in', {
      coachId: coach._id.toString(),
    });

    return res.json({ token });
  }),
);
