# 🧠 TogetherSpace — Memory & Decision Log

> **Purpose:** A living document that captures key decisions, open questions, lessons learned, and context that must not be lost.  
> **Rule:** Update this document whenever an important decision is made, a gotcha is discovered, or a direction changes.  
> **Date Started:** September 2026  

---

## 1. Product Identity

| Key | Value |
|---|---|
| **What this is** | A persistent digital room for two people — not a video-calling app |
| **Core metaphor** | "We're sitting in the same room together" |
| **Primary emotion** | Warmth, intimacy, presence |
| **Target user** | Long-distance couples (MVP) |
| **MVP size** | Two users, one private room per couple |
| **The most important rule** | The room is the product. Calls and media are activities inside the room. |

---

## 2. Key Product Decisions

### Decision: Room-Centric Architecture
**Date:** September 2026  
**Decision:** The room is the primary product entity — not calls, not chat. Everything else (call, YouTube, chat) is an activity that happens inside the room.  
**Rationale:** This defines the UX and architecture. A video-calling-first approach would produce a Zoom clone. A room-first approach produces TogetherSpace.  
**Impact:** Room must persist, load first, and always be the context for all activities.

---

### Decision: MVP Scope — Fixed
**Date:** September 2026  
**Decision:** The MVP scope is locked to Phases 0–8 (Authentication, Couple, Presence, Chat, Voice, Video, YouTube, Combined).  
**Rationale:** Prevent scope creep. The MVP must prove one thing: can two people enter the same digital room and naturally spend time together?  
**Impact:** All feature requests during MVP must go to the deferred backlog unless they are blockers.

---

### Decision: Two-Person Rooms Only
**Date:** September 2026  
**Decision:** Rooms support exactly two people in MVP. Group rooms are explicitly out of scope.  
**Rationale:** Keeps data model, authorization, and UX simple. Group calls and rooms require significantly different architecture.  
**Impact:** Authorization logic can assume exactly two members at all times.

---

### Decision: Dark Mode Only
**Date:** September 2026  
**Decision:** TogetherSpace launches in dark mode only. No light mode in MVP.  
**Rationale:** Dark mode fits the intimate, late-night use case. The pink/purple accent palette looks best on dark. One design to maintain = faster execution.  
**Impact:** Light mode is post-MVP.

---

### Decision: No External Call Interference
**Date:** September 2026  
**Decision:** TogetherSpace will NOT attempt to detect, intercept, or control SIM calls, WhatsApp calls, or any external calling app from the web browser.  
**Rationale:** This is technically unreliable from a browser context. The OS controls these. Attempting this would create fragile, platform-dependent code for minimal benefit.  
**Impact:** When a user receives a SIM/WhatsApp call, the browser audio/video behaves normally (OS takes over). No special handling.  
**Future:** Native Android/iOS apps may use platform calling frameworks (CallKit, ConnectionService) for deeper integration.

---

### Decision: Mini Video Call Overlay
**Date:** September 2026  
**Decision:** During a video call, the call can be minimized to a floating overlay (picture-in-picture style) inside the room.  
**Rationale:** The room must remain accessible during a call. If the call takes over the full screen, the couple can't use YouTube, chat, etc. simultaneously — defeating the core experience.  
**Impact:** CallManager must support a `MINIMIZED` state. The call overlay is a floating component with its own z-index layer.

---

### Decision: Media Synchronization via Server
**Date:** September 2026  
**Decision:** The server is the source of truth for media state (play/pause/seek/position). Clients emit events to server; server validates and broadcasts to room.  
**Rationale:** Prevents sync drift. If clients sync peer-to-peer, network asymmetry causes one user to be ahead/behind. Server-mediated sync ensures both get the same command simultaneously.  
**Impact:** MediaManager lives on the backend. Clients receive authoritative state from server.

---

### Decision: Instagram Isolated Behind MediaProvider Interface
**Date:** September 2026  
**Decision:** Instagram support is abstracted behind a `MediaProvider` interface. Instagram is Phase 9, not Phase 7.  
**Rationale:** Instagram's embedding APIs and restrictions change frequently. Tightly coupling it to the room architecture would make future breakage hard to fix. The interface means Instagram can be swapped, disabled, or updated without touching room logic.  
**Impact:** YouTube is Phase 7. Instagram is Phase 9. Both use the same interface but different implementations.

---

### Decision: Browser Notifications Only (MVP)
**Date:** September 2026  
**Decision:** Notifications in MVP are browser push notifications only — not OS-level native notifications.  
**Rationale:** Web-only MVP. Native notifications require native apps (post-MVP).  
**Impact:** Users must grant browser notification permission. The app must handle permission denial gracefully (show state in-app instead).

---

### Decision: TypeScript Everywhere
**Date:** September 2026  
**Decision:** Both frontend and backend use TypeScript. No JavaScript files.  
**Rationale:** Prevents a large class of bugs (type mismatches between client/server events). Especially important for Socket.IO event payloads.  
**Impact:** TypeScript must be configured for both `frontend/` and `backend/`. All Socket.IO events must have shared type definitions.

---

### Decision: Module-Based Architecture (Not MVC)
**Date:** September 2026  
**Decision:** Both frontend and backend use feature/module-based folder structure — not a traditional MVC layout.  
**Rationale:** As the app grows, MVC-style (`all-controllers/`, `all-models/`, `all-services/`) becomes impossible to navigate. Module-based means each feature is self-contained.  
**Impact:** Each backend module contains its own controller, service, routes, and DTOs. Each frontend feature contains its own components, hooks, and API calls.

---

## 3. Technical Context

### Why Socket.IO Instead of Raw WebSocket?
- Automatic reconnection out of the box
- Room/namespace management (crucial for per-couple rooms)
- Event-based API (cleaner than raw message handling)
- Works with Redis adapter for multi-server scaling
- Widely used, well-maintained

### Why TanStack Query on Frontend?
- Handles server state (caching, refetching, pagination)
- Reduces boilerplate for API calls
- Works alongside Socket.IO (not in conflict — Query handles REST, Socket.IO handles real-time)

### Why Redis for Presence?
- Presence state is ephemeral — it should expire, not persist
- Redis TTL handles automatic cleanup when servers crash
- Sub-millisecond reads for high-frequency presence checks
- Redis pub/sub enables broadcasting presence across multiple server instances

### Why MongoDB?
- Flexible schema — message types may evolve
- Good fit for document-style data (messages, calls, media sessions)
- Mongoose provides type safety with TypeScript
- Scales horizontally with sharding

### WebRTC + TURN Decision
- STUN alone fails behind symmetric NAT (common in corporate networks, some mobile carriers)
- TURN relay is required for reliable connections
- Plan: Use Coturn (self-hosted) or Twilio TURN (managed) from the start — don't defer

---

## 4. Naming Conventions

| Thing | Convention | Example |
|---|---|---|
| Socket events | `domain:action` | `message:send`, `call:accept` |
| React components | PascalCase | `ChatBubble`, `MiniCallOverlay` |
| Custom hooks | `use` prefix | `usePresence`, `useWebRTC` |
| API endpoints | `/api/v1/noun` | `/api/v1/couple`, `/api/v1/rooms` |
| Backend services | Noun + Service | `AuthService`, `MessageService` |
| Backend controllers | Noun + Controller | `AuthController`, `RoomController` |
| Environment vars | `SCREAMING_SNAKE_CASE` | `MONGODB_URI`, `JWT_SECRET` |
| DB collections | Plural, camelCase | `users`, `messages`, `couples` |

---

## 5. Open Questions

*Track unresolved decisions here. Move to Section 2 when resolved.*

| # | Question | Status | Priority |
|---|---|---|---|
| 1 | Which TURN provider: Coturn (self-hosted) or Twilio TURN? | 🔴 Open | High |
| 2 | How to handle couple disconnection — what happens to the room and history? | 🔴 Open | Medium |
| 3 | Should invite codes expire after one use or support multiple uses? | 🟡 Leaning: one-use, 24h TTL | Low |
| 4 | YouTube player controls: should the non-initiating user be able to pause/seek? | 🟡 Leaning: Yes — both can control | Medium |
| 5 | Instagram Phase 9: should we attempt an embed or just link-preview? | 🔴 Open | Low (Phase 9) |
| 6 | How many message pages to pre-load on room open? | 🟡 Leaning: 1 page (50 messages) | Low |
| 7 | Deploy backend: Railway, Fly.io, or self-hosted? | 🔴 Open | Low (deploy phase) |

---

## 6. Lessons Learned

*Track gotchas and hard-learned lessons as development progresses*

| Date | Lesson |
|---|---|
| Sep 2026 | Added RULES.md as a dedicated rules doc — this separates "principles" (PRD) from "enforceable standards" (RULES) |
| Sep 2026 | Mini call overlay was not initially in the feature list — it was identified as critical during Phase 6 design because without it, video call and YouTube are mutually exclusive |
| Sep 2026 | Instagram was deprioritized to Phase 9 (not Phase 8) because its embedding API is fragile and should not block core experience delivery |

---

## 7. Future Ideas (Not MVP)

*Capture ideas before they're forgotten — even if they're far from now*

| Idea | Why Not Now |
|---|---|
| Shared music listening (Spotify) | Requires Spotify Premium OAuth, out of scope |
| Shared drawing / whiteboard | Fun, but not core to co-presence MVP |
| Virtual gift sending (animated emoji) | Nice-to-have, post-polish |
| Relationship milestones / anniversaries | Data feature, post-MVP |
| End-to-end encrypted chat | Architectural change, E2E encryption complicates server-side read receipts |
| Time zone indicator for partner | Simple, can add in Phase 10 polish |
| "Thinking of you" soft nudge (ping) | Quick feature, post-Phase 8 |
| Background ambience sounds (rain, café) | Fun, post-MVP |
| Native Android app | Post-web-MVP |
| Native iOS app | Post-web-MVP |
| CallKit / SIM call integration | Native only |

---

## 8. Key References

| Resource | URL / Location |
|---|---|
| PRD | `./PRD.md` |
| Architecture | `./ARCHITECTURE.md` |
| Rules & Standards | `./RULES.md` |
| Design System | `./DESIGNS.md` |
| Task Tracker | `./TASKS.md` |
| Socket.IO Docs | https://socket.io/docs/ |
| WebRTC MDN Guide | https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API |
| YouTube IFrame API | https://developers.google.com/youtube/iframe_api_reference |
| TanStack Query | https://tanstack.com/query/latest |
| Mongoose Docs | https://mongoosejs.com/docs/ |
| Coturn (TURN server) | https://github.com/coturn/coturn |

---

*Memory Document — TogetherSpace MVP — September 2026*  
*Keep this document alive. Update it. It is the project's institutional memory.*
