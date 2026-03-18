import { Request, Response, NextFunction } from 'express';
import * as userService from './user.service';
import { uploadPhotos } from '../../middlewares/upload.middleware';

// POST /api/users/setup/photos
export const setupPhotos = (req: Request, res: Response, next: NextFunction): void => {
  // Run multer first, then handle the upload
  uploadPhotos(req, res, async (multerErr) => {
    try {
      if (multerErr) {
        // Multer errors: wrong file type, too large, too many files
        res.status(400).json({ success: false, message: multerErr.message });
        return;
      }

      const userId = req.user!.userId;
      const files  = req.files as Express.Multer.File[];

      const user = await userService.setupPhotos(userId, files);

      res.status(200).json({
        success: true,
        message: 'Photos uploaded successfully.',
        photos:  user.photos,
        setupStep: user.setupStep,
      });
    } catch (err) {
      next(err);
    }
  });
};

// GET /api/users/me
export const getMe = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await userService.getMe(req.user!.userId);
    res.status(200).json({ success: true, user });
  } catch (err) {
    next(err);
  }
};
