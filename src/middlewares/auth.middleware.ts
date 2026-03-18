// Step 1.2 — JWT auth middleware
import { Request, Response, NextFunction } from 'express';
export const protect = (_req: Request, _res: Response, next: NextFunction): void => {
  next(); // placeholder until Step 1.2
};
