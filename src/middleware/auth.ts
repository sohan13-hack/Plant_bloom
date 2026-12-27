import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { getStaffRoleForEmail } from '../db/commerce.ts';
import { adminAuth } from '../lib/firebase-admin.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  staffRole?: 'owner' | 'manager' | 'support';
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty token' });
    return;
  }

  try {
    req.user = await adminAuth.verifyIdToken(token);
    next();
    return;
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid token' });
    return;
  }
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      try {
        req.user = await adminAuth.verifyIdToken(token);
      } catch {
        // Invalid or expired optional token treated as guest
      }
    }
  }
  next();
};

export function requireStaff(allowedRoles: ('owner' | 'manager' | 'support')[] = ['owner', 'manager', 'support']) {
  return async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized: Sign in required' });
      return;
    }
    if (!req.user.email || !req.user.email_verified) {
      res.status(403).json({ error: 'Forbidden: Verified staff email required' });
      return;
    }
    const role = await getStaffRoleForEmail(req.user.email);
    if (!role || !allowedRoles.includes(role)) {
      res.status(403).json({ error: 'Forbidden: Insufficient nursery staff permissions' });
      return;
    }
    req.staffRole = role;
    next();
  };
}
