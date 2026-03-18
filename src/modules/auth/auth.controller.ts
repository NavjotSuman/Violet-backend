import { Request, Response, NextFunction } from 'express';
import * as authService from './auth.service';

// POST /api/auth/send-otp
export const sendOtp = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { phone } = req.body;

    if (!phone || typeof phone !== 'string' || phone.trim() === '') {
      res.status(400).json({ success: false, message: 'Phone number is required.' });
      return;
    }

    // Must include country code e.g. +919855047862
    const normalised = phone.trim();
    if (!/^\+\d{10,15}$/.test(normalised)) {
      res.status(400).json({ success: false, message: 'Phone number must include country code (e.g. +919855047862).' });
      return;
    }

    const otp = await authService.sendOtp(normalised);

    // Return OTP in response body only in development
    const payload: Record<string, unknown> = {
      success: true,
      message: 'OTP sent successfully.',
      expiresIn: 300,
    };
    if (process.env.NODE_ENV === 'development') {
      payload.otp = otp; // remove when MSG91 is wired up
    }

    res.status(200).json(payload);
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/verify-otp
export const verifyOtp = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { phone, code } = req.body;

    if (!phone || !code) {
      res.status(400).json({ success: false, message: 'Phone and OTP code are required.' });
      return;
    }

    const normalised = String(phone).trim();
    if (!/^\+\d{10,15}$/.test(normalised)) {
      res.status(400).json({ success: false, message: 'Phone number must include country code (e.g. +919855047862).' });
      return;
    }

    const result = await authService.verifyOtp(normalised, String(code).trim());

    res.status(200).json({
      success: true,
      message: result.isNewUser ? 'Account created successfully.' : 'Login successful.',
      ...result,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/refresh
export const refresh = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      res.status(400).json({ success: false, message: 'Refresh token is required.' });
      return;
    }

    const accessToken = await authService.refreshTokens(refreshToken);

    res.status(200).json({ success: true, accessToken });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/logout
export const logout = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    // Token was already validated by protect middleware
    const token = req.headers.authorization?.split(' ')[1] as string;
    await authService.logout(token);

    res.status(200).json({ success: true, message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
};
