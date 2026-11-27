# 🏗️ TogetherSpace — Architecture Document

> **Version:** 1.0  
> **Date:** September 2026  
> **Status:** MVP Design  

---

## 1. System Overview

TogetherSpace is a **real-time co-presence platform** for two-person private rooms. The architecture is designed to be:
- **Lightweight** — no unnecessary complexity in MVP
- **Modular** — each feature is a self-contained module
- **Scalable** — built to grow from 1,000 to 100,000 couples without a rewrite
- **Real-time first** — WebSocket and WebRTC are first-class citizens

---

## 2. High-Level Architecture

```
CLIENT (Browser)
│
React + Vite + TypeScript
│
┌────────────┴────────────┐
│                         │
REST API              Socket.IO
(HTTP)              (WebSocket)
│                         │
└────────────┬────────────┘
             │
         Node.js
        Express.js
        TypeScript
             │
┌────────────┼────────────┐
│            │            │
MongoDB    Redis        WebRTC
(Data)    (Cache/      (P2P Audio/
          Presence)      Video)
                            │
                       STUN / TURN
                       (ICE Servers)
```

---

## 3. Technology Stack

### Frontend
| Technology | Purpose |
|---|---|
| **React** | UI component framework |
| **Vite** | Build tool and dev server |
| **TypeScript** | Type safety |
| **React Router** | Client-side routing |
| **TanStack Query** | Server state management, caching, sync |
| **Socket.IO Client** | Real-time WebSocket communication |
| **WebRTC** | Peer-to-peer audio and video |
| **Tailwind CSS** | Utility-first styling |

> Avoid making the frontend unnecessarily heavy. Each dependency must justify its inclusion.

### Backend
| Technology | Purpose |
|---|---|
| **Node.js** | Runtime environment |
| **Express.js** | HTTP server and routing |
| **TypeScript** | Type safety |
| **Socket.IO** | Real-time event handling |
| **JWT** | Authentication tokens |
| **MongoDB** | Primary database |
| **Mongoose** | MongoDB ODM |
| **Redis** | Presence cache, session state, pub/sub |

### Infrastructure
| Component | Technology |
|---|---|
| **Frontend hosting** | CDN / Static hosting (Vercel / Netlify) |
| **Backend hosting** | Node.js server (Railway / Fly.io / AWS) |
| **Database** | MongoDB Atlas |
| **Real-time** | Socket.IO (same Node.js server) |
| **Cache / Presence** | Redis (Upstash / Redis Cloud) |
| **WebRTC ICE** | STUN + TURN servers (Coturn / Twilio TURN) |

---

## 4. Frontend Architecture

### Project Structure
```
src/
├── components/          # Reusable UI components
│   ├── ui/              # Buttons, inputs, modals, avatars
│   ├── layout/          # Page shells, sidebars
│   └── common/          # Shared components (loaders, toasts)
├── pages/               # Route-level page components
│   ├── LoginPage.tsx
│   ├── RegisterPage.tsx
│   ├── DashboardPage.tsx
│   └── RoomPage.tsx
├── layouts/             # Layout wrappers
│   ├── AuthLayout.tsx
│   └── AppLayout.tsx
├── features/            # Feature-specific logic (co-located)
│   ├── auth/            # Login, register, token handling
│   ├── couple/          # Invite, accept, couple profile
│   ├── room/            # Room state, room joining
│   ├── chat/            # Messages, typing, read receipts
│   ├── calls/           # Voice/video call UI and state
│   ├── media/           # YouTube player, media sync
│   └── presence/        # Online/offline/away status
├── hooks/               # Custom React hooks
├── services/            # API call wrappers (axios/fetch)
├── socket/              # Socket.IO client setup + event handlers
├── webrtc/              # WebRTC peer connection management
├── store/               # Global state (Zustand or Context)
├── utils/               # Utility functions
└── types/               # TypeScript type definitions
```

### State Management Strategy
| State Type | Tool |
|---|---|
| Server state (API data) | TanStack Query |
| Real-time UI state | React Context + useReducer |
| Global app state | Zustand (lightweight) |
| Local component state | useState / useReducer |

---

## 5. Backend Architecture

### Project Structure
```
src/
├── modules/             # Feature modules (self-contained)
│   ├── auth/
│   │   ├── auth.controller.ts
│   │   ├── auth.service.ts
│   │   ├── auth.routes.ts
│   │   └── auth.dto.ts
│   ├── users/
│   ├── couples/
│   ├── rooms/
│   ├── messages/
│   ├── calls/
│   ├── media/
│   └── presence/
├── middleware/          # Auth guards, error handlers, rate limiting
├── socket/              # Socket.IO server setup + event handlers
│   ├── socket.server.ts
│   ├── handlers/
│   │   ├── chat.handler.ts
│   │   ├── call.handler.ts
│   │   ├── media.handler.ts
│   │   └── presence.handler.ts
├── webrtc/              # WebRTC signaling logic
├── config/              # Environment config, constants
├── database/            # MongoDB and Redis connections
├── utils/               # Shared utilities
└── app.ts               # Express app entry point
```

> **Rule:** Use feature/module-based architecture. Never put everything into giant controllers or services.

---

## 6. Database Design

### User Collection
```
User
├── _id           (ObjectId)
├── name          (String)
├── username      (String, unique)
├── email         (String, unique)
├── passwordHash  (String)
├── avatar        (String, URL)
├── status        (Enum: online | away | offline)
├── lastSeen      (Date)
├── createdAt     (Date)
└── updatedAt     (Date)
```

### Couple Collection
```
Couple
├── _id           (ObjectId)
├── userOne       (ObjectId → User)
├── userTwo       (ObjectId → User)
├── roomId        (ObjectId → Room)
├── status        (Enum: pending | active | ended)
├── createdAt     (Date)
└── updatedAt     (Date)
```

### Room Collection
```
Room
├── _id           (ObjectId)
├── coupleId      (ObjectId → Couple)
├── name          (String)
├── activeMedia   (Object → MediaSession embedded)
├── createdAt     (Date)
└── updatedAt     (Date)
```

### Message Collection
```
Message
├── _id           (ObjectId)
├── roomId        (ObjectId → Room)
├── senderId      (ObjectId → User)
├── content       (String)
├── type          (Enum: text | emoji | system)
├── createdAt     (Date)
├── deliveredAt   (Date, nullable)
└── readAt        (Date, nullable)
```

### Call Collection
```
Call
├── _id           (ObjectId)
├── roomId        (ObjectId → Room)
├── callerId      (ObjectId → User)
├── receiverId    (ObjectId → User)
├── type          (Enum: voice | video)
├── status        (Enum: ringing | connected | ended | rejected | missed)
├── startedAt     (Date)
└── endedAt       (Date, nullable)
```

### MediaSession Collection
```
MediaSession
├── roomId        (ObjectId → Room)
├── provider      (Enum: youtube | instagram)
├── mediaId       (String — video ID)
├── status        (Enum: playing | paused | idle)
├── position      (Float — seconds)
├── updatedBy     (ObjectId → User)
└── updatedAt     (Date)
```

---

## 7. API Design

### Base URL
```
/api/v1/
```

### Authentication Endpoints
```
POST   /api/v1/auth/register      → Register new user
POST   /api/v1/auth/login         → Login, get JWT
POST   /api/v1/auth/refresh       → Refresh access token
POST   /api/v1/auth/logout        → Invalidate session
GET    /api/v1/auth/me            → Get current user profile
```

### Couple Endpoints
```
POST   /api/v1/couple/invite      → Generate invite link/code
POST   /api/v1/couple/accept      → Accept an invitation
GET    /api/v1/couple             → Get current couple info
DELETE /api/v1/couple             → Disconnect couple (future)
```

### Room Endpoints
```
POST   /api/v1/rooms              → Create room (auto-called on couple creation)
GET    /api/v1/rooms/:roomId      → Get room details + current state
```

### Message Endpoints
```
GET    /api/v1/rooms/:roomId/messages    → Get paginated message history
POST   /api/v1/rooms/:roomId/messages   → Send a message (REST fallback)
```

---

## 8. Socket.IO Events

### Presence Events
```
presence:online         → User came online
presence:offline        → User went offline
presence:update         → Status changed (e.g. away)
```

### Chat Events
```
message:send            → Client sends a message
message:new             → Server broadcasts new message to room
message:delivered       → Message delivered to recipient
message:read            → Recipient opened and read the message
typing:start            → User started typing
typing:stop             → User stopped typing
```

### Call Events
```
call:offer              → Initiator sends call invite
call:ring               → Server notifies recipient of incoming call
call:accept             → Recipient accepts the call
call:reject             → Recipient rejects the call
call:end                → Either party ends the call
call:busy               → Recipient is already in a call
```

### WebRTC Signaling Events
```
webrtc:offer            → SDP offer from caller
webrtc:answer           → SDP answer from receiver
webrtc:ice-candidate    → ICE candidate exchange
```

### Media Sync Events
```
media:load              → Load a new video/media
media:play              → Play event with position
media:pause             → Pause event with position
media:seek              → Seek to position
media:change            → Change to a different video
```

---

## 9. WebRTC Architecture

```
Browser A                 Signaling Server                Browser B
    │                    (Node.js + Socket.IO)                │
    │                                                         │
    │──── webrtc:offer ──────────────────────────────────────►│
    │                                                         │
    │◄─── webrtc:answer ─────────────────────────────────────│
    │                                                         │
    │──── webrtc:ice-candidate ───────────────────────────────►│
    │◄─── webrtc:ice-candidate ──────────────────────────────│
    │                                                         │
    │◄══════════════ P2P Audio / Video (WebRTC) ═════════════►│
    │                      (Direct)                           │
```

ICE servers configuration:
```
STUN: stun.l.google.com:19302 (free, for discovery)
TURN: Self-hosted Coturn or Twilio (for relay behind NAT)
```

---

## 10. Key Architectural Modules

### CallManager
Manages the full lifecycle of a call:
```
IDLE → OUTGOING → RINGING → CONNECTED → MINIMIZED → ENDED
```

Call State Object:
```json
{
  "callId": "...",
  "roomId": "...",
  "callerId": "...",
  "receiverId": "...",
  "type": "VIDEO",
  "status": "RINGING",
  "startedAt": "..."
}
```

### MediaManager
Central module for all shared media:
```
MediaManager
│
├── YouTube       (Phase 7)
├── Instagram     (Phase 9)
└── Future Media  (extensible)
```

Media State:
```json
{
  "roomId": "...",
  "mediaType": "youtube",
  "mediaId": "dQw4w9WgXcQ",
  "status": "playing",
  "position": 124.5,
  "updatedBy": "userId",
  "updatedAt": "..."
}
```

### MediaProvider Interface
Instagram and all future media providers are isolated behind a `MediaProvider` interface:
- Instagram's API/embedding capabilities can change without affecting room architecture
- New providers can be added without changing core room logic

---

## 11. Security Architecture

### Authentication
- Passwords stored using **bcrypt** or **Argon2** (never plain text)
- JWTs for access tokens (short-lived, ~15 minutes)
- Refresh tokens stored securely (httpOnly cookies)
- Token rotation on each refresh

### Authorization
Every room request must verify **two conditions**:
1. User is authenticated
2. User belongs to that specific room

```
if (!couple.members.includes(userId)) {
  throw new ForbiddenError();
}
```

> **Never trust `roomId` from the frontend** without server-side authorization.

### Room Privacy
- Only User A and User B can enter their room
- Server enforces this on every REST and Socket.IO request
- No admin backdoor in MVP

### Additional Security Measures
| Measure | Implementation |
|---|---|
| HTTPS | TLS everywhere |
| Rate limiting | express-rate-limit |
| Input validation | Zod or Joi schemas |
| MongoDB sanitization | mongo-sanitize |
| CORS restriction | Whitelist frontend domain only |
| WebSocket authentication | JWT validation on `connection` event |
| Secure cookies | `httpOnly`, `sameSite`, `secure` flags |

---

## 12. External Call Interference — Deliberate Omission

### What TogetherSpace Controls
- Its own Voice Call
- Its own Video Call

### What TogetherSpace Cannot Control
- SIM phone calls (OS controlled)
- WhatsApp calls (WhatsApp + OS controlled)
- Any other app's call lifecycle

```
OS
│
├── SIM call
├── WhatsApp
├── Other calling apps
└── Browser
        │
        └── TogetherSpace
```

**Decision:** MVP web architecture will **not attempt** to interfere with SIM/WhatsApp calls. The browser behaves normally when OS interrupts audio/video. Native mobile integration can be built in a future phase using platform-supported calling frameworks.

---

## 13. Notification System

### MVP: Browser Notifications
```
❤ Partner is calling you
💬 New message from [Partner Name]
🎬 Partner started a video
```

> Notifications will **not** attempt to impersonate or override the OS native call UI.

---

## 14. Performance Requirements

| Metric | Target |
|---|---|
| Initial app load | < 2–3 seconds on a reasonable connection |
| Real-time message delivery | Sub-second perceived latency |
| Room loading strategy | Lazy — load room first, then messages, then media |

### Room Loading Order
```
1. Room metadata
2. Recent messages (last 50)
3. Current media state
4. Call state (if any)
```

Use lazy loading for non-critical features.

---

## 15. Scalability Targets

| Stage | Couples Supported |
|---|---|
| MVP Launch | 1,000 |
| Growth Phase | 10,000 |
| Scale Phase | 100,000 |

Architecture supports this through:
- Stateless Express API (horizontal scaling)
- Redis for shared presence state across instances
- Socket.IO with Redis adapter for multi-instance real-time
- MongoDB with proper indexing

---

## 16. Availability Target

```
Target: 99.5%+ uptime
```

---

*Architecture Document — TogetherSpace MVP — September 2026*
