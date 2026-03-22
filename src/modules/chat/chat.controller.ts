import { Request, Response, NextFunction } from 'express';
import * as chatService from './chat.service';

// ── GET /api/chat/conversations ───────────────────────────────────────────────
export const getConversations = async (
  req: Request, res: Response, next: NextFunction,
): Promise<void> => {
  try {
    const conversations = await chatService.getConversations(req.user!.userId);
    res.status(200).json({ success: true, conversations });
  } catch (err) { next(err); }
};

// ── GET /api/chat/conversations/:id/messages ──────────────────────────────────
export const getMessages = async (
  req: Request, res: Response, next: NextFunction,
): Promise<void> => {
  try {
    const page = Math.max(0, parseInt(req.query.page as string ?? '0', 10) || 0);
    const messages = await chatService.getMessages(
      req.user!.userId,
      req.params.id,
      page,
    );
    res.status(200).json({ success: true, messages, page });
  } catch (err) { next(err); }
};

// ── PUT /api/chat/conversations/:id/read ──────────────────────────────────────
export const markRead = async (
  req: Request, res: Response, next: NextFunction,
): Promise<void> => {
  try {
    const result = await chatService.markRead(req.user!.userId, req.params.id);
    res.status(200).json({ success: true, ...result });
  } catch (err) { next(err); }
};

// ── DELETE /api/chat/conversations/:id ───────────────────────────────────────
export const deleteConversation = async (
  req: Request, res: Response, next: NextFunction,
): Promise<void> => {
  try {
    await chatService.deleteConversation(req.user!.userId, req.params.id);
    res.status(200).json({ success: true, message: 'Conversation removed.' });
  } catch (err) { next(err); }
};

// ── POST /api/chat/conversations/:id/media ────────────────────────────────────
export const uploadMedia = async (
  req: Request, res: Response, next: NextFunction,
): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({ success: false, message: 'No file uploaded.' });
      return;
    }
    const message = await chatService.uploadMedia(
      req.user!.userId,
      req.params.id,
      req.file,
    );
    res.status(201).json({ success: true, message });
  } catch (err) { next(err); }
};
