# 🎨 TogetherSpace — Design System & UX Specifications

> **Version:** 1.0  
> **Date:** September 2026  
> **Status:** MVP Design  

---

## 1. Design Philosophy

TogetherSpace must feel like a **private, intimate, living space** — not a product or a tool.

### Design Principles

| Principle | What It Means |
|---|---|
| **Warmth** | Colors, typography, and motion should feel warm and personal |
| **Intimacy** | The UI should feel like it belongs to just these two people |
| **Calm** | Nothing should feel alarming, overwhelming, or chaotic |
| **Alive** | The space should feel dynamic — presence indicators, subtle motion |
| **Invisible UI** | The couple focuses on each other, not the interface |
| **Mobile-first** | Designed for phone first, enhanced for desktop |

---

## 2. Color System

### Primary Palette
```
Background (Dark Base)    #0D0D0D   — deep near-black
Surface (Cards, Panels)   #1A1A2E   — deep navy
Surface Elevated          #16213E   — slightly lighter navy
Border                    #2A2A4A   — subtle dark border

Accent Pink               #FF6B9D   — primary brand color (love/warmth)
Accent Purple             #C77DFF   — secondary accent
Accent Gradient           #FF6B9D → #C77DFF (left to right)

Text Primary              #F0F0F0   — near-white
Text Secondary            #A0A0B8   — muted lavender-grey
Text Muted                #5A5A7A   — very muted, for timestamps

Online Green              #4ADE80   — presence: online
Away Amber                #FBBF24   — presence: away
Offline Grey              #4A4A6A   — presence: offline

Call Green                #22C55E   — accept call
Call Red                  #EF4444   — reject / end call
```

### Gradient Usage
```css
/* Brand gradient — use on primary CTAs, headers, highlights */
background: linear-gradient(135deg, #FF6B9D 0%, #C77DFF 100%);

/* Subtle ambient — use on room background */
background: radial-gradient(ellipse at center, #1A1A2E 0%, #0D0D0D 100%);
```

---

## 3. Typography

### Font Selection
```
Primary Font:   'Inter' (Google Fonts)
Display Font:   'Outfit' (Google Fonts) — for headings and brand name
Mono Font:      'JetBrains Mono' — for code/IDs only
```

### Type Scale
```
Display / Brand:     32px  — font: Outfit, weight: 700
H1 Page Title:       28px  — font: Outfit, weight: 600
H2 Section:          22px  — font: Inter,  weight: 600
H3 Card Title:       18px  — font: Inter,  weight: 600
Body Large:          16px  — font: Inter,  weight: 400
Body Default:        14px  — font: Inter,  weight: 400
Body Small:          13px  — font: Inter,  weight: 400
Caption / Timestamp: 11px  — font: Inter,  weight: 400, color: Text Muted
```

### Typography Rules
- Line height: 1.5 for body, 1.2 for headings
- Letter spacing: -0.02em for headings, 0 for body
- Never use system fonts for visible UI text

---

## 4. Spacing System

Based on a **4px base unit**:
```
2xs:    4px
xs:     8px
sm:    12px
md:    16px
lg:    24px
xl:    32px
2xl:   48px
3xl:   64px
4xl:   96px
```

---

## 5. Border Radius
```
sm:    6px    — tags, badges, small elements
md:    12px   — buttons, inputs, small cards
lg:    16px   — cards, panels
xl:    24px   — large panels, modals
full:  999px  — pills, avatar badges, toggles
```

---

## 6. Shadows & Elevation
```
Elevation 1 (Cards):   0 2px 8px rgba(0, 0, 0, 0.3)
Elevation 2 (Modals):  0 8px 32px rgba(0, 0, 0, 0.5)
Elevation 3 (Overlays): 0 16px 64px rgba(0, 0, 0, 0.7)

Glow Effect (Accent):  0 0 20px rgba(255, 107, 157, 0.3)
```

---

## 7. Icons
- **Icon Set:** Lucide React (consistent, clean, MIT licensed)
- **Default Size:** 20px for UI icons, 24px for action buttons
- **Call Icons:** Phone, PhoneOff, Video, VideoOff, Mic, MicOff
- **Never mix icon sets** within the same view

---

## 8. Animation & Motion

### Principles
- All motion should feel **gentle and organic** — not jarring or flashy
- Motion should communicate meaning (not decorate)
- Respect `prefers-reduced-motion` — animations must be skippable

### Timing Tokens
```
instant:   0ms    — no transition (rare, only for critical state)
fast:     150ms   — micro-interactions (hover, press)
normal:   250ms   — standard transitions (show/hide, expand)
slow:     400ms   — page transitions, modals
```

### Easing
```
ease-out:  cubic-bezier(0.0, 0, 0.2, 1)   — elements entering
ease-in:   cubic-bezier(0.4, 0, 1, 1)     — elements leaving
ease:      cubic-bezier(0.4, 0, 0.2, 1)   — general transitions
spring:    cubic-bezier(0.34, 1.56, 0.64, 1) — playful spring
```

### Standard Animations
```
Fade In:         opacity 0 → 1, 250ms ease-out
Slide Up:        translateY(8px) → 0, 250ms ease-out + fade
Scale In:        scale(0.95) → 1, 150ms ease-out + fade
Pulse (presence): scale 1 → 1.08 → 1, 2s loop (for online indicator)
Typing dots:     dot bounce, 1.2s staggered loop
```

---

## 9. Component Design Specifications

### 9.1 — Presence Indicator
```
Online  🟢  8px circle, #4ADE80, soft pulse animation (scale)
Away    🟡  8px circle, #FBBF24, no animation
Offline ⚫  8px circle, #4A4A6A, no animation
```

### 9.2 — Buttons
```
Primary Button:
  Background: gradient (#FF6B9D → #C77DFF)
  Text: white
  Radius: md (12px)
  Padding: 12px 24px
  Hover: brightness 110%, scale 1.02
  Active: scale 0.98

Secondary Button:
  Background: transparent
  Border: 1px solid #2A2A4A
  Text: Text Primary
  Hover: background #1A1A2E

Danger Button:
  Background: #EF4444
  Text: white
  Used for: End call, Disconnect

Icon Button (Call Accept):
  Background: #22C55E circle
  Icon: white
  Size: 56px

Icon Button (Call Reject):
  Background: #EF4444 circle
  Icon: white
  Size: 56px
```

### 9.3 — Chat Bubble
```
Sent (You):
  Background: gradient (#FF6B9D → #C77DFF, 0.8 opacity)
  Text: white
  Border radius: 16px 16px 4px 16px (sharp bottom-right)
  Align: right

Received (Partner):
  Background: #1A1A2E
  Border: 1px solid #2A2A4A
  Text: Text Primary
  Border radius: 16px 16px 16px 4px (sharp bottom-left)
  Align: left

Timestamp: 11px, Text Muted, below bubble
Status Icons (✓ ✓✓ read):
  - Sent: single grey checkmark
  - Delivered: double grey checkmark
  - Read: double pink/accent checkmark
```

### 9.4 — Typing Indicator
```
Three dots bouncing animation
Background: same as Received bubble
Duration: 1.2s loop, staggered 0.15s each dot
Show only when partner is typing
```

### 9.5 — Avatar
```
Shape: Circle
Default: Gradient initials avatar (#FF6B9D → #C77DFF)
Sizes: 
  sm: 32px
  md: 40px  
  lg: 56px
  xl: 80px

Presence ring:
  Online: 2px solid #4ADE80, shadow: 0 0 8px #4ADE80
  Away: 2px solid #FBBF24
  Offline: no ring
```

### 9.6 — Incoming Call Overlay
```
Full-screen overlay (backdrop blur)
Partner avatar (xl) centered
Partner name below avatar
Pulsing ring animation behind avatar (2–3 expanding rings)
Two large buttons: Accept (green) / Reject (red)
Partner status: "Video Call..." / "Voice Call..."
Background: rgba(13, 13, 13, 0.9) + backdrop-filter blur
```

### 9.7 — Mini Video Call (Floating Window)
```
Position: Fixed, bottom-right corner (or draggable)
Size: 240px × 180px (default), expandable
Border radius: lg (16px)
Shadow: Elevation 3
Content: Partner's video stream
Controls overlay (on hover): mute, camera, end
Transition: Slides in from corner when minimized
```

### 9.8 — YouTube Player Container
```
Background: #000000
Border radius: lg (16px) on container
Controls: Shown on hover
Sync status: Small badge (e.g., "🔄 Synced") in corner
Position: Main content area
```

### 9.9 — Toast Notifications
```
Position: Top-right (desktop), top-center (mobile)
Duration: 3 seconds (auto-dismiss)
Types:
  Info:    left border #C77DFF
  Success: left border #4ADE80
  Warning: left border #FBBF24
  Error:   left border #EF4444
Size: max-width 320px
Animation: Slide in from right + fade out
```

---

## 10. Screen Layouts

### 10.1 — Login / Register Screen

```
Dark background with ambient gradient
Centered card (max-width: 400px)
Logo + brand name at top
Form fields with subtle borders
Primary CTA button (gradient)
Link to opposite auth page
Subtle decorative elements (hearts, blurred shapes)
```

### 10.2 — Dashboard Screen

```
Topbar: Logo | "Our Space ❤" | Profile avatar
Main area:
  If coupled:
    Partner card with presence
    "Enter Our Space" CTA button
  If not coupled:
    "Invite your partner" prompt
    Invitation code generator
    Input to enter received code
```

### 10.3 — Room Screen (Desktop)

```
┌──────────────────────────────────────────────────┐
│  ❤ TogetherSpace              👤 [Avatar] Name   │
├─────────────────┬────────────────────────────────┤
│                 │                                │
│  SIDEBAR        │        MAIN CONTENT AREA       │
│                 │                                │
│  ─ OUR SPACE ─  │   [Media / Activity Area]      │
│                 │                                │
│  👤 You  🟢    │                                │
│  👤 Partner 🟢 │                                │
│                 │                                │
│  ── ACTIVITY ── │                                │
│  💬 Chat        │                                │
│  🎬 Media       │                                │
│  🎮 Games       │                                │
│                 │                                │
├─────────────────┴────────────────────────────────┤
│  [Message input field...]         🎙  📹  ❤     │
└──────────────────────────────────────────────────┘
```

### 10.4 — Room Screen (Mobile)

```
┌─────────────────────┐
│  ❤ Our Space   👤  │
├─────────────────────┤
│                     │
│   MAIN CONTENT      │
│   (Media/Activity)  │
│                     │
│                     │
├─────────────────────┤
│   💬 Chat area      │
│                     │
│   Partner: Hey ❤   │
│             You: 😊 │
├─────────────────────┤
│  [Message input...] │
├─────────────────────┤
│  🎙  📹  🎬   ❤   │
└─────────────────────┘
```

### 10.5 — Active Video Call (Combined View)

```
┌──────────────────────────────────────┐
│           ❤ Our Space               │
│                                      │
│          [YouTube Player]            │
│                                      │
│   ┌──────────────┐                  │
│   │  Partner 📹  │  ← Mini call     │
│   │  (floating)  │     overlay      │
│   └──────────────┘                  │
│                                      │
│   💬 Chat (below or sidebar)         │
│                                      │
│   🎙 Mute   📹 Camera   ❌ End     │
└──────────────────────────────────────┘
```

---

## 11. Responsive Breakpoints

```
Mobile:        < 768px    (primary design target)
Tablet:        768px–1024px
Desktop:       > 1024px
Large Desktop: > 1440px
```

### Layout Behavior
| Screen Size | Sidebar | Chat | Media |
|---|---|---|---|
| Mobile | Hidden (bottom tabs) | Full screen modal | Full screen |
| Tablet | Collapsible | Side panel | Main area |
| Desktop | Fixed sidebar | Side panel | Main area |

---

## 12. Accessibility Requirements

- All interactive elements must have visible focus states
- Color alone must never be the only indicator of state (pair with icon/text)
- All images must have alt text
- Minimum contrast ratio: 4.5:1 for body text, 3:1 for large text
- Keyboard navigation must work for all core flows
- Screen reader labels on all icon-only buttons (`aria-label`)

---

## 13. Loading States

### Skeleton Screens (preferred over spinners)
- Chat message list: skeleton bubbles
- Partner avatar: skeleton circle
- Media area: skeleton rectangle

### Spinners
- Use only for action-triggered loading (button press, call connecting)
- Brand color spinner (gradient stroke)

### Empty States
Each empty state needs:
- An icon or illustration
- A friendly message
- A call to action where appropriate

Examples:
```
No messages yet:
  Icon: 💬 (chat bubble)
  Text: "Say hello to [Partner] ❤"

Partner offline:
  Icon: 🌙
  Text: "[Partner] is offline. They'll see your message when they're back."

No media loaded:
  Icon: 🎬
  Text: "Paste a YouTube link to watch together"
```

---

## 14. Illustration & Imagery Style

- Illustrations should be **minimal and warm** — not complex or corporate
- Use gradient fills that match the brand palette (pink → purple)
- Avoid stock photography of couples (feels generic)
- Custom simple line-art or flat illustrations preferred
- Hearts, stars, and soft geometric shapes are on-brand

---

## 15. Dark Mode

TogetherSpace is **dark mode by default** and only dark mode in MVP.

Light mode can be considered as a post-MVP enhancement.

The dark palette is chosen intentionally:
- Creates intimacy and warmth
- Makes the accent pink/purple colors pop
- Reduces eye strain for late-night use (when couples often talk)

---

*Design System — TogetherSpace MVP — September 2026*
