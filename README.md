# Violet Backend

The backend API for **Violet** — a modern dating mobile app focused on LGBTQ+ connections. Built with Node.js, Express, and TypeScript for scalability and type safety.

## 🚀 Features

- **Authentication**: Secure OTP-based login with JWT tokens
- **User Onboarding**: Multi-step setup with photo uploads, profile info, and location
- **Profile Management**: Edit profiles, manage photos, account deletion
- **Discovery & Matching**: Geo-based discovery with filters, likes, favorites
- **Real-time Chat**: Socket.io-powered messaging with ephemeral content (24-hour auto-delete)
- **Safety Features**: Block/report system to maintain a safe community
- **Media Sharing**: Cloudinary integration for photos and chat media

## 🛠 Tech Stack

- **Runtime**: Node.js 20
- **Framework**: Express.js with TypeScript
- **Database**: MongoDB Atlas (Mongoose ODM)
- **Caching**: Redis (Upstash)
- **File Storage**: Cloudinary
- **Real-time**: Socket.io
- **Validation**: Zod
- **Authentication**: JWT with access/refresh tokens
- **Geocoding**: Google Maps API

## 📁 Project Structure

```
Violet-backend/
├── src/
│   ├── config/           # Database, Redis, Cloudinary configs
│   ├── models/           # Mongoose schemas
│   ├── modules/          # Feature modules (auth, user, match, chat, safety)
│   ├── middlewares/      # Auth, upload, error handling
│   ├── utils/            # Helpers (JWT, geocoding)
│   ├── socket/           # Real-time chat handlers
│   └── app.ts            # Express app setup
├── server.ts             # Entry point with Socket.io
├── .env                  # Environment variables
├── .env.example          # Template for required env vars
├── package.json
├── tsconfig.json
└── README.md
```

## 🏁 Quick Start

### Prerequisites

- Node.js 20+
- MongoDB Atlas account
- Upstash Redis account
- Cloudinary account
- Google Maps API key

### Installation

1. Clone the repository and navigate to the backend folder:
   ```bash
   cd Violet-backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Set up environment variables:
   ```bash
   cp .env.example .env
   # Edit .env with your actual credentials
   ```

4. Start the development server:
   ```bash
   npm run dev
   ```

The server will start on `http://localhost:5000` with health check at `/api/health`.

### Production Build

```bash
npm run build
npm start
```

## 🔧 Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `PORT` | Server port | No (default: 5000) |
| `NODE_ENV` | Environment (development/production) | No |
| `MONGO_URI` | MongoDB Atlas connection string | Yes |
| `REDIS_URL` | Upstash Redis URL | Yes |
| `JWT_ACCESS_SECRET` | JWT access token secret | Yes |
| `JWT_REFRESH_SECRET` | JWT refresh token secret | Yes |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name | Yes |
| `CLOUDINARY_API_KEY` | Cloudinary API key | Yes |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret | Yes |
| `GOOGLE_MAPS_API_KEY` | Google Maps Geocoding API key | Yes |

## 📡 API Overview

### Authentication
- `POST /api/auth/send-otp` - Send OTP to phone number
- `POST /api/auth/verify-otp` - Verify OTP and get tokens
- `POST /api/auth/refresh` - Refresh access token

### User Management
- `GET /api/users/me` - Get current user profile
- `PUT /api/users/me` - Update profile
- `DELETE /api/users/me` - Delete account
- `GET /api/users/:id` - View another user's profile

### Setup/Onboarding
- `POST /api/users/setup/photos` - Upload profile photos
- `POST /api/users/setup/basic-info` - Set name, DOB, etc.
- `POST /api/users/setup/identity` - Set identity, pronouns
- `POST /api/users/setup/bio` - Set bio and interests
- `POST /api/users/setup/looking-for` - Set relationship goals
- `POST /api/users/setup/location` - Set location (geocoded)

### Discovery & Matching
- `GET /api/match/discover` - Discover nearby profiles with filters
- `POST /api/match/like/:userId` - Like a user
- `DELETE /api/match/like/:userId` - Unlike a user
- `GET /api/match/favorites` - Get favorite profiles
- `POST /api/match/favorites/:userId` - Add to favorites
- `DELETE /api/match/favorites/:userId` - Remove from favorites

### Chat
- `GET /api/chat/conversations` - List conversations
- `GET /api/chat/conversations/:id/messages` - Get messages
- `PUT /api/chat/conversations/:id/read` - Mark messages as read
- `POST /api/chat/conversations/:id/media` - Upload media
- `DELETE /api/chat/conversations/:id` - Delete conversation

### Safety
- `POST /api/safety/block/:userId` - Block a user
- `DELETE /api/safety/block/:userId` - Unblock a user
- `GET /api/safety/blocked` - List blocked users
- `POST /api/safety/report` - Submit a report

### Health Check
- `GET /api/health` - Check service connectivity

## 🔌 Real-time Features (Socket.io)

Connect to the server and authenticate with JWT token. Available events:

### Client → Server
- `authenticate` - Authenticate socket connection
- `send_message` - Send text message
- `typing` / `stop_typing` - Typing indicators
- `mark_read` - Mark messages as read

### Server → Client
- `new_message` - Incoming message
- `typing` / `stop_typing` - Typing status
- `messages_read` - Read receipts
- `user_online` / `user_offline` - Presence updates
- `new_match` - Mutual like notification

## 🛡️ Security Features

- **JWT Authentication**: Access and refresh tokens with Redis blacklist
- **Rate Limiting**: Built-in protection against abuse
- **Input Validation**: Zod schemas for all endpoints
- **Ephemeral Messages**: Chat messages auto-delete 24 hours after being read
- **Block System**: Prevent interactions with blocked users
- **Account Deletion**: Soft delete with data cleanup

## 📊 Database Models

- **User**: Profile data, photos, location, settings
- **Like**: User likes and mutual matches
- **Favorite**: Saved profiles
- **Conversation**: Chat conversations between matched users
- **Message**: Chat messages (text and media)
- **Report**: Safety reports

## 🚀 Deployment

The backend is designed for deployment on services like Heroku, Railway, or DigitalOcean. Ensure all environment variables are set and MongoDB/Redis are accessible.
