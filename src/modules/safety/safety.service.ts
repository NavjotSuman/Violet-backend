import { Types } from 'mongoose';
import { z } from 'zod';
import User from '../../models/User.model';
import Like from '../../models/Like.model';
import Conversation from '../../models/Conversation.model';
import Report, { REPORT_CATEGORIES } from '../../models/Report.model';
import { createError } from '../../middlewares/error.middleware';

// ─────────────────────────────────────────────────────────────────────────────
// Step 3.4 — Block / Unblock
// ─────────────────────────────────────────────────────────────────────────────

export const blockUser = async (userId: string, targetId: string) => {
  if (userId === targetId) throw createError(400, 'You cannot block yourself.');

  const me = await User.findById(userId).select('blockedUsers');
  if (!me) throw createError(404, 'User not found.');

  const alreadyBlocked = (me.blockedUsers ?? []).some(
    id => id.toString() === targetId,
  );
  if (alreadyBlocked) throw createError(400, 'Already blocked.');

  const targetObjId = new Types.ObjectId(targetId);

  // Add to blockedUsers
  await User.findByIdAndUpdate(userId, {
    $addToSet: { blockedUsers: targetObjId },
  });

  // Remove any likes between the two users
  await Like.deleteMany({
    $or: [
      { fromUser: userId,   toUser: targetId },
      { fromUser: targetId, toUser: userId   },
    ],
  });

  // Remove conversation between them
  await Conversation.deleteMany({
    participants: { $all: [userId, targetId] },
  });
};

export const unblockUser = async (userId: string, targetId: string) => {
  const me = await User.findById(userId).select('blockedUsers');
  if (!me) throw createError(404, 'User not found.');

  const isBlocked = (me.blockedUsers ?? []).some(
    id => id.toString() === targetId,
  );
  if (!isBlocked) throw createError(400, 'User is not blocked.');

  await User.findByIdAndUpdate(userId, {
    $pull: { blockedUsers: new Types.ObjectId(targetId) },
  });
};

export const getBlockedUsers = async (userId: string) => {
  const me = await User.findById(userId)
    .select('blockedUsers')
    .populate({
      path: 'blockedUsers',
      select: 'name age photos identity city',
      match: { isDeleted: false },
    });

  if (!me) throw createError(404, 'User not found.');
  return me.blockedUsers ?? [];
};

// ─────────────────────────────────────────────────────────────────────────────
// Step 3.4 — Report
// ─────────────────────────────────────────────────────────────────────────────

const ReportSchema = z.object({
  targetUserId: z.string().optional(),
  category:     z.enum(REPORT_CATEGORIES),
  description:  z.string().trim().max(1000).optional(),
});

export const submitReport = async (userId: string, body: unknown) => {
  const parsed = ReportSchema.safeParse(body);
  if (!parsed.success) throw createError(400, parsed.error.errors[0].message);

  const { targetUserId, category, description } = parsed.data;

  if (targetUserId) {
    const target = await User.findById(targetUserId).select('_id isDeleted');
    if (!target || target.isDeleted) throw createError(404, 'Target user not found.');
  }

  await Report.create({
    reporter:   userId,
    targetUser: targetUserId ?? undefined,
    category,
    description,
  });
};
