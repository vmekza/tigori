import { Request, Response, NextFunction } from 'express';
import { logEvent } from '../utils/logger';

export function errorHandler(
  err: any,
  req: Request,
  res: Response,
  _next: NextFunction
) {
  logEvent('error', 'api_request_failed', {
    method: req.method,
    path: req.path,
    message: err?.message ?? 'Unknown error',
  });

  console.error(err);

  return res.status(500).json({
    error: err?.message ?? 'Internal server error',
  });
}
