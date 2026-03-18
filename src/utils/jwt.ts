import jwt from 'jsonwebtoken';

export interface TokenPayload {
  userId: string;
}

export const signAccessToken = (userId: string): string => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return jwt.sign({ userId }, process.env.JWT_ACCESS_SECRET as string, {
    expiresIn: (process.env.JWT_ACCESS_EXPIRES || '15m') as any,
  });
};

export const signRefreshToken = (userId: string): string => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return jwt.sign({ userId }, process.env.JWT_REFRESH_SECRET as string, {
    expiresIn: (process.env.JWT_REFRESH_EXPIRES || '30d') as any,
  });
};

export const verifyAccessToken = (token: string): TokenPayload => {
  return jwt.verify(token, process.env.JWT_ACCESS_SECRET as string) as TokenPayload;
};

export const verifyRefreshToken = (token: string): TokenPayload => {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET as string) as TokenPayload;
};

// Decode without verifying — used to read expiry on logout
export const decodeToken = (token: string): { exp?: number } | null => {
  return jwt.decode(token) as { exp?: number } | null;
};
