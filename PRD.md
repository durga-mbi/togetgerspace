# 💕 TogetherSpace — Product Requirements Document (PRD)

> **Version:** 1.0  
> **Date:** September 2026  
> **Status:** MVP Planning  
> **Author:** TogetherSpace Team

---

## 1. Product Overview

| Field | Value |
|---|---|
| **Product Name** | TogetherSpace |
| **Working Name** | TogetherSpace |
| **Category** | Long-distance relationship / Social / Co-presence platform |
| **Primary Experience** | Two people enter a private digital space and feel like they are spending time together |
| **Core Idea** | *"Distance disappears when we share the same space."* |

---

## 2. Product Vision

TogetherSpace is a **lightweight real-time platform** designed primarily for couples in long-distance relationships.

Instead of juggling separate applications:

| Current Pain | App Used |
|---|---|
| Chatting | WhatsApp |
| Reels / Short videos | Instagram |
| Watching videos | YouTube |
| Video/voice calls | Zoom / Google Meet |
| Playing together | Various gaming apps |

TogetherSpace **brings the full experience into one shared private room.**

The two users should feel as though:
> *"We are sitting together in the same room, even though we're physically far apart."*

---

## 3. Problem Statement

Long-distance couples currently experience constant **app-switching friction**:

```
Video call → WhatsApp → Send YouTube link → Open YouTube
→ "Wait, where are you?" → Resume call → Send Instagram reel
→ Switch app again...
```

This creates emotional and technical friction. TogetherSpace solves this by creating a **persistent shared environment** where everything lives together:

```
TOGETHERSPACE
│
┌───────────┼───────────┐
│           │           │
Chat       Calls      Media
│           │           │
└───────────┼───────────┘
            │
       Shared Room
```

---

## 4. Target Users

### Primary Users (MVP Focus)
- Long-distance couples
- Partners living in different cities
- Partners living in different countries
- Couples who want shared online activities

### Secondary Users (Post-MVP)
- Best friends
- Families
- Study partners
- Gaming partners

> **MVP Constraint:** Focus only on **two-person private spaces**.

---

## 5. MVP Goal

The MVP must prove one thing:

> **Can two people enter the same private digital room and naturally spend time together?**

### MVP Core Features
1. Private Room
2. Real-time Chat
3. Voice Call
4. Video Call
5. Shared YouTube
6. Presence System

> Do **not** overload Version 1 with dozens of features.

---

## 6. Core User Experience Flow

```
User opens application
         ↓
       Login
         ↓
     Dashboard
         ↓
   Our Space ❤
         ↓
    Enter Room
```

### Inside the Room (Desktop)

```
┌─────────────────────────────────────────────┐
│                ❤ Our Space                  │
│                                             │
│         You              Partner            │
│          🟢                🟢               │
│                                             │
│  ┌─────────────────────────────────────┐   │
│  │                                     │   │
│  │           Shared Media              │   │
│  │                                     │   │
│  └─────────────────────────────────────┘   │
│                                             │
│               💬 Chat                       │
│                                             │
│         🎙 Voice   📹 Video   ❤            │
│                                             │
└─────────────────────────────────────────────┘
```

---

## 7. Product Principles

| # | Principle | Description |
|---|---|---|
| 1 | **Lightweight** | Avoid unnecessary libraries and heavy UI frameworks |
| 2 | **Fast** | Room should load quickly |
| 3 | **Real-time** | Changes should appear immediately |
| 4 | **Private** | A couple's room is completely private |
| 5 | **Simple** | UI must be understood without instructions |
| 6 | **Mobile-first** | MVP is web, but UI must work beautifully on mobile browsers |
| 7 | **Native-friendly architecture** | Backend should later support Web + Android + iOS |

---

## 8. Feature Phases

### 🟢 Phase 1 — Authentication
- User Registration
- User Login / Logout
- JWT-based authentication
- Password hashing (bcrypt / Argon2)
- Refresh token mechanism
- Session management
- Basic profile (name, username, avatar, online status)

### 🟢 Phase 2 — Couple System
- Couple invitation flow (User A generates invite → User B accepts)
- Couple relationship established in database
- Private room auto-created on couple formation
- Only two users allowed per MVP room

**Couple Database Model:**
```
Couple
├── userA
├── userB
├── roomId
├── createdAt
└── status
```

### 🟢 Phase 3 — Shared Workspace
- Room UI (Our Space ❤)
- Presence system (🟢 Online / 🟡 Away / ⚫ Offline)
- Last seen timestamp
- Real-time Socket.IO events: `user:online`, `user:offline`, `user:typing`, `user:joined`, `user:left`
- Socket reconnection handling

### 🟢 Phase 4 — Real-Time Chat
- Text messages with emoji support
- Message timestamps
- Sent / Delivered / Read status (read receipts)
- Typing indicator
- Message history with pagination

> **NOT in MVP:** Voice messages, file sharing, GIF search, stickers, message reactions, editing

### 🟢 Phase 5 — Voice Call
- WebRTC-based audio
- Signaling server via WebSocket
- Start / Accept / Reject / End call
- Mute / Speaker control
- Call timer
- Connection state display

### 🟢 Phase 6 — Video Call
- All Phase 5 features +
- Camera on/off toggle
- Full-screen video
- **Mini call (floating window)** — video call becomes a small overlay while other activities continue
- Call timer
- Connection quality indicator
- Reconnection handling

**Mini Call Layout:**
```
┌──────────────────────────────────┐
│                                  │
│           YouTube                │
│                                  │
│   ┌─────────────┐                │
│   │  Partner 📹 │                │
│   │             │                │
│   └─────────────┘                │
│                                  │
└──────────────────────────────────┘
```

### 🟢 Phase 7 — Shared YouTube
- User pastes YouTube URL → system extracts video ID
- Synchronized: Play, Pause, Seek, Position, Video Change
- Both users watch together in real time

**Sync Event Example:**
```json
{
  "type": "MEDIA_PLAY",
  "roomId": "...",
  "position": 125.4
}
```

### 🟢 Phase 8 — Combined Experience
- Video Call + Chat + YouTube all active simultaneously
- Mini call overlays on top of YouTube player
- Chat remains accessible at all times

### 🟡 Phase 9 — Instagram Support
- Instagram URL validation
- Supported embed/content handling
- Shared media state where technically permitted
- Fallback/error UI for restricted content
- Isolated behind `MediaProvider` interface (so restrictions don't break room architecture)

### 🟡 Phase 10 — Polish
- Animations and micro-interactions
- Loading skeletons
- Better mobile UI
- Error states and empty states
- Network recovery handling
- Toast notifications
- Accessibility improvements
- Performance optimization

---

## 9. Room UI Design

### Desktop Layout
```
┌──────────────────────────────────────────────────┐
│  ❤ TogetherSpace                    👤 Profile   │
├─────────────┬────────────────────────────────────┤
│             │                                    │
│  OUR SPACE  │        Shared Activity             │
│             │                                    │
│  💬 Chat    │                                    │
│  🎬 Media   │                                    │
│  🎮 Games   │                                    │
│             │                                    │
├─────────────┴────────────────────────────────────┤
│  💬 Message...                    🎙  📹  ❤      │
└──────────────────────────────────────────────────┘
```

### Mobile Layout
```
┌─────────────────────┐
│    ❤ Our Space      │
├─────────────────────┤
│                     │
│   Shared Activity   │
│                     │
├─────────────────────┤
│    Partner 📹       │
├─────────────────────┤
│     Messages        │
│                     │
│       Hey ❤         │
│                     │
├─────────────────────┤
│  🎙   📹   🎬   ❤  │
└─────────────────────┘
```

---

## 10. What is NOT in MVP

| Feature | Status |
|---|---|
| Public social feed | ❌ Not in MVP |
| Followers / Following | ❌ Not in MVP |
| Public profiles | ❌ Not in MVP |
| Group calls | ❌ Not in MVP |
| Large group rooms | ❌ Not in MVP |
| Complex gaming system | ❌ Not in MVP |
| Payment / Subscriptions | ❌ Not in MVP |
| AI companion | ❌ Not in MVP |
| Voice transcription | ❌ Not in MVP |
| File storage system | ❌ Not in MVP |
| Music streaming | ❌ Not in MVP |
| Full Instagram scraping | ❌ Not in MVP |
| Native phone-call interception | ❌ Not in MVP (native phase) |
| WhatsApp-call interception | ❌ Not controllable from web |

---

## 11. Final MVP Feature Checklist

| Feature | MVP Status |
|---|---|
| Registration / Login | ✅ |
| Couple invitation | ✅ |
| Private room | ✅ |
| Online / Offline presence | ✅ |
| Real-time chat | ✅ |
| Typing indicator | ✅ |
| Read receipts | ✅ |
| Voice call | ✅ |
| Video call | ✅ |
| Mini video call (overlay) | ✅ |
| YouTube player | ✅ |
| YouTube synchronization | ✅ |
| Browser notifications | ✅ |
| Instagram | 🟡 Phase 9 |
| Games | ❌ Later |
| Native Android | ❌ Later |
| Native iOS | ❌ Later |
| SIM-call integration | ❌ Native phase |
| WhatsApp integration | ❌ Not controllable from web |

---

## 12. The Most Important Product Decision

> **Don't think of this as: "A website with video calling."**  
> **Think of it as: "A persistent digital room for two people."**

That changes the architecture and UX. The call is only **one activity inside the room**. The **room is the actual product.**

```
OUR SPACE ❤
│
┌──────────────┼──────────────┐
│              │              │
Chat         Video         YouTube
│              │              │
├──────────────┼──────────────┤
│              │              │
Games        Photos         Future
```

This keeps the application **small, modular, and extensible** — rather than turning it into a huge all-in-one social network.

---

*Document prepared for TogetherSpace MVP planning — September 2026*
