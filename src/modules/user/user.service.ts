import streamifier from 'streamifier';
import { cloudinary } from '../../config/cloudinary';
import User, { IUser, IPhoto } from '../../models/User.model';
import { createError } from '../../middlewares/error.middleware';

// ── Cloudinary helper ─────────────────────────────────────────────────────────
const streamUpload = (
  buffer: Buffer,
  folder: string,
): Promise<{ url: string; cloudinaryId: string }> => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        transformation: [
          // Resize to max 800×1000, auto quality — keeps files lean
          { width: 800, height: 1000, crop: 'limit', quality: 'auto:good' },
        ],
      },
      (error, result) => {
        if (error || !result) {
          reject(error ?? new Error('Cloudinary upload failed.'));
        } else {
          resolve({ url: result.secure_url, cloudinaryId: result.public_id });
        }
      },
    );
    streamifier.createReadStream(buffer).pipe(stream);
  });
};

// ── Setup Step 1 — Upload photos ──────────────────────────────────────────────
export const setupPhotos = async (
  userId: string,
  files: Express.Multer.File[],
): Promise<IUser> => {
  if (!files || files.length === 0) {
    throw createError(400, 'Please upload at least one photo.');
  }

  // Delete any existing photos from Cloudinary before replacing
  const existing = await User.findById(userId);
  if (existing && existing.photos.length > 0) {
    await Promise.all(
      existing.photos.map((p) =>
        cloudinary.uploader.destroy(p.cloudinaryId).catch(() => {
          // Non-fatal — log but don't fail the request
          console.warn(`[Cloudinary] Could not delete ${p.cloudinaryId}`);
        }),
      ),
    );
  }

  // Upload all new photos in parallel
  const folder = `violet/users/${userId}/photos`;
  const uploaded = await Promise.all(
    files.map((file) => streamUpload(file.buffer, folder)),
  );

  // Build photo objects — first one is always primary
  const photos: IPhoto[] = uploaded.map((result, index) => ({
    url:          result.url,
    cloudinaryId: result.cloudinaryId,
    isPrimary:    index === 0,
  }));

  // Save to user — use $max so setupStep only ever increases
  const user = await User.findByIdAndUpdate(
    userId,
    {
      $set:  { photos },
      $max:  { setupStep: 1 },
    },
    { new: true },
  );

  if (!user) throw createError(404, 'User not found.');
  return user;
};

// ── GET /api/users/me ─────────────────────────────────────────────────────────
export const getMe = async (userId: string): Promise<IUser> => {
  const user = await User.findById(userId).select('-__v');
  if (!user || user.isDeleted) throw createError(404, 'User not found.');
  return user;
};
