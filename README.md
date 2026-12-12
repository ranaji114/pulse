# Pulse

A social app built with Next.js, MongoDB Atlas, NextAuth and Socket.io.
Photos, reels, stories, direct messages, voice notes and voice/video calls.

## Stack

- Next.js 15 (App Router) + React 19 + TypeScript
- MongoDB (Atlas or local)
- NextAuth (credentials, JWT sessions)
- Socket.io for chat, presence and call signaling
- WebRTC for voice/video calls
- Tailwind CSS, Zustand, Sharp

## Setup

1. Install dependencies. This works without extra flags.

```bash
npm install
```

2. Create your env file.

```bash
cp .env.example .env.local
```

Fill in `MONGODB_URI` and `NEXTAUTH_SECRET`. Generate a secret with:

```bash
openssl rand -base64 32
```

3. MongoDB Atlas

- Create a free cluster at https://www.mongodb.com/atlas
- Create a database user
- Add your IP to the access list
- Copy the connection string into `MONGODB_URI`

The app uses the database name `instagramclone`.

4. Run the app and the socket server in two terminals.

```bash
npm run dev      # http://localhost:3000
npm run socket   # http://localhost:3001
```

5. Sign up at `/auth/signup`, then use the app.

## Notes

- `src/lib/mongodb.ts` connects lazily. A build does not need `MONGODB_URI`.
- The socket server rejects connections without a valid signed token. The token
  comes from `/api/socket-token`.
- Photos, reels and voice notes are stored as data URLs in MongoDB for now.
  A document is limited to 16 MB, so real media needs cloud storage later.
- Voice/video calls use public STUN servers. They work on the same network and
  on many home networks, but not behind strict NAT without a TURN server.

## Scripts

```bash
npm run dev      # dev server
npm run build    # production build
npm start        # start production build
npm run socket   # socket.io server
npm run lint     # lint
```
