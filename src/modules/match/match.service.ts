import mongoose, { Types } from 'mongoose';
import { z } from 'zod';
import User from '../../models/User.model';
import Like from '../../models/Like.model';
import Favorite from '../../models/Favorite.model';
import Conversation from '../../models/Conversation.model';
import { createError } from '../../middlewares/error.middleware';
import { getIO } from '../../socket';

// ─────────────────────────────────────────────────────────────────────────────
// Step 3.1 — Discovery
// ─────────────────────────────────────────────────────────────────────────────

const DiscoverQuerySchema = z.object({
  minAge:      z.coerce.number().min(18).max(100).default(18),
  maxAge:      z.coerce.number().min(18).max(100).default(60),
  maxDistance: z.coerce.number().min(1).max(500).default(50),
  onlineOnly:  z.enum(['true', 'false']).transform(v => v === 'true').default('false'),
  hasPlace:    z.enum(['true', 'false']).transform(v => v === 'true').default('false'),
  identities:  z.string().optional().transform(v => v ? v.split(',') : []),
  lookingFor:  z.string().optional().transform(v => v ? v.split(',') : []),
  sort:        z.enum(['nearby', 'online', 'new']).default('nearby'),
  page:        z.coerce.number().min(0).default(0),
});

const PAGE_SIZE = 20;

export const discover = async (userId: string, rawQuery: unknown) => {
  const parsed = DiscoverQuerySchema.safeParse(rawQuery);
  if (!parsed.success) throw createError(400, parsed.error.errors[0].message);

  const q = parsed.data;
  const me = await User.findById(userId).select('location blockedUsers');
  if (!me || !me.location) throw createError(400, 'Your location is not set. Please enable location first.');

  const blockedIds = (me.blockedUsers ?? []).map(id => new Types.ObjectId(id.toString()));

  // Build the $geoNear pipeline
  // maxDistance=100 means "Anywhere" (frontend slider max) — omit the cap entirely.
  // When maxDistance >= 100, no cap is applied so every profile on Earth can appear.
  const geoNearBase = {
    near:          { type: 'Point', coordinates: (me.location as any).coordinates },
    distanceField: 'distance',    // metres
    spherical:     true,
    query: {
      _id:           { $ne: new Types.ObjectId(userId) },
      isDeleted:     { $ne: true },   // matches false, null, and missing field
      isInvisible:   { $ne: true },   // matches false, null, and missing field
      setupComplete: true,
    },
    ...(q.maxDistance < 100 ? { maxDistance: q.maxDistance * 1000 } : {}), // km → m
  };

  const pipeline: mongoose.PipelineStage[] = [
    { $geoNear: geoNearBase as any },
    // Exclude blocked/blocking users
    {
      $match: {
        _id: { $nin: blockedIds },
        blockedUsers: { $not: { $elemMatch: { $eq: new Types.ObjectId(userId) } } },
      },
    },
  ];

  // Age filter
  if (q.maxAge < 60) {
    pipeline.push({ $match: { age: { $gte: q.minAge, $lte: q.maxAge } } });
  } else {
    pipeline.push({ $match: { age: { $gte: q.minAge } } });
  }

  // Optional filters
  if (q.onlineOnly) pipeline.push({ $match: { isOnline: true } });
  if (q.hasPlace)   pipeline.push({ $match: { hasPlace: true } });
  if (q.identities.length) pipeline.push({ $match: { identity: { $in: q.identities } } });
  if (q.lookingFor.length) pipeline.push({ $match: { lookingFor: { $elemMatch: { $in: q.lookingFor } } } });

  // Sorting
  if (q.sort === 'online') {
    pipeline.push({ $sort: { isOnline: -1, distance: 1 } });
  } else if (q.sort === 'new') {
    pipeline.push({ $sort: { createdAt: -1 } });
  } else {
    pipeline.push({ $sort: { distance: 1 } }); // nearby (default)
  }

  // Pagination
  pipeline.push({ $skip: q.page * PAGE_SIZE });
  pipeline.push({ $limit: PAGE_SIZE });

  // Project — only fields the frontend needs
  pipeline.push({
    $project: {
      id: { $toString: '$_id' },  // string id for frontend compatibility
      name: 1, age: 1, identity: 1, pronouns: 1, position: 1,
      bio: 1, interests: 1, lookingFor: 1, photos: 1,
      height: 1, ethnicity: 1, hasPlace: 1,
      isOnline: 1, lastSeen: 1, city: 1, country: 1,
      distance: { $round: [{ $divide: ['$distance', 1000] }, 1] }, // m → km
    },
  });

  const profiles = await User.aggregate(pipeline);

  // Mark which profiles the current user has already liked
  let likedSet = new Set<string>();
  if (profiles.length > 0) {
    const profileIds = profiles.map((p: any) => p._id);
    const liked = await Like.find({ fromUser: userId, toUser: { $in: profileIds } }).distinct('toUser');
    likedSet = new Set(liked.map((id: any) => id.toString()));
  }

  const enriched = profiles.map((p: any) => ({
    ...p,
    isLikedByMe: likedSet.has(p._id?.toString() ?? ''),
  }));

  return {
    profiles: enriched,
    total: enriched.length,
    page:  q.page,
    message: enriched.length === 0
      ? 'No profiles found nearby. Try expanding your filters.'
      : undefined,
  };
};

// ─────────────────────────────────────────────────────────────────────────────
// Step 3.2 — Likes & Mutual Match
// ─────────────────────────────────────────────────────────────────────────────

export const likeUser = async (fromUserId: string, toUserId: string) => {
  if (fromUserId === toUserId) throw createError(400, 'You cannot like yourself.');

  const target = await User.findById(toUserId).select('_id isDeleted blockedUsers');
  if (!target || target.isDeleted) throw createError(404, 'User not found.');

  // Check if target has blocked me
  const targetBlockedMe = (target.blockedUsers ?? []).some(
    id => id.toString() === fromUserId,
  );
  if (targetBlockedMe) throw createError(404, 'User not found.');

  // Create the like (unique index will reject duplicates)
  try {
    await Like.create({ fromUser: fromUserId, toUser: toUserId });
  } catch (err: any) {
    if (err.code === 11000) throw createError(400, 'You have already liked this user.');
    throw err;
  }

  // Check for mutual like
  const mutualLike = await Like.findOne({ fromUser: toUserId, toUser: fromUserId });
  if (!mutualLike) return { matched: false };

  // Mutual match — create conversation if one doesn't already exist
  const existing = await Conversation.findOne({
    participants: { $all: [fromUserId, toUserId] },
  });

  const conversationId = existing
    ? existing._id
    : (await Conversation.create({ participants: [fromUserId, toUserId], deletedFor: [] }))._id;

  // Fetch both users' public profiles for the new_match payload
  const [fromUser, toUser] = await Promise.all([
    User.findById(fromUserId).select('name photos identity age city'),
    User.findById(toUserId).select('name photos identity age city'),
  ]);

  // Emit new_match to both users in real-time (no-op if they're offline)
  const io = getIO();
  if (io) {
    io.to(toUserId).emit('new_match', {
      matchedUser:    fromUser,
      conversationId: conversationId.toString(),
    });
    io.to(fromUserId).emit('new_match', {
      matchedUser:    toUser,
      conversationId: conversationId.toString(),
    });
  }

  return { matched: true, conversationId };
};

export const unlikeUser = async (fromUserId: string, toUserId: string) => {
  const like = await Like.findOneAndDelete({ fromUser: fromUserId, toUser: toUserId });
  if (!like) throw createError(400, 'Like not found.');
};

// ─────────────────────────────────────────────────────────────────────────────
// Step 3.3 — Favorites
// ─────────────────────────────────────────────────────────────────────────────

export const getFavorites = async (userId: string) => {
  const favorites = await Favorite.find({ user: userId })
    .sort({ createdAt: -1 })
    .populate('savedUser', 'name age identity photos city country isOnline lastSeen');

  return favorites
    .map(f => f.savedUser)
    .filter((u: any) => u && !u.isDeleted);
};

export const addFavorite = async (userId: string, savedUserId: string) => {
  if (userId === savedUserId) throw createError(400, 'You cannot favourite yourself.');

  const target = await User.findById(savedUserId).select('_id isDeleted');
  if (!target || target.isDeleted) throw createError(404, 'User not found.');

  try {
    await Favorite.create({ user: userId, savedUser: savedUserId });
  } catch (err: any) {
    if (err.code === 11000) throw createError(400, 'Already in favourites.');
    throw err;
  }
};

export const removeFavorite = async (userId: string, savedUserId: string) => {
  const fav = await Favorite.findOneAndDelete({ user: userId, savedUser: savedUserId });
  if (!fav) throw createError(400, 'Not in favourites.');
};
