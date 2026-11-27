# 📋 TogetherSpace — Development Rules & Standards

> **Version:** 1.0  
> **Date:** September 2026  
> **Applies to:** All contributors  

---

## 1. Core Philosophy

These rules exist to protect the product's soul. TogetherSpace must always remain:

> **A lightweight, fast, private, intimate space for two people — not a bloated social network.**

If a decision contradicts this, the decision is wrong.

---

## 2. Product Rules

### 2.1 — The Room Is the Product
- Every feature must serve the room experience
- The room is always the center of the UX — not calls, not chat, not media
- Calls, chat, and media are **activities inside the room**, not standalone features
- Never design features that feel like separate "apps bolted together"

### 2.2 — Two People Only (MVP)
- A room always has exactly **two** members in MVP
- Never allow a third user to join, peek, or interact with a couple's room
- Group rooms are explicitly out of scope for MVP

### 2.3 — Privacy Is Non-Negotiable
- A couple's room data is private to them only
- No admin UI should expose message content
- No analytics system should log message content
- Room authorization must be checked server-side on **every** request

### 2.4 — Simplicity Over Features
- If a feature makes the app more complex without significantly improving co-presence, defer it
- The MVP scope is fixed. Do not scope-creep during MVP development
- When in doubt: defer, don't add

### 2.5 — Mobile-First Design
- Every UI decision must consider mobile first
- Desktop is an enhancement, not the baseline
- Touch targets must be large enough (minimum 44×44px)
- No hover-only interactions — all interactions must work with touch

---

## 3. Engineering Rules

### 3.1 — Module Boundaries
- Each feature is a self-contained module (auth, couples, rooms, chat, calls, media, presence)
- Modules must not directly import from each other's internals
- Shared logic belongs in `utils/` or a shared service layer
- Never put all logic in a single giant controller or service file

### 3.2 — No Over-Engineering
- Do not add abstractions, design patterns, or infrastructure that the MVP doesn't need
- YAGNI: You Aren't Gonna Need It — build for today's requirements
- Add complexity only when complexity is justified by a real, current requirement

### 3.3 — TypeScript Everywhere
- TypeScript is mandatory on both frontend and backend
- No `any` types — use `unknown` and narrow properly
- All API request/response shapes must have TypeScript types
- All Socket.IO events must be typed

### 3.4 — Error Handling
- All API endpoints must return structured error responses
- All Socket.IO handlers must handle errors gracefully and not crash the server
- Frontend must handle all error states (network failure, unauthorized, not found)
- Never expose raw error stack traces to the client

### 3.5 — Environment Configuration
- All secrets and config values must be in environment variables (`.env`)
- Never hard-code API keys, database URIs, or JWT secrets in source code
- Use a `.env.example` file to document required environment variables
- Different configs for development, staging, and production

### 3.6 — API Versioning
- All API routes are prefixed with `/api/v1/`
- Breaking changes must bump the version (`/api/v2/`)
- Never remove or change an endpoint in a way that breaks existing clients without a version bump

### 3.7 — Code Style
- Use ESLint and Prettier — both must pass before merge
- No `console.log` in production code — use a proper logger (Winston/Pino)
- Functions must be small and single-responsibility
- Variable and function names must be descriptive — no `x`, `tmp`, `data` without context

### 3.8 — Commit Messages
Follow Conventional Commits format:
```
feat: add video call mini overlay
fix: correct message read receipt logic
chore: update dependencies
refactor: extract callManager into separate module
docs: update architecture document
test: add unit tests for couple invite flow
```

---

## 4. Security Rules

### 4.1 — Password Storage
- Passwords must **never** be stored in plain text
- Use **bcrypt** (minimum 10 rounds) or **Argon2**
- Never log passwords, even in development

### 4.2 — JWT Handling
- Access tokens must be short-lived (15 minutes)
- Refresh tokens must be rotated on each use
- Refresh tokens must be stored in httpOnly, secure cookies — not localStorage
- On logout, invalidate the refresh token server-side (store in Redis blacklist)

### 4.3 — Room Authorization
- Every REST request touching a room must verify: `user is authenticated` AND `user belongs to this room`
- Every Socket.IO event touching a room must verify the same
- Never trust the `roomId` sent from the client without server-side verification

### 4.4 — Input Validation
- All incoming API request bodies must be validated with a schema (Zod recommended)
- All Socket.IO event payloads must be validated before processing
- Sanitize MongoDB query parameters to prevent injection attacks

### 4.5 — CORS
- CORS must only allow the specific frontend domain
- Never use `*` wildcard in production CORS config
- Preflight requests must be handled correctly

### 4.6 — Rate Limiting
- Authentication endpoints (register, login) must be rate-limited
- Apply general rate limiting on all API routes
- Socket.IO connections should be rate-limited per IP

### 4.7 — WebSocket Authentication
- Socket.IO connections must be authenticated via JWT on the initial `connection` event
- Unauthenticated sockets must be disconnected immediately
- Room events must validate room membership before broadcasting

### 4.8 — No Sensitive Data in Logs
- Never log: passwords, tokens, message content, or personal user data
- Logs should contain: timestamps, request IDs, error codes, user IDs (not names)

---

## 5. Real-Time Rules

### 5.1 — Socket.IO Event Naming
- Events follow the format: `domain:action` (e.g., `message:send`, `call:accept`)
- Events must be documented in the architecture document before implementation
- Never use generic event names like `update` or `data`

### 5.2 — Presence Management
- Presence state (online/away/offline) must be stored in Redis, not MongoDB
- Presence must handle reconnection gracefully — a reconnect within 5 seconds should not flash "offline"
- `lastSeen` timestamp must be updated in MongoDB when user goes offline

### 5.3 — Media Synchronization
- All media sync events must include `position` (playback position in seconds) and `updatedAt` (timestamp)
- The server must be the source of truth for media state — not the client
- When a user joins a room mid-video, they must receive the current media state and position

### 5.4 — WebRTC Signaling
- All WebRTC signaling (offer, answer, ICE candidates) must pass through the server — never directly peer-to-peer in signaling
- The actual audio/video stream is peer-to-peer after signaling completes
- ICE candidates must use both STUN and TURN for reliability behind NAT

---

## 6. External Integrations Rules

### 6.1 — YouTube
- Only use the official YouTube IFrame API
- Video ID must be extracted and validated before loading the player
- Never attempt to download or re-host YouTube content

### 6.2 — Instagram
- Instagram integration must be isolated behind the `MediaProvider` interface
- Never scrape Instagram content
- Instagram's embedding limitations must be respected — if embedding is not supported, show a proper error UI
- This feature must not block YouTube development

### 6.3 — External Call Interception
- TogetherSpace must **not** attempt to intercept, detect, or control SIM calls, WhatsApp calls, or any external app's call lifecycle from the web
- This is technically unreliable and outside the browser's jurisdiction
- Native platform integration for this is a future native app decision

### 6.4 — Notifications
- Browser notifications must request permission — never assume it is granted
- Notification content must never impersonate OS call UI
- Graceful degradation: if notifications are blocked, the UI must still show the relevant state in-app

---

## 7. Performance Rules

### 7.1 — Bundle Size
- Regularly audit the frontend bundle size
- Do not add a library if a native browser API can do the job
- Lazy-load non-critical routes and components

### 7.2 — Database Queries
- All frequently-queried fields must be indexed (e.g., `roomId`, `senderId`, `createdAt` on messages)
- Never fetch entire collections — always filter and paginate
- Message history must be paginated (page size: 50 messages)

### 7.3 — Room Loading Strategy
Load in this exact order — do not load everything at once:
```
1. Room metadata and partner status
2. Recent messages (last 50)
3. Current media state
4. Active call state (if any)
```

### 7.4 — Caching
- User profile data should be cached in Redis (TTL: 5 minutes)
- Presence state is always served from Redis — never MongoDB
- Media state is served from Redis for fast reads

---

## 8. What Is Explicitly Out of Scope (MVP)

These must not be built, designed, or even prototyped during MVP:

| Out of Scope | Reason |
|---|---|
| Public social feed | Contradicts private room concept |
| Followers / Following | Not a social network |
| Group calls (3+ people) | MVP is two-person only |
| Payment / Subscriptions | Post-MVP |
| AI companion / chatbot | Post-MVP |
| Voice transcription | Post-MVP |
| File storage / sharing | Post-MVP |
| Music streaming | Post-MVP |
| Full Instagram scraping | Against ToS, technically fragile |
| Native phone call interception | Not possible from browser |
| WhatsApp call interception | Not controllable from browser |
| Native Android / iOS app | Post-MVP |

If someone proposes any of these during MVP development, they should be added to the post-MVP backlog — not to the current sprint.

---

## 9. Documentation Rules

### 9.1 — These Documents Must Stay Updated
- `PRD.md` — update when product decisions change
- `ARCHITECTURE.md` — update when tech decisions change
- `RULES.md` — update when a new rule is established (this document)
- `DESIGNS.md` — update when UI/UX decisions change
- `TASKS.md` — update as tasks are created and completed
- `MEMORY.md` — update when important decisions are made

### 9.2 — Code Documentation
- Every module must have a brief comment at the top explaining its purpose
- Complex logic must have inline comments
- All API endpoints must be self-documenting via clear route naming

### 9.3 — Socket Events
- All Socket.IO events must be listed in `ARCHITECTURE.md`
- Both client-emitted and server-emitted events must be documented

---

## 10. Decision-Making Rule

When making any decision — technical or product — ask these questions in order:

1. **Does this serve the core experience?** (Two people feeling present together)
2. **Does this keep the app lightweight and fast?**
3. **Does this maintain privacy?**
4. **Is this in MVP scope?**
5. **Is this the simplest solution that works?**

If the answer to any of these is **No** — reconsider.

---

*Rules Document — TogetherSpace MVP — September 2026*
