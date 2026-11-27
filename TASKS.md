# ✅ TogetherSpace — Task Tracker

> **Version:** 1.0  
> **Date:** September 2026  
> **Format:** `[ ]` Todo · `[/]` In Progress · `[x]` Done  

---

## 🟢 PHASE 0 — Architecture & Project Setup

### Repository & Tooling
- [ ] Create GitHub repository (`togetherspace`)
- [ ] Set up monorepo structure (or separate repos for frontend/backend)
- [ ] Initialize `.gitignore` (Node, React, env files)
- [ ] Create root `README.md` with project overview
- [ ] Set up ESLint (frontend + backend)
- [ ] Set up Prettier (frontend + backend)
- [ ] Configure shared TypeScript `tsconfig.json` base

### Backend Setup
- [ ] Initialize Node.js + Express.js project
- [ ] Configure TypeScript for backend
- [ ] Set up environment config (`dotenv`, `.env.example`)
- [ ] Implement structured logging (Winston or Pino)
- [ ] Implement global error handler middleware
- [ ] Set up API versioning (`/api/v1/`)
- [ ] Connect MongoDB (Mongoose)
- [ ] Connect Redis
- [ ] Set up CORS (restrict to frontend domain)
- [ ] Set up rate limiting middleware
- [ ] Create health check endpoint (`GET /api/v1/health`)

### Frontend Setup
- [ ] Initialize React + Vite + TypeScript project
- [ ] Install and configure React Router
- [ ] Install and configure TanStack Query
- [ ] Install and configure Socket.IO Client
- [ ] Set up Tailwind CSS
- [ ] Set up folder structure (features, components, pages, etc.)
- [ ] Configure environment variables (Vite `.env`)
- [ ] Create base layout components (AuthLayout, AppLayout)

### CI/CD
- [ ] Set up GitHub Actions for linting on PR
- [ ] Set up GitHub Actions for TypeScript type check on PR
- [ ] (Optional) Set up deployment pipeline

**Phase 0 Deliverable:** `Frontend ─── Backend ─── MongoDB / Redis` all connected and running

---

## 🟢 PHASE 1 — Authentication

### Backend
- [ ] Create `User` Mongoose model (name, username, email, passwordHash, avatar, status, lastSeen)
- [ ] `POST /api/v1/auth/register` — hash password, create user, return JWT
- [ ] `POST /api/v1/auth/login` — verify credentials, return access + refresh tokens
- [ ] `POST /api/v1/auth/refresh` — validate refresh token, return new access token
- [ ] `POST /api/v1/auth/logout` — invalidate refresh token (Redis blacklist)
- [ ] `GET /api/v1/auth/me` — return current user profile
- [ ] JWT middleware (protect routes)
- [ ] Validation schemas for all auth endpoints (Zod)

### Frontend
- [ ] Register page (name, username, email, password)
- [ ] Login page (email + password)
- [ ] Auth API service (`register`, `login`, `logout`, `getMe`)
- [ ] Store auth token and user in context/store
- [ ] Protected route wrapper (redirect to login if unauthenticated)
- [ ] Auto-refresh token on expiry
- [ ] Logout functionality
- [ ] Basic profile display

**Phase 1 Deliverable:** User can create account, log in, and access the app

---

## 🟢 PHASE 2 — Couple System

### Backend
- [ ] Create `Couple` Mongoose model (userOne, userTwo, roomId, status)
- [ ] Create `Room` Mongoose model (coupleId, name, activeMedia)
- [ ] `POST /api/v1/couple/invite` — generate unique invite code, store in Redis (TTL: 24h)
- [ ] `POST /api/v1/couple/accept` — validate code, create Couple + Room, update both users
- [ ] `GET /api/v1/couple` — return current couple info + room ID
- [ ] `DELETE /api/v1/couple` — disconnect couple (optional in MVP)
- [ ] Enforce: user cannot invite if already in a couple
- [ ] Enforce: only two users per room

### Frontend
- [ ] Dashboard page (after login)
- [ ] "Invite Partner" flow (generate + display invite code/link)
- [ ] "Enter Invite Code" flow (accept invitation)
- [ ] Show couple status and partner info on dashboard
- [ ] "Enter Our Space" CTA button linking to room

**Phase 2 Deliverable:** User A ❤ User B → Private Room created

---

## 🟢 PHASE 3 — Real-Time Workspace (Presence)

### Backend
- [ ] Set up Socket.IO server
- [ ] JWT authentication on Socket.IO `connection` event
- [ ] Room joining — user joins their Socket.IO room on connect
- [ ] Presence: emit `presence:online` on connect, `presence:offline` on disconnect
- [ ] Store presence state in Redis (key: `presence:{userId}`, value: `online|away|offline`)
- [ ] Update `User.lastSeen` in MongoDB on disconnect
- [ ] Handle reconnection grace period (don't flash offline if reconnect < 5s)

### Frontend
- [ ] Socket.IO client setup (connect with JWT)
- [ ] Room page skeleton layout (sidebar + main area + bottom bar)
- [ ] Display partner presence status (🟢 / 🟡 / ⚫)
- [ ] Display partner's last seen timestamp when offline
- [ ] Handle Socket.IO reconnection (show reconnecting state)
- [ ] Room authorization check (redirect if not in a couple)

**Phase 3 Deliverable:** Two users can enter the same room and see each other's status in real time

---

## 🟢 PHASE 4 — Real-Time Chat

### Backend
- [ ] Create `Message` Mongoose model (roomId, senderId, content, type, createdAt, deliveredAt, readAt)
- [ ] Index: `roomId + createdAt` for fast message history queries
- [ ] `GET /api/v1/rooms/:roomId/messages` — paginated (50 messages, cursor-based)
- [ ] Socket event: `message:send` → validate, save, emit `message:new` to room
- [ ] Socket event: `message:delivered` — update `deliveredAt`, emit to sender
- [ ] Socket event: `message:read` — update `readAt`, emit to sender
- [ ] Socket event: `typing:start` / `typing:stop` — relay to room

### Frontend
- [ ] Chat area component (message list, auto-scroll to bottom)
- [ ] Message bubble component (sent vs received styling)
- [ ] Timestamp display (relative: "2 min ago" for recent, absolute for older)
- [ ] Read receipt icons (✓ sent, ✓✓ delivered, ✓✓ read/pink)
- [ ] Message input field (send on Enter, Shift+Enter for newline)
- [ ] Emoji support in messages
- [ ] Typing indicator (three bouncing dots)
- [ ] Load message history on room open (paginated)
- [ ] "Load older messages" button/infinite scroll
- [ ] Auto-mark messages as read when chat is visible

**Phase 4 Deliverable:** Smooth private real-time chat

---

## 🟢 PHASE 5 — Voice Call

### Backend
- [ ] Create `Call` Mongoose model (roomId, callerId, receiverId, type, status, startedAt, endedAt)
- [ ] Socket event: `call:offer` → emit `call:ring` to recipient
- [ ] Socket event: `call:accept` → emit to caller, update call status
- [ ] Socket event: `call:reject` → emit to caller, update call status
- [ ] Socket event: `call:end` → emit to both, update call record
- [ ] Socket event: `call:busy` → if recipient is in a call
- [ ] Socket events: `webrtc:offer`, `webrtc:answer`, `webrtc:ice-candidate` (relay only)
- [ ] STUN server configuration
- [ ] TURN server setup (Coturn or third-party)

### Frontend
- [ ] WebRTC peer connection utility (`webrtc/peerConnection.ts`)
- [ ] ICE server configuration (STUN + TURN)
- [ ] CallManager state machine (IDLE → OUTGOING → RINGING → CONNECTED → ENDED)
- [ ] Outgoing call UI (calling... with partner name, cancel button)
- [ ] Incoming call overlay (full-screen, accept/reject buttons with animation)
- [ ] Connected call UI (timer, mute button, speaker toggle, end button)
- [ ] Mute/unmute microphone
- [ ] Speaker on/off toggle
- [ ] Call timer (counting up)
- [ ] Handle call rejection gracefully
- [ ] Handle call end from either party

**Phase 5 Deliverable:** Two users can have a stable voice call

---

## 🟢 PHASE 6 — Video Call

### Backend
- [ ] Update `Call` model to support `type: video`
- [ ] No additional signaling changes needed (reuses Phase 5 WebRTC signaling)

### Frontend
- [ ] Extend CallManager to handle video streams
- [ ] Request camera permission gracefully
- [ ] Display partner's video stream (main view)
- [ ] Display own video (small preview)
- [ ] Camera on/off toggle
- [ ] Microphone on/off toggle
- [ ] Full-screen video mode
- [ ] **Mini call overlay** — video call shrinks to floating window (bottom-right)
- [ ] Mini call draggable (optional enhancement)
- [ ] Expand mini call back to full view
- [ ] Connection quality indicator (good/poor/reconnecting)
- [ ] Auto-reconnect on network drop
- [ ] Camera switch (front/back) on mobile where supported

**Phase 6 Deliverable:** Two users can video call while remaining inside the workspace; mini call works alongside media

---

## 🟢 PHASE 7 — Shared YouTube

### Backend
- [ ] Create `MediaSession` model (or embedded in Room) — roomId, provider, mediaId, status, position, updatedBy, updatedAt
- [ ] MediaManager module (separate, extensible)
- [ ] Socket event: `media:load` — validate YouTube ID, broadcast to room, save state
- [ ] Socket event: `media:play` — broadcast with position, save state
- [ ] Socket event: `media:pause` — broadcast with position, save state
- [ ] Socket event: `media:seek` — broadcast with position, save state
- [ ] Socket event: `media:change` — load a new video, broadcast
- [ ] On room join: send current media state (position + status) so late-joiner syncs up

### Frontend
- [ ] YouTube URL input field (paste link)
- [ ] YouTube video ID extraction utility
- [ ] YouTube IFrame API player integration
- [ ] Control sync: intercept player Play/Pause/Seek events → emit socket event
- [ ] Receive sync events → update player state without re-triggering emit (prevent loop)
- [ ] "Synced" status indicator
- [ ] Video change — load new YouTube video
- [ ] Late-join sync — on room open, get current state and seek to current position

**Phase 7 Deliverable:** Both users watch the same YouTube video together, fully synchronized

---

## 🟢 PHASE 8 — Combined Experience

### Frontend
- [ ] Video call mini overlay works while YouTube plays
- [ ] Chat is accessible while video call is active (sidebar or toggle)
- [ ] All three (video call + chat + YouTube) work simultaneously without conflicts
- [ ] Bottom action bar: 🎙 mute, 📹 camera, 🎬 media picker, ❤ menu — all accessible
- [ ] Smooth transitions between states (enter/exit mini call, open chat, etc.)
- [ ] Mobile layout: tab bar for Chat / Media / Calls

**Phase 8 Deliverable:** The complete TogetherSpace vision — two people present together, watching, talking, chatting

---

## 🟡 PHASE 9 — Instagram Support

- [ ] MediaProvider interface (abstract layer for media providers)
- [ ] Refactor YouTube behind MediaProvider
- [ ] Instagram URL validator
- [ ] Determine supported Instagram embed approach
- [ ] Instagram embed player component
- [ ] Shared media state for Instagram (where technically permitted)
- [ ] Fallback/error UI for unsupported Instagram content
- [ ] Document Instagram limitations clearly in code

---

## 🟡 PHASE 10 — Polish & Quality

### UI Polish
- [ ] Page transition animations
- [ ] Component micro-animations (hover, click, appear)
- [ ] Skeleton loading screens (chat, media, presence)
- [ ] Empty states with friendly messages for all areas
- [ ] Error states for network failures
- [ ] Improved mobile layout and touch interactions
- [ ] Toast notification system (info, success, warning, error)

### Notifications
- [ ] Request browser notification permission
- [ ] "Partner is calling you" notification when app is backgrounded
- [ ] "New message from Partner" notification
- [ ] "Partner started a video" notification

### Accessibility
- [ ] Keyboard navigation for all core flows
- [ ] `aria-label` on all icon-only buttons
- [ ] Focus trap in modals/overlays
- [ ] Respect `prefers-reduced-motion`
- [ ] Colour contrast audit

### Performance
- [ ] Lazy-load non-critical routes
- [ ] Image optimization (avatar loading)
- [ ] Bundle size audit (remove unused dependencies)
- [ ] Message list virtualization (for long histories)
- [ ] Network recovery handling (auto-rejoin room on reconnect)

### Testing
- [ ] Unit tests: auth service, couple service, message service
- [ ] Integration tests: API endpoints
- [ ] E2E test: register → invite → room → chat flow

---

## 📋 Bug Tracker

*Track discovered bugs here during development*

| # | Description | Phase | Priority | Status |
|---|---|---|---|---|
| — | No bugs tracked yet | — | — | — |

---

## 📌 Deferred Backlog (Post-MVP)

These are explicitly deferred — do not add to any active phase:

- [ ] Games / activities inside the room
- [ ] Reactions on messages
- [ ] File / photo sharing
- [ ] Voice messages
- [ ] Message editing / deletion
- [ ] GIF search
- [ ] Music streaming integration
- [ ] Native Android app
- [ ] Native iOS app
- [ ] Group rooms (3+ people)
- [ ] Public profiles / social features
- [ ] Payment / subscription
- [ ] AI companion
- [ ] SIM / WhatsApp call integration (native only)
- [ ] Light mode

---

*Task Tracker — TogetherSpace MVP — September 2026*
