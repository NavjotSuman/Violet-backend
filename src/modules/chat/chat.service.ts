import { Types }    from 'mongoose';
import streamifier  from 'streamifier';
import Conversation from '../../models/Conversation.model';
import Message      from '../../models/Message.model';
import Like         from '../../models/Like.model';
import User         from '../../models/User.model';
import { createError }  from '../../middlewares/error.middleware';
import { cloudinary }   from '../../config/cloudinary';
import { getIO }        from '../../socket';

const PAGE_SIZE         = 20;
const READ_TTL_MS       = 24 * 60 * 60 * 1000; // 24 hours
export const REQUEST_MESSAGE_LIMIT = 5;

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
// POST /api/chat/conversations/start
// ─────────────────────────────────────────────────────────────────────────────

export const startConversation = async (userId: string, partnerId: string) => {
  if (userId === partnerId) throw createError(400, 'Cannot start a conversation with yourself.');

  const partner = await User.findById(partnerId).select('_id isDeleted blockedUsers');
  if (!partner || partner.isDeleted) throw createError(404, 'User not found.');

  // Check if partner has blocked me
  const blockedMe = (partner.blockedUsers ?? []).some(id => id.toString() === userId);
  if (blockedMe) throw createError(404, 'User not found.');

  // Return existing conversation if one already exists
  const existing = await Conversation.findOne({
    participants: { $all: [new Types.ObjectId(userId), new Types.ObjectId(partnerId)] },
  });

  if (existing) {
    return {
      conversationId:    existing._id.toString(),
      isNew:             false,
      isRequest:         (existing.requestFor as any[]).some(id => id.toString() === userId),
      isOutgoingRequest: (existing.requestFor as any[]).some(id => id.toString() === partnerId),
    };
  }

  // New conversation — decide if it goes to General or Requests for the partner.
  // If partner has already liked me → goes straight to General (requestFor: []).
  // Otherwise → goes to partner's Requests (requestFor: [partnerId]).
  const partnerLikedMe = await Like.findOne({ fromUser: partnerId, toUser: userId });
  const requestFor = partnerLikedMe
    ? []
    : [new Types.ObjectId(partnerId)];

  const conv = await Conversation.create({
    participants: [new Types.ObjectId(userId), new Types.ObjectId(partnerId)],
    deletedFor:   [],
    requestFor,
  });

  return {
    conversationId:    conv._id.toString(),
    isNew:             true,
    isRequest:         false,                  // sender is never the request recipient
    isOutgoingRequest: requestFor.length > 0,  // true when partner hasn't liked me back
  };
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/chat/conversations?tab=general|requests
// ─────────────────────────────────────────────────────────────────────────────

export const getConversations = async (
  userId: string,
  tab:    'general' | 'requests' = 'general',
) => {
  const userObjId = new Types.ObjectId(userId);

  // general = I am NOT in requestFor  |  requests = I AM in requestFor
  const tabFilter = tab === 'requests'
    ? { requestFor: { $elemMatch: { $eq: userObjId } } }
    : { requestFor: { $not: { $elemMatch: { $eq: userObjId } } } };

  const conversations = await Conversation.find({
    participants: userObjId,
    deletedFor:   { $ne: userObjId },
    ...tabFilter,
  })
    .sort({ updatedAt: -1 })
    .populate('participants', 'name photos isOnline lastSeen')
    .populate({
      path:   'lastMessage',
      select: 'text mediaType sender createdAt readBy',
    })
    .lean();

  const results = await Promise.all(
    conversations.map(async conv => {
      const unreadCount = await Message.countDocuments({
        conversation: conv._id,
        sender:       { $ne: userObjId },
        readBy:       { $not: { $elemMatch: { $eq: userObjId } } },
        deleteAt:     { $exists: false },
      });

      const partner = (conv.participants as any[]).find(
        (p: any) => p._id.toString() !== userId,
      );
      const partnerId = partner?._id?.toString();

      // For requests tab: count how many messages sender has already sent
      // (so frontend can show "3 of 5 messages" to the recipient)
      let requestMsgCount = 0;
      if (tab === 'requests') {
        requestMsgCount = await Message.countDocuments({ conversation: conv._id });
      }

      // For general tab: detect outgoing requests (partner hasn't accepted yet)
      const isOutgoingRequest = tab === 'general'
        && (conv.requestFor as any[]).some(id => id.toString() === partnerId);

      let outgoingRequestMsgCount = 0;
      if (isOutgoingRequest) {
        outgoingRequestMsgCount = await Message.countDocuments({
          conversation: conv._id,
          sender:       userObjId,
        });
      }

      return {
        id:                     conv._id.toString(),
        partner,
        lastMessage:            conv.lastMessage ?? null,
        unreadCount,
        updatedAt:              conv.updatedAt,
        isRequest:              tab === 'requests',
        requestMsgCount:        tab === 'requests' ? requestMsgCount : outgoingRequestMsgCount,
        isOutgoingRequest,
      };
    }),
  );

  return results;
};

// ─────────────────────────────────────────────────────────────────────────────
// PUT /api/chat/conversations/:id/accept
// ─────────────────────────────────────────────────────────────────────────────

export const acceptRequest = async (userId: string, conversationId: string) => {
  const conv = await Conversation.findById(conversationId);
  if (!conv) throw createError(404, 'Conversation not found.');
  assertParticipant(conv, userId);

  const isRequest = (conv.requestFor as any[]).some(id => id.toString() === userId);
  if (!isRequest) throw createError(400, 'This conversation is not a pending request.');

  await Conversation.updateOne(
    { _id: conversationId },
    { $pull: { requestFor: new Types.ObjectId(userId) } },
  );

  // Notify the sender their request was accepted
  const partnerId = conv.participants.find(p => p.toString() !== userId)!.toString();
  getIO()?.to(partnerId).emit('request_accepted', { conversationId });

  return { accepted: true };
};

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/chat/conversations/:id/decline
// ─────────────────────────────────────────────────────────────────────────────

export const declineRequest = async (userId: string, conversationId: string) => {
  const conv = await Conversation.findById(conversationId);
  if (!conv) throw createError(404, 'Conversation not found.');
  assertParticipant(conv, userId);

  const isRequest = (conv.requestFor as any[]).some(id => id.toString() === userId);
  if (!isRequest) throw createError(400, 'This conversation is not a pending request.');

  await Conversation.updateOne(
    { _id: conversationId },
    { $addToSet: { deletedFor: new Types.ObjectId(userId) } },
  );

  return { declined: true };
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
    .sort({ createdAt: 1 })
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

  const userObjId = new Types.ObjectId(userId);
  const deleteAt  = new Date(Date.now() + READ_TTL_MS);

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
      $set:      { deleteAt },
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

  const userObjId    = new Types.ObjectId(userId);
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

  // Enforce request message limit
  const isRequestConv = (conv.requestFor as any[]).length > 0;
  if (isRequestConv) {
    const sentCount = await Message.countDocuments({
      conversation: conversationId,
      sender:       new Types.ObjectId(userId),
    });
    if (sentCount >= REQUEST_MESSAGE_LIMIT) {
      throw createError(403, 'MESSAGE_LIMIT_REACHED');
    }
  }

  const partnerId = conv.participants
    .find(p => p.toString() !== userId)!
    .toString();

  const { url, cloudinaryId } = await uploadToCloudinary(file.buffer, 'violet/chat');

  const message = await Message.create({
    conversation:      conversationId,
    sender:            userId,
    mediaUrl:          url,
    mediaCloudinaryId: cloudinaryId,
    mediaType:         'image',
    readBy:            [],
  });

  await message.populate('sender', 'name photos');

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

  getIO()?.to(partnerId).emit('new_message', messagePayload);

  return messagePayload.message;
};
