import 'dotenv/config';
import http from 'http';
import app from './src/app';
import connectDB from './src/config/db';
import connectRedis from './src/config/redis';
import connectCloudinary from './src/config/cloudinary';
import { initSocket } from './src/socket';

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
