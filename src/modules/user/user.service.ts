import { z } from 'zod';
import streamifier from 'streamifier';
import { cloudinary } from '../../config/cloudinary';
import { geocodeCoords } from '../../utils/geocode';
import User, {
  IUser,
  IPhoto,
  IDENTITY_OPTIONS,
  PRONOUNS_OPTIONS,
  POSITION_OPTIONS,
  LOOKING_FOR_OPTIONS,
} from '../../models/User.model';
import { createError } from '../../middlewares/error.middleware';

// ── Age helper ────────────────────────────────────────────────────────────────
const calculateAge = (dob: Date): number => {
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
  return age;
};

// ── Cloudinary stream helper ──────────────────────────────────────────────────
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
          { width: 800, height: 1000, crop: 'limit', quality: 'auto:good' },
        ],
      },
      (error, result) => {
        if (error || !result) reject(error ?? new Error('Cloudinary upload failed.'));
        else resolve({ url: result.secure_url, cloudinaryId: result.public_id });
      },
    );
    streamifier.createReadStream(buffer).pipe(stream);
  });
};

// ─────────────────────────────────────────────────────────────────────────────
// SETUP STEP 1 — Photos
// ─────────────────────────────────────────────────────────────────────────────
export const setupPhotos = async (
  userId: string,
  files: Express.Multer.File[],
): Promise<IUser> => {
  if (!files || files.length === 0)
    throw createError(400, 'Please upload at least one photo.');

  const existing = await User.findById(userId);
  if (existing && existing.photos.length > 0) {
    await Promise.all(
      existing.photos.map((p) =>
        cloudinary.uploader.destroy(p.cloudinaryId).catch(() =>
          console.warn(`[Cloudinary] Could not delete ${p.cloudinaryId}`),
        ),
      ),
    );
  }

  const folder   = `violet/users/${userId}/photos`;
  const uploaded = await Promise.all(files.map((f) => streamUpload(f.buffer, folder)));

  const photos: IPhoto[] = uploaded.map((r, i) => ({
    url: r.url, cloudinaryId: r.cloudinaryId, isPrimary: i === 0,
  }));

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: { photos }, $max: { setupStep: 1 } },
    { new: true },
  );
  if (!user) throw createError(404, 'User not found.');
  return user;
};

// ─────────────────────────────────────────────────────────────────────────────
// SETUP STEP 2 — Basic Info
// ─────────────────────────────────────────────────────────────────────────────
const BasicInfoSchema = z.object({
  name: z
    .string({ required_error: 'Name is required.' })
    .trim()
    .min(2, 'Name must be at least 2 characters.')
    .max(30, 'Name cannot exceed 30 characters.'),

  dateOfBirth: z
    .string({ required_error: 'Date of birth is required.' })
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must be in YYYY-MM-DD format.'),

  height:    z.string().trim().max(20).optional(),
  ethnicity: z.string().trim().max(50).optional(),
});

export const setupBasicInfo = async (
  userId: string,
  body: unknown,
): Promise<IUser> => {
  const parsed = BasicInfoSchema.safeParse(body);
  if (!parsed.success) {
    const message = parsed.error.errors[0].message;
    throw createError(400, message);
  }

  const { name, dateOfBirth, height, ethnicity } = parsed.data;

  const dob = new Date(dateOfBirth);
  if (isNaN(dob.getTime())) throw createError(400, 'Invalid date of birth.');

  const age = calculateAge(dob);
  if (age < 18) throw createError(400, 'You must be at least 18 years old.');
  if (age > 100) throw createError(400, 'Invalid date of birth.');

  const update: Record<string, unknown> = { name, dateOfBirth: dob, age };
  if (height)    update.height    = height;
  if (ethnicity) update.ethnicity = ethnicity;

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: update, $max: { setupStep: 2 } },
    { new: true },
  );
  if (!user) throw createError(404, 'User not found.');
  return user;
};

// ─────────────────────────────────────────────────────────────────────────────
// SETUP STEP 3 — Identity
// ─────────────────────────────────────────────────────────────────────────────
const IdentitySchema = z.object({
  identity: z.enum(IDENTITY_OPTIONS, {
    errorMap: () => ({
      message: `Identity must be one of: ${IDENTITY_OPTIONS.join(', ')}.`,
    }),
  }),

  pronouns: z.enum(PRONOUNS_OPTIONS, {
    errorMap: () => ({
      message: `Pronouns must be one of: ${PRONOUNS_OPTIONS.join(', ')}.`,
    }),
  }),

  position: z.enum(POSITION_OPTIONS, {
    errorMap: () => ({
      message: `Position must be one of: ${POSITION_OPTIONS.join(', ')}.`,
    }),
  }).optional(),
});

export const setupIdentity = async (
  userId: string,
  body: unknown,
): Promise<IUser> => {
  const parsed = IdentitySchema.safeParse(body);
  if (!parsed.success) {
    const message = parsed.error.errors[0].message;
    throw createError(400, message);
  }

  const { identity, pronouns, position } = parsed.data;

  const update: Record<string, unknown> = { identity, pronouns };
  if (position) update.position = position;

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: update, $max: { setupStep: 3 } },
    { new: true },
  );
  if (!user) throw createError(404, 'User not found.');
  return user;
};

// ─────────────────────────────────────────────────────────────────────────────
// SETUP STEP 4 — Bio
// ─────────────────────────────────────────────────────────────────────────────
const BioSchema = z.object({
  bio: z
    .string()
    .trim()
    .max(300, 'Bio cannot exceed 300 characters.')
    .optional()
    .default(''),

  interests: z
    .array(z.string().trim().max(30))
    .max(20, 'You can add up to 20 interests.')
    .optional()
    .default([]),
});

export const setupBio = async (
  userId: string,
  body: unknown,
): Promise<IUser> => {
  const parsed = BioSchema.safeParse(body);
  if (!parsed.success) {
    const message = parsed.error.errors[0].message;
    throw createError(400, message);
  }

  const { bio, interests } = parsed.data;

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: { bio, interests }, $max: { setupStep: 4 } },
    { new: true },
  );
  if (!user) throw createError(404, 'User not found.');
  return user;
};

// ─────────────────────────────────────────────────────────────────────────────
// SETUP STEP 5 — Looking For
// ─────────────────────────────────────────────────────────────────────────────
const LookingForSchema = z.object({
  lookingFor: z
    .array(
      z.enum(LOOKING_FOR_OPTIONS, {
        errorMap: () => ({
          message: `Each item must be one of: ${LOOKING_FOR_OPTIONS.join(', ')}.`,
        }),
      }),
    )
    .min(1, 'Please select at least one option.'),
});

export const setupLookingFor = async (
  userId: string,
  body: unknown,
): Promise<IUser> => {
  const parsed = LookingForSchema.safeParse(body);
  if (!parsed.success) {
    const message = parsed.error.errors[0].message;
    throw createError(400, message);
  }

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: { lookingFor: parsed.data.lookingFor }, $max: { setupStep: 5 } },
    { new: true },
  );
  if (!user) throw createError(404, 'User not found.');
  return user;
};

// ─────────────────────────────────────────────────────────────────────────────
// SETUP STEP 6 — Location
// ─────────────────────────────────────────────────────────────────────────────
const LocationSchema = z.object({
  lat: z.number({ required_error: 'lat is required.' }).min(-90).max(90),
  lng: z.number({ required_error: 'lng is required.' }).min(-180).max(180),
});

export const setupLocation = async (
  userId: string,
  body: unknown,
): Promise<IUser> => {
  const parsed = LocationSchema.safeParse(body);
  if (!parsed.success) {
    const message = parsed.error.errors[0].message;
    throw createError(400, message);
  }

  const { lat, lng } = parsed.data;
  const { city, country } = await geocodeCoords(lat, lng);

  const user = await User.findByIdAndUpdate(
    userId,
    {
      $set: {
        location: { type: 'Point', coordinates: [lng, lat] },
        city,
        country,
        setupComplete: true,
      },
      $max: { setupStep: 6 },
    },
    { new: true },
  );
  if (!user) throw createError(404, 'User not found.');
  return user;
};

// ─────────────────────────────────────────────────────────────────────────────
// PHOTO MANAGEMENT (Step 2.2)
// ─────────────────────────────────────────────────────────────────────────────
const MAX_PHOTOS = 6;

// POST /api/users/me/photos — add photo(s) to existing profile
export const addPhotos = async (
  userId: string,
  files: Express.Multer.File[],
): Promise<IUser> => {
  if (!files || files.length === 0)
    throw createError(400, 'Please upload at least one photo.');

  const user = await User.findById(userId);
  if (!user || user.isDeleted) throw createError(404, 'User not found.');

  if (user.photos.length + files.length > MAX_PHOTOS)
    throw createError(400, `Maximum ${MAX_PHOTOS} photos allowed. You currently have ${user.photos.length}.`);

  const folder   = `violet/users/${userId}/photos`;
  const uploaded = await Promise.all(files.map((f) => streamUpload(f.buffer, folder)));

  const newPhotos: IPhoto[] = uploaded.map((r) => ({
    url: r.url,
    cloudinaryId: r.cloudinaryId,
    isPrimary: false,
  }));

  // If user has no photos yet, mark first upload as primary
  if (user.photos.length === 0 && newPhotos.length > 0) {
    newPhotos[0].isPrimary = true;
  }

  const updated = await User.findByIdAndUpdate(
    userId,
    { $push: { photos: { $each: newPhotos } } },
    { new: true },
  );
  if (!updated) throw createError(404, 'User not found.');
  return updated;
};

// DELETE /api/users/me/photos/:cloudinaryId — remove a photo
export const deletePhoto = async (
  userId: string,
  cloudinaryId: string,
): Promise<IUser> => {
  const user = await User.findById(userId);
  if (!user || user.isDeleted) throw createError(404, 'User not found.');

  const photo = user.photos.find((p) => p.cloudinaryId === cloudinaryId);
  if (!photo) throw createError(404, 'Photo not found.');

  if (user.photos.length === 1)
    throw createError(400, 'You must keep at least 1 photo.');

  // Delete from Cloudinary
  await cloudinary.uploader.destroy(cloudinaryId).catch(() =>
    console.warn(`[Cloudinary] Could not delete ${cloudinaryId}`),
  );

  let remaining = user.photos.filter((p) => p.cloudinaryId !== cloudinaryId);

  // If deleted photo was primary, promote the first remaining photo
  if (photo.isPrimary && remaining.length > 0) {
    remaining[0] = { ...remaining[0], isPrimary: true };
  }

  const updated = await User.findByIdAndUpdate(
    userId,
    { $set: { photos: remaining } },
    { new: true },
  );
  if (!updated) throw createError(404, 'User not found.');
  return updated;
};

// PUT /api/users/me/photos/reorder — reorder photos by cloudinaryId array
export const reorderPhotos = async (
  userId: string,
  body: unknown,
): Promise<IUser> => {
  const parsed = z
    .object({ order: z.array(z.string()).min(1) })
    .safeParse(body);

  if (!parsed.success)
    throw createError(400, 'order must be a non-empty array of cloudinaryIds.');

  const { order } = parsed.data;
  const user = await User.findById(userId);
  if (!user || user.isDeleted) throw createError(404, 'User not found.');

  const currentIds = user.photos.map((p) => p.cloudinaryId).sort();
  const incomingIds = [...order].sort();

  if (
    currentIds.length !== incomingIds.length ||
    currentIds.join() !== incomingIds.join()
  ) {
    throw createError(400, 'Photo IDs do not match your current photos.');
  }

  const photoMap = new Map(user.photos.map((p) => [p.cloudinaryId, p]));
  const reordered: IPhoto[] = order.map((id, i) => ({
    ...photoMap.get(id)!,
    isPrimary: i === 0,
  }));

  const updated = await User.findByIdAndUpdate(
    userId,
    { $set: { photos: reordered } },
    { new: true },
  );
  if (!updated) throw createError(404, 'User not found.');
  return updated;
};

// PUT /api/users/me/photos/:cloudinaryId/primary — set a photo as primary
export const setPrimaryPhoto = async (
  userId: string,
  cloudinaryId: string,
): Promise<IUser> => {
  const user = await User.findById(userId);
  if (!user || user.isDeleted) throw createError(404, 'User not found.');

  const photo = user.photos.find((p) => p.cloudinaryId === cloudinaryId);
  if (!photo) throw createError(404, 'Photo not found.');

  // Move target photo to front, clear isPrimary on all others
  const reordered: IPhoto[] = [
    { ...photo, isPrimary: true },
    ...user.photos
      .filter((p) => p.cloudinaryId !== cloudinaryId)
      .map((p) => ({ ...p, isPrimary: false })),
  ];

  const updated = await User.findByIdAndUpdate(
    userId,
    { $set: { photos: reordered } },
    { new: true },
  );
  if (!updated) throw createError(404, 'User not found.');
  return updated;
};

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/users/me — Account Deletion (Step 2.3)
// ─────────────────────────────────────────────────────────────────────────────
export const deleteAccount = async (
  userId: string,
  accessToken: string,
): Promise<void> => {
  const user = await User.findById(userId);
  if (!user || user.isDeleted) throw createError(404, 'User not found.');

  // Delete all photos from Cloudinary (best-effort, don't fail if one errors)
  if (user.photos.length > 0) {
    await Promise.all(
      user.photos.map((p) =>
        cloudinary.uploader.destroy(p.cloudinaryId).catch(() =>
          console.warn(`[Cloudinary] Could not delete ${p.cloudinaryId}`),
        ),
      ),
    );
  }

  // Soft-delete: mark deleted and wipe personal data
  await User.findByIdAndUpdate(userId, {
    $set: {
      isDeleted:     true,
      setupComplete: false,
      photos:        [],
      name:          undefined,
      dateOfBirth:   undefined,
      age:           undefined,
      height:        undefined,
      ethnicity:     undefined,
      identity:      undefined,
      pronouns:      undefined,
      position:      undefined,
      bio:           '',
      interests:     [],
      lookingFor:    [],
      location:      undefined,
      city:          undefined,
      country:       undefined,
    },
  });

  // Blacklist the current access token so it can't be reused
  const { logout: blacklistToken } = await import('../auth/auth.service');
  await blacklistToken(accessToken);
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/users/me
// ─────────────────────────────────────────────────────────────────────────────
export const getMe = async (userId: string): Promise<IUser> => {
  const user = await User.findById(userId).select('-__v');
  if (!user || user.isDeleted) throw createError(404, 'User not found.');
  return user;
};

// ─────────────────────────────────────────────────────────────────────────────
// PUT /api/users/me — Edit editable profile fields
// ─────────────────────────────────────────────────────────────────────────────
const LOCKED_FIELDS = ['name', 'dateOfBirth', 'age', 'phone'] as const;

const EditProfileSchema = z.object({
  bio: z.string().trim().max(300, 'Bio cannot exceed 300 characters.').optional(),
  interests: z
    .array(z.string().trim().max(30))
    .max(20, 'You can add up to 20 interests.')
    .optional(),
  lookingFor: z
    .array(
      z.enum(LOOKING_FOR_OPTIONS, {
        errorMap: () => ({ message: `Each item must be one of: ${LOOKING_FOR_OPTIONS.join(', ')}.` }),
      }),
    )
    .min(1, 'Please select at least one option.')
    .optional(),
  pronouns: z.enum(PRONOUNS_OPTIONS, {
    errorMap: () => ({ message: `Pronouns must be one of: ${PRONOUNS_OPTIONS.join(', ')}.` }),
  }).optional(),
  position: z.enum(POSITION_OPTIONS, {
    errorMap: () => ({ message: `Position must be one of: ${POSITION_OPTIONS.join(', ')}.` }),
  }).optional(),
  height:    z.string().trim().max(20).optional(),
  ethnicity: z.string().trim().max(50).optional(),
  hasPlace:  z.boolean().optional(),
});

export const editProfile = async (
  userId: string,
  body: Record<string, unknown>,
): Promise<IUser> => {
  // Reject locked fields
  for (const field of LOCKED_FIELDS) {
    if (field in body) {
      throw createError(400, `"${field}" cannot be changed after setup.`);
    }
  }

  const parsed = EditProfileSchema.safeParse(body);
  if (!parsed.success) {
    throw createError(400, parsed.error.errors[0].message);
  }

  const update: Record<string, unknown> = {};
  const data = parsed.data;
  if (data.bio        !== undefined) update.bio        = data.bio;
  if (data.interests  !== undefined) update.interests  = data.interests;
  if (data.lookingFor !== undefined) update.lookingFor = data.lookingFor;
  if (data.pronouns   !== undefined) update.pronouns   = data.pronouns;
  if (data.position   !== undefined) update.position   = data.position;
  if (data.height     !== undefined) update.height     = data.height;
  if (data.ethnicity  !== undefined) update.ethnicity  = data.ethnicity;
  if (data.hasPlace   !== undefined) update.hasPlace   = data.hasPlace;

  if (Object.keys(update).length === 0) {
    // Nothing to update — just return the current profile
    const user = await User.findById(userId).select('-__v');
    if (!user || user.isDeleted) throw createError(404, 'User not found.');
    return user;
  }

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: update },
    { new: true },
  ).select('-__v');
  if (!user || user.isDeleted) throw createError(404, 'User not found.');
  return user;
};

// ─────────────────────────────────────────────────────────────────────────────
// PUT /api/users/me/settings
// ─────────────────────────────────────────────────────────────────────────────
const SettingsSchema = z.object({
  showDistance: z.boolean().optional(),
  isInvisible:  z.boolean().optional(),
  hasPlace:     z.boolean().optional(),
});

export const editSettings = async (
  userId: string,
  body: unknown,
): Promise<IUser> => {
  const parsed = SettingsSchema.safeParse(body);
  if (!parsed.success) {
    throw createError(400, parsed.error.errors[0].message);
  }

  const update: Record<string, unknown> = {};
  const data = parsed.data;
  if (data.showDistance !== undefined) update.showDistance = data.showDistance;
  if (data.isInvisible  !== undefined) update.isInvisible  = data.isInvisible;
  if (data.hasPlace     !== undefined) update.hasPlace     = data.hasPlace;

  if (Object.keys(update).length === 0) {
    const user = await User.findById(userId).select('-__v');
    if (!user || user.isDeleted) throw createError(404, 'User not found.');
    return user;
  }

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: update },
    { new: true },
  ).select('-__v');
  if (!user || user.isDeleted) throw createError(404, 'User not found.');
  return user;
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/users/:id — View another user's profile
// ─────────────────────────────────────────────────────────────────────────────
export const getProfile = async (
  viewerId: string,
  targetId: string,
): Promise<IUser> => {
  const user = await User.findById(targetId).select(
    '-__v -phone -phoneVerified -setupStep -setupComplete -isDeleted -showDistance -isInvisible',
  );
  if (!user || user.isDeleted) throw createError(404, 'User not found.');

  // Increment profileViews only when someone else views the profile
  if (viewerId !== targetId) {
    await User.findByIdAndUpdate(targetId, { $inc: { profileViews: 1 } });
  }

  return user;
};
