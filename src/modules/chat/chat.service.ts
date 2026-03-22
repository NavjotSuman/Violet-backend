import { Types }    from 'mongoose';
import streamifier  from 'streamifier';
import Conversation from '../../models/Conversation.model';
import Message      from '../../models/Message.model';
import { createError }  from '../../middlewares/error.middleware';
import { cloudinary }   from '../../config/cloudinary';
import { getIO }        from '../../socket';

const PAGE_SIZE    = 20;
const READ_TTL_MS  = 24 * 60 * 60 * 1000; // 24 hours in ms

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Throw 403 if userId is not a participant of the conversation. */
const assertParticipant = (conv: any, userId: string) => {
  const isMember = conv.participants.some(
    (p: Types.ObjectId) => p.toString() === userId,
  );
  if (!isMember) throw createError(403, 'You are not part of this conversation.');
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/chat/conversations
// ─────────────────────────────────────────────────────────────────────────────

export const getConversations = async (userId: string) => {
  const userObjId = new Types.ObjectId(userId);

  // Conversations the user is in, excluding ones they've soft-deleted
  const conversations = await Conversation.find({
    participants: userObjId,
    deletedFor:   { $ne: userObjId },
  })
    .sort({ updatedAt: -1 })
    .populate('participants', 'name photos isOnline lastSeen')
    .populate({
      path:   'lastMessage',
      select: 'text mediaType sender createdAt readBy',
    })
    .lean();

  // Attach unread count for each conversation in parallel
  const results = await Promise.all(
    conversations.map(async conv => {
      const unreadCount = await Message.countDocuments({
        conversation: conv._id,
        sender:       { $ne: userObjId },
        readBy:       { $not: { $elemMatch: { $eq: userObjId } } },
        deleteAt:     { $exists: false }, // already-read messages with deleteAt are fading out
      });

      // The "other" participant (partner)
      const partner = (conv.participants as any[]).find(
        (p: any) => p._id.toString() !== userId,
      );

      return {
        id:          conv._id.toString(),
        partner,
        lastMessage: conv.lastMessage ?? null,
        unreadCount,
        updatedAt:   conv.updatedAt,
      };
    }),
  );

  return results;
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/chat/conversations/:id/messages
// ─────────────────────────────────────────────────────────────────────────────

export const getMessages = async (
  userId:         string,
  conversationId: string,
  page:           number,
) => {
  const conv = await Conversation.findById(conversationId);
  if (!conv) throw createError(404, 'Conversation not found.');
  assertParticipant(conv, userId);

  const messages = await Message.find({ conversation: conversationId })
    .sort({ createdAt: 1 })           // oldest → newest (natural chat order)
    .skip(page * PAGE_SIZE)
    .limit(PAGE_SIZE)
    .populate('sender', 'name photos')
    .lean();

  return messages;
};

// ─────────────────────────────────────────────────────────────────────────────
// PUT /api/chat/conversations/:id/read
// ─────────────────────────────────────────────────────────────────────────────

export const markRead = async (userId: string, conversationId: string) => {
  const conv = await Conversation.findById(conversationId);
  if (!conv) throw createError(404, 'Conversation not found.');
  assertParticipant(conv, userId);

  const userObjId  = new Types.ObjectId(userId);
  const deleteAt   = new Date(Date.now() + READ_TTL_MS);

  // Find all unread messages sent by others in this conversation
  const unread = await Message.find({
    conversation: conversationId,
    sender:       { $ne: userObjId },
    readBy:       { $not: { $elemMatch: { $eq: userObjId } } },
  }).select('_id');

  if (unread.length === 0) return { updated: 0 };

  const ids = unread.map(m => m._id);

  await Message.updateMany(
    { _id: { $in: ids } },
    {
      $addToSet: { readBy: userObjId },
      $set:      { deleteAt },          // starts 24-hr countdown
    },
  );

  return { updated: ids.length, deleteAt };
};

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/chat/conversations/:id
// ─────────────────────────────────────────────────────────────────────────────

export const deleteConversation = async (userId: string, conversationId: string) => {
  const conv = await Conversation.findById(conversationId);
  if (!conv) throw createError(404, 'Conversation not found.');
  assertParticipant(conv, userId);

  const userObjId = new Types.ObjectId(userId);
  const alreadyDeleted = conv.deletedFor.some(id => id.toString() === userId);
  if (alreadyDeleted) throw createError(400, 'Conversation not found.');

  await Conversation.updateOne(
    { _id: conversationId },
    { $addToSet: { deletedFor: userObjId } },
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/chat/conversations/:id/media  (Step 4.3)
// ─────────────────────────────────────────────────────────────────────────────

/** Upload a file buffer to Cloudinary and return { url, cloudinaryId }. */
const uploadToCloudinary = (
  buffer: Buffer,
  folder: string,
): Promise<{ url: string; cloudinaryId: string }> =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'image' },
      (error, result) => {
        if (error || !result) reject(error ?? new Error('Cloudinary upload failed.'));
        else resolve({ url: result.secure_url, cloudinaryId: result.public_id });
      },
    );
    streamifier.createReadStream(buffer).pipe(stream);
  });

export const uploadMedia = async (
  userId:         string,
  conversationId: string,
  file:           Express.Multer.File,
) => {
  const conv = await Conversation.findById(conversationId);
  if (!conv) throw createError(404, 'Conversation not found.');
  assertParticipant(conv, userId);

  const partnerId = conv.participants
    .find(p => p.toString() !== userId)!
    .toString();

  // Upload to Cloudinary
  const { url, cloudinaryId } = await uploadToCloudinary(
    file.buffer,
    'violet/chat',
  );

  // Save message
  const message = await Message.create({
    conversation:      conversationId,
    sender:            userId,
    mediaUrl:          url,
    mediaCloudinaryId: cloudinaryId,
    mediaType:         'image',
    readBy:            [],
  });

  await message.populate('sender', 'name photos');

  // Update conversation lastMessage + restore if partner soft-deleted it
  await Conversation.updateOne(
    { _id: conversationId },
    {
      $set:  { lastMessage: message._id },
      $pull: { deletedFor: new Types.ObjectId(partnerId) },
    },
  );

  const messagePayload = {
    conversationId,
    message: {
      _id:               message._id,
      conversation:      conversationId,
      sender:            message.sender,
      mediaUrl:          message.mediaUrl,
      mediaType:         message.mediaType,
      readBy:            message.readBy,
      createdAt:         message.createdAt,
    },
  };

  // Emit to recipient via socket (if online)
  getIO()?.to(partnerId).emit('new_message', messagePayload);

  return messagePayload.message;
};
