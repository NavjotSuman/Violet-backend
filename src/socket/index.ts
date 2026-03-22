import { Server }          from 'socket.io';
import { Server as HttpServer } from 'http';
import { verifyAccessToken }    from '../utils/jwt';
import { registerPresenceHandler } from './presence.handler';
import { registerChatHandler }     from './chat.handler';

// ── Singleton ─────────────────────────────────────────────────────────────────
let io: Server;

/**
 * Called once in server.ts — attaches Socket.io to the HTTP server.
 * JWT is verified on every handshake; invalid tokens are rejected before
 * the connection is established.
 */
export const initSocket = (httpServer: HttpServer): Server => {
  io = new Server(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
    transports: ['websocket', 'polling'],
  });

  // ── JWT auth middleware (runs before 'connection') ─────────────────────────
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) return next(new Error('AUTH_REQUIRED'));
    try {
      const payload = verifyAccessToken(token);
      (socket as any).userId = payload.userId;
      next();
    } catch {
      next(new Error('AUTH_INVALID'));
    }
  });

  // ── Per-connection setup ───────────────────────────────────────────────────
  io.on('connection', socket => {
    const userId = (socket as any).userId as string;

    // Each user joins their own room so any server code can target a user
    // by userId without tracking socket IDs manually.
    socket.join(userId);

    registerPresenceHandler(io, socket, userId);
    registerChatHandler(io, socket, userId);
  });

  return io;
};

/**
 * Returns the live Socket.io instance (null before initSocket is called).
 * Services that need to emit events from REST handlers (e.g. new_match)
 * call this and guard against null.
 */
export const getIO = (): Server | null => io ?? null;
