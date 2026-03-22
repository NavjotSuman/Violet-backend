import 'dotenv/config';
import http from 'http';
import app from './src/app';
import connectDB from './src/config/db';
import connectRedis from './src/config/redis';
import connectCloudinary, { cloudinary } from './src/config/cloudinary';
import { initSocket } from './src/socket';
import Message from './src/models/Message.model';

const PORT = process.env.PORT ?? 5000;

const start = async (): Promise<void> => {
  // Connect to all services before accepting requests
  connectRedis();
  await connectDB();
  connectCloudinary();

  const server = http.createServer(app);

  // Attach Socket.io — must be done before server.listen
  initSocket(server);

  server.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`📋 Health check: http://localhost:${PORT}/api/health`);
    console.log(`🌍 Environment: ${process.env.NODE_ENV}`);
  });

  // ── Cloudinary media cleanup job (Step 4.3) ───────────────────────────────
  // Runs every hour. Finds media messages whose deleteAt has passed (or will
  // pass within the next hour) and deletes their Cloudinary assets before
  // MongoDB's TTL index removes the documents themselves.
  const runMediaCleanup = async () => {
    try {
      const cutoff = new Date(Date.now() + 60 * 60 * 1000); // now + 1 hr buffer
      const expiring = await Message.find({
        mediaCloudinaryId: { $exists: true, $ne: null },
        deleteAt:          { $lte: cutoff },
      }).select('mediaCloudinaryId');

      for (const msg of expiring) {
        if (msg.mediaCloudinaryId) {
          await cloudinary.uploader.destroy(msg.mediaCloudinaryId);
        }
      }

      if (expiring.length > 0) {
        console.log(`🧹 Media cleanup: removed ${expiring.length} Cloudinary asset(s)`);
      }
    } catch (err: any) {
      console.error('Media cleanup error:', err.message);
    }
  };

  // Run once on startup then every hour
  runMediaCleanup();
  setInterval(runMediaCleanup, 60 * 60 * 1000);

  // Graceful shutdown
  const shutdown = async (signal: string) => {
    console.log(`\n${signal} received — shutting down gracefully`);
    server.close(() => {
      console.log('HTTP server closed');
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT',  () => shutdown('SIGINT'));
};

start().catch((err) => {
  console.error('❌ Failed to start server:', err.message);
  process.exit(1);
});
