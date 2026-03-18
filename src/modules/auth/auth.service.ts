import { getRedis } from '../../config/redis';
import User, { IUser } from '../../models/User.model';
import { createError } from '../../middlewares/error.middleware';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  decodeToken,
} from '../../utils/jwt';

const OTP_TTL_SECONDS = 5 * 60; // 5 minutes

// ── Send OTP ──────────────────────────────────────────────────────────────────
export const sendOtp = async (phone: string): Promise<string> => {
  const redis = getRedis();

  // Generate random 6-digit OTP
  const otp = Math.floor(100000 + Math.random() * 900000).toString();

  // Store in Redis — overwrites any previous OTP for this number
  await redis.setex(`otp:${phone}`, OTP_TTL_SECONDS, otp);

  // In production this is replaced by MSG91 API call
  console.log(`[DEV] OTP for ${phone} → ${otp}`);

  return otp;
};

// ── Verify OTP ────────────────────────────────────────────────────────────────
export interface VerifyOtpResult {
  accessToken: string;
  refreshToken: string;
  user: IUser;
  isNewUser: boolean;
}

export const verifyOtp = async (
  phone: string,
  code: string,
): Promise<VerifyOtpResult> => {
  const redis = getRedis();

  const storedOtp = await redis.get(`otp:${phone}`);

  if (!storedOtp) {
    throw createError(410, 'OTP has expired. Please request a new one.');
  }

  if (storedOtp !== code) {
    throw createError(400, 'Incorrect OTP. Please try again.');
  }

  // Consume OTP so it cannot be reused
  await redis.del(`otp:${phone}`);

  // Block deleted accounts from logging back in
  const existing = await User.findOne({ phone });
  if (existing?.isDeleted) {
    throw createError(403, 'This account has been deleted.');
  }

  const isNewUser = !existing;

  // Create account if new, otherwise just return existing user
  const user = await User.findOneAndUpdate(
    { phone },
    {
      $set:         { phoneVerified: true },
      $setOnInsert: { setupStep: 0, setupComplete: false },
    },
    { upsert: true, new: true },
  );

  const accessToken  = signAccessToken(user._id.toString());
  const refreshToken = signRefreshToken(user._id.toString());

  return { accessToken, refreshToken, user, isNewUser };
};

// ── Refresh access token ──────────────────────────────────────────────────────
export const refreshTokens = async (
  refreshToken: string,
): Promise<string> => {
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw createError(401, 'Invalid or expired refresh token.');
  }

  const user = await User.findById(payload.userId);
  if (!user || user.isDeleted) {
    throw createError(401, 'User not found.');
  }

  return signAccessToken(payload.userId);
};

// ── Logout — blacklist the access token in Redis ──────────────────────────────
export const logout = async (token: string): Promise<void> => {
  const redis   = getRedis();
  const decoded = decodeToken(token);

  if (!decoded?.exp) return;

  const ttl = decoded.exp - Math.floor(Date.now() / 1000);
  if (ttl > 0) {
    await redis.setex(`blacklist:${token}`, ttl, '1');
  }
};
