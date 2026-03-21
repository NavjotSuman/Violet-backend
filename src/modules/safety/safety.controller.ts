import { Request, Response, NextFunction } from 'express';
import * as safetyService from './safety.service';

// ── POST /api/safety/block/:userId ────────────────────────────────────────────
export const blockUser = async (
  req: Request, res: Response, next: NextFunction,
): Promise<void> => {
  try {
    await safetyService.blockUser(req.user!.userId, req.params.userId);
    res.status(200).json({ success: true, message: 'User blocked.' });
  } catch (err) { next(err); }
};

// ── DELETE /api/safety/block/:userId ──────────────────────────────────────────
export const unblockUser = async (
  req: Request, res: Response, next: NextFunction,
): Promise<void> => {
  try {
    await safetyService.unblockUser(req.user!.userId, req.params.userId);
    res.status(200).json({ success: true, message: 'User unblocked.' });
  } catch (err) { next(err); }
};

// ── GET /api/safety/blocked ───────────────────────────────────────────────────
export const getBlockedUsers = async (
  req: Request, res: Response, next: NextFunction,
): Promise<void> => {
  try {
    const blocked = await safetyService.getBlockedUsers(req.user!.userId);
    res.status(200).json({ success: true, blocked });
  } catch (err) { next(err); }
};

// ── POST /api/safety/report ───────────────────────────────────────────────────
export const submitReport = async (
  req: Request, res: Response, next: NextFunction,
): Promise<void> => {
  try {
    await safetyService.submitReport(req.user!.userId, req.body);
    res.status(200).json({ success: true, message: 'Report submitted. Thank you.' });
  } catch (err) { next(err); }
};
