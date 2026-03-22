import { Server, Socket } from 'socket.io';
import User         from '../models/User.model';
import Conversation from '../models/Conversation.model';
import { getRedis } from '../config/redis';

const onlineKey = (userId: string) => `online:${userId}`;

/** Returns all distinct participant IDs across every conversation this user is in. */
const getPartnerIds = async (userId: string): Promise<string[]> => {
  const convs = await Conversation.find({
    participants: userId,
  }).select('participants').lean();

  const ids = new Set<string>();
  for (const c of convs) {
    for (const p of c.participants) {
      const s = p.toString();
      if (s !== userId) ids.add(s);
    }
  }
  return [...ids];
};

export const registerPresenceHandler = (
  io:     Server,
  socket: Socket,
  userId: string,
): void => {

  // ── On connect ──────────────────────────────────────────────────────────────
  const handleConnect = async () => {
    try {
      // Mark online in DB
      await User.updateOne(
        { _id: userId },
        { $set: { isOnline: true, lastSeen: new Date() } },
      );

      // Mark online in Redis (24hr safety expiry in case disconnect event is missed)
      const redis = getRedis();
      await redis.setex(onlineKey(userId), 86400, '1');

      // Notify all conversation partners who are currently online
      const partnerIds = await getPartnerIds(userId);
      for (const partnerId of partnerIds) {
        io.to(partnerId).emit('user_online', { userId });
      }
    } catch (err) {
      console.error('[presence] connect error:', err);
    }
  };

  // ── On disconnect ──────────────────────────────────────────────────────────
  const handleDisconnect = async () => {
    try {
      const lastSeen = new Date();

      // Mark offline in DB
      await User.updateOne(
        { _id: userId },
        { $set: { isOnline: false, lastSeen } },
      );

      // Remove from Redis
      const redis = getRedis();
      await redis.del(onlineKey(userId));

      // Notify conversation partners
      const partnerIds = await getPartnerIds(userId);
      for (const partnerId of partnerIds) {
        io.to(partnerId).emit('user_offline', { userId, lastSeen });
      }
    } catch (err) {
      console.error('[presence] disconnect error:', err);
    }
  };

  // Run connect logic immediately (user is already connected at this point)
  handleConnect();
  socket.on('disconnect', handleDisconnect);
};
