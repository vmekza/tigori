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

    const coachData: { email: string; passwordHash: string; name?: string } = {
      email: normalizedEmail,
      passwordHash,
    };

    if (trimmedName) coachData.name = trimmedName;

    const coach = await Coach.create(coachData);

    logEvent('info', 'coach_registered', {
      coachId: coach._id.toString(),
    });

    return res.status(201).json({ coachId: coach._id.toString() });
  })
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

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      logEvent('error', 'api_request_failed', {
        route: '/auth/login',
        reason: 'JWT_SECRET_missing',
      });

      return res.status(500).json({ error: 'JWT_SECRET is not set' });
    }

    const token = jwt.sign({ coachId: coach._id.toString() }, secret, {
      expiresIn: '7d',
    });
    logEvent('info', 'coach_logged_in', {
      coachId: coach._id.toString(),
    });

    return res.json({ token });
  })
);
