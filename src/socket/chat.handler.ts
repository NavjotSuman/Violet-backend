import { Server, Socket } from 'socket.io';
import { Types }    from 'mongoose';
import Conversation from '../models/Conversation.model';
import Message      from '../models/Message.model';
import User         from '../models/User.model';
import { REQUEST_MESSAGE_LIMIT } from '../modules/chat/chat.service';

const READ_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

// ── Helper: check user is a participant, return the other participant's id ───
const getPartner = async (
  conversationId: string,
  userId: string,
): Promise<{ conv: any; partnerId: string }> => {
  const conv = await Conversation.findById(conversationId);
  if (!conv) throw new Error('Conversation not found.');

  const isMember = conv.participants.some(p => p.toString() === userId);
  if (!isMember) throw new Error('Not a participant.');

  const partnerId = conv.participants
    .find(p => p.toString() !== userId)!
    .toString();

  return { conv, partnerId };
};

export const registerChatHandler = (
  io:     Server,
  socket: Socket,
  userId: string,
): void => {

  // ── send_message ─────────────────────────────────────────────────────────
  // Client emits: { conversationId, text }
  // Server emits to recipient: new_message { message, conversationId }
  // Server emits back to sender: new_message { message, conversationId }
  socket.on('send_message', async (
    payload: { conversationId: string; text: string },
    ack?: (res: { success: boolean; message?: any; error?: string }) => void,
  ) => {
    try {
      const { conversationId, text } = payload;
      if (!conversationId || !text?.trim()) {
        return ack?.({ success: false, error: 'conversationId and text are required.' });
      }

      const { conv, partnerId } = await getPartner(conversationId, userId);

      // Enforce 5-message limit for request conversations
      const isRequestConv = (conv.requestFor as any[])?.length > 0;
      if (isRequestConv) {
        const sentCount = await Message.countDocuments({
          conversation: conversationId,
          sender:       new Types.ObjectId(userId),
        });
        if (sentCount >= REQUEST_MESSAGE_LIMIT) {
          return ack?.({ success: false, error: 'MESSAGE_LIMIT_REACHED' });
        }
      }

      // Save message
      const message = await Message.create({
        conversation: conversationId,
        sender:       userId,
        text:         text.trim(),
        readBy:       [],
      });

      // Populate sender info for the emitted payload
      await message.populate('sender', 'name photos');

      // Update conversation's lastMessage + updatedAt (for conversation list ordering)
      // If conversation was soft-deleted by the recipient, restore it so they see the new message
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
          _id:          message._id,
          conversation: conversationId,
          sender:       message.sender,
          text:         message.text,
          readBy:       message.readBy,
          createdAt:    message.createdAt,
        },
      };

      // Emit to recipient
      io.to(partnerId).emit('new_message', messagePayload);

      // Acknowledge / echo back to sender
      ack?.({ success: true, message: messagePayload.message });
    } catch (err: any) {
      console.error('[chat] send_message error:', err.message);
      ack?.({ success: false, error: err.message });
    }
  });

  // ── typing ────────────────────────────────────────────────────────────────
  // Client emits: { conversationId }
  // Server relays to the other participant: typing { userId, conversationId }
  socket.on('typing', async (payload: { conversationId: string }) => {
    try {
      const { conversationId } = payload;
      if (!conversationId) return;
      const { partnerId } = await getPartner(conversationId, userId);
      io.to(partnerId).emit('typing', { userId, conversationId });
    } catch { /* silent — typing events are best-effort */ }
  });

  // ── stop_typing ───────────────────────────────────────────────────────────
  socket.on('stop_typing', async (payload: { conversationId: string }) => {
    try {
      const { conversationId } = payload;
      if (!conversationId) return;
      const { partnerId } = await getPartner(conversationId, userId);
      io.to(partnerId).emit('stop_typing', { userId, conversationId });
    } catch { /* silent */ }
  });

  // ── mark_read ─────────────────────────────────────────────────────────────
  // Client emits: { conversationId }
  // Marks all unread messages (sent by the other person) as read and starts
  // the 24-hour deletion countdown on each.
  // Server emits to the sender of those messages: messages_read { conversationId, messageIds }
  socket.on('mark_read', async (
    payload: { conversationId: string },
    ack?: (res: { success: boolean; error?: string }) => void,
  ) => {
    try {
      const { conversationId } = payload;
      if (!conversationId) return ack?.({ success: false, error: 'conversationId required.' });

      const { partnerId } = await getPartner(conversationId, userId);

      const userObjId = new Types.ObjectId(userId);
      const deleteAt  = new Date(Date.now() + READ_TTL_MS);

      // Find messages sent by partner that this user hasn't read yet
      const unread = await Message.find({
        conversation: conversationId,
        sender:       { $ne: userObjId },
        readBy:       { $not: { $elemMatch: { $eq: userObjId } } },
      }).select('_id');

      if (unread.length === 0) return ack?.({ success: true });

      const ids = unread.map(m => m._id);

      await Message.updateMany(
        { _id: { $in: ids } },
        {
          $addToSet: { readBy: userObjId },
          $set:      { deleteAt },
        },
      );

      // Notify the other user that their messages have been read
      io.to(partnerId).emit('messages_read', {
        conversationId,
        readBy:     userId,
        messageIds: ids.map(id => id.toString()),
      });

      ack?.({ success: true });
    } catch (err: any) {
      console.error('[chat] mark_read error:', err.message);
      ack?.({ success: false, error: err.message });
    }
  });
};
