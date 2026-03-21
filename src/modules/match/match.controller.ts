import { Request, Response, NextFunction } from 'express';
import * as matchService from './match.service';

// ── GET /api/match/discover ───────────────────────────────────────────────────
export const discover = async (
  req: Request, res: Response, next: NextFunction,
): Promise<void> => {
  try {
    const result = await matchService.discover(req.user!.userId, req.query);
    res.status(200).json({ success: true, ...result });
  } catch (err) { next(err); }
};

// ── POST /api/match/like/:userId ──────────────────────────────────────────────
export const likeUser = async (
  req: Request, res: Response, next: NextFunction,
): Promise<void> => {
  try {
    const result = await matchService.likeUser(req.user!.userId, req.params.userId);
    res.status(200).json({ success: true, ...result });
  } catch (err) { next(err); }
};

// ── DELETE /api/match/like/:userId ────────────────────────────────────────────
export const unlikeUser = async (
  req: Request, res: Response, next: NextFunction,
): Promise<void> => {
  try {
    await matchService.unlikeUser(req.user!.userId, req.params.userId);
    res.status(200).json({ success: true, message: 'Like removed.' });
  } catch (err) { next(err); }
};

// ── GET /api/match/favorites ──────────────────────────────────────────────────
export const getFavorites = async (
  req: Request, res: Response, next: NextFunction,
): Promise<void> => {
  try {
    const favorites = await matchService.getFavorites(req.user!.userId);
    res.status(200).json({ success: true, favorites });
  } catch (err) { next(err); }
};

// ── POST /api/match/favorites/:userId ─────────────────────────────────────────
export const addFavorite = async (
  req: Request, res: Response, next: NextFunction,
): Promise<void> => {
  try {
    await matchService.addFavorite(req.user!.userId, req.params.userId);
    res.status(200).json({ success: true, message: 'Added to favourites.' });
  } catch (err) { next(err); }
};

// ── DELETE /api/match/favorites/:userId ───────────────────────────────────────
export const removeFavorite = async (
  req: Request, res: Response, next: NextFunction,
): Promise<void> => {
  try {
    await matchService.removeFavorite(req.user!.userId, req.params.userId);
    res.status(200).json({ success: true, message: 'Removed from favourites.' });
  } catch (err) { next(err); }
};
