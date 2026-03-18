import { Request, Response, NextFunction } from 'express';
import * as userService from './user.service';
import { uploadPhotos } from '../../middlewares/upload.middleware';

// ── POST /api/users/setup/photos ──────────────────────────────────────────────
export const setupPhotos = (req: Request, res: Response, next: NextFunction): void => {
  uploadPhotos(req, res, async (multerErr) => {
    try {
      if (multerErr) {
        res.status(400).json({ success: false, message: multerErr.message });
        return;
      }
      const user = await userService.setupPhotos(
        req.user!.userId,
        req.files as Express.Multer.File[],
      );
      res.status(200).json({
        success: true,
        message: 'Photos uploaded successfully.',
        photos: user.photos,
        setupStep: user.setupStep,
      });
    } catch (err) {
      next(err);
    }
  });
};

// ── POST /api/users/setup/basic-info ─────────────────────────────────────────
export const setupBasicInfo = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await userService.setupBasicInfo(req.user!.userId, req.body);
    res.status(200).json({
      success: true,
      message: 'Basic info saved.',
      name: user.name,
      age: user.age,
      setupStep: user.setupStep,
    });
  } catch (err) {
    next(err);
  }
};

// ── POST /api/users/setup/identity ───────────────────────────────────────────
export const setupIdentity = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await userService.setupIdentity(req.user!.userId, req.body);
    res.status(200).json({
      success: true,
      message: 'Identity saved.',
      identity: user.identity,
      pronouns: user.pronouns,
      position: user.position,
      setupStep: user.setupStep,
    });
  } catch (err) {
    next(err);
  }
};

// ── POST /api/users/setup/bio ─────────────────────────────────────────────────
export const setupBio = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await userService.setupBio(req.user!.userId, req.body);
    res.status(200).json({
      success: true,
      message: 'Bio saved.',
      bio: user.bio,
      interests: user.interests,
      setupStep: user.setupStep,
    });
  } catch (err) {
    next(err);
  }
};

// ── POST /api/users/setup/looking-for ────────────────────────────────────────
export const setupLookingFor = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await userService.setupLookingFor(req.user!.userId, req.body);
    res.status(200).json({
      success: true,
      message: 'Looking for saved.',
      lookingFor: user.lookingFor,
      setupStep: user.setupStep,
    });
  } catch (err) {
    next(err);
  }
};

// ── POST /api/users/setup/location ───────────────────────────────────────────
export const setupLocation = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await userService.setupLocation(req.user!.userId, req.body);
    res.status(200).json({
      success: true,
      message: 'Location saved.',
      city: user.city,
      country: user.country,
      setupStep: user.setupStep,
      setupComplete: user.setupComplete,
    });
  } catch (err) {
    next(err);
  }
};

// ── DELETE /api/users/me ──────────────────────────────────────────────────────
export const deleteAccount = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const token = (req.headers.authorization as string).split(' ')[1];
    await userService.deleteAccount(req.user!.userId, token);
    res.status(200).json({ success: true, message: 'Account deleted successfully.' });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/users/me ─────────────────────────────────────────────────────────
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

// ── POST /api/users/me/photos ─────────────────────────────────────────────────
export const addPhotos = (req: Request, res: Response, next: NextFunction): void => {
  uploadPhotos(req, res, async (multerErr) => {
    try {
      if (multerErr) {
        res.status(400).json({ success: false, message: multerErr.message });
        return;
      }
      const user = await userService.addPhotos(
        req.user!.userId,
        req.files as Express.Multer.File[],
      );
      res.status(200).json({ success: true, message: 'Photos added.', photos: user.photos });
    } catch (err) {
      next(err);
    }
  });
};

// ── DELETE /api/users/me/photos/:cloudinaryId ─────────────────────────────────
export const deletePhoto = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await userService.deletePhoto(req.user!.userId, req.params.cloudinaryId);
    res.status(200).json({ success: true, message: 'Photo deleted.', photos: user.photos });
  } catch (err) {
    next(err);
  }
};

// ── PUT /api/users/me/photos/reorder ─────────────────────────────────────────
export const reorderPhotos = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await userService.reorderPhotos(req.user!.userId, req.body);
    res.status(200).json({ success: true, message: 'Photos reordered.', photos: user.photos });
  } catch (err) {
    next(err);
  }
};

// ── PUT /api/users/me/photos/:cloudinaryId/primary ────────────────────────────
export const setPrimaryPhoto = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await userService.setPrimaryPhoto(req.user!.userId, req.params.cloudinaryId);
    res.status(200).json({ success: true, message: 'Primary photo updated.', photos: user.photos });
  } catch (err) {
    next(err);
  }
};

// ── PUT /api/users/me ─────────────────────────────────────────────────────────
export const editProfile = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await userService.editProfile(req.user!.userId, req.body as Record<string, unknown>);
    res.status(200).json({ success: true, message: 'Profile updated.', user });
  } catch (err) {
    next(err);
  }
};

// ── PUT /api/users/me/settings ────────────────────────────────────────────────
export const editSettings = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await userService.editSettings(req.user!.userId, req.body);
    res.status(200).json({ success: true, message: 'Settings updated.', user });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/users/:id ────────────────────────────────────────────────────────
export const getProfile = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await userService.getProfile(req.user!.userId, req.params.id);
    res.status(200).json({ success: true, user });
  } catch (err) {
    next(err);
  }
};
