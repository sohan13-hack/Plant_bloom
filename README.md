# 🌱 Planet Bloom

**Explore, simulate, shop, and care for plants — playful Gen Z energy meets retro 90s desktop charm.**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-plant--bloom.sohanjana2013.workers.dev-C6FF3D?style=for-the-badge&logo=cloudflareworkers&logoColor=0a1913)](https://plant-bloom.sohanjana2013.workers.dev)
[![React 19](https://img.shields.io/badge/React-19-112d21?style=for-the-badge&logo=react)](https://react.dev)
[![Three.js](https://img.shields.io/badge/Three.js-3D%20Simulator-245741?style=for-the-badge&logo=three.js)](https://threejs.org)
[![Firebase](https://img.shields.io/badge/Firebase-Auth%20%26%20Firestore-ff7fa8?style=for-the-badge&logo=firebase&logoColor=0a1913)](https://firebase.google.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-c8b6ff?style=for-the-badge&labelColor=0a1913)](#license)

> **Live Website:** [https://plant-bloom.sohanjana2013.workers.dev](https://plant-bloom.sohanjana2013.workers.dev)  
> **Founder:** Sohan Jana  
> **Nursery Address:** QQQP+78F Raghurampur, West Bengal, India

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [System Architecture](#system-architecture)
- [Data Flow & Cloud Sync](#data-flow--cloud-sync)
- [Firestore Data Model & Security](#firestore-data-model--security)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Local Development Setup](#local-development-setup)
- [Security Rules Linting & Testing](#security-rules-linting--testing)
- [Deployment (Cloudflare Workers)](#deployment-cloudflare-workers)
- [Credits & Location](#credits--location)
- [License](#license)

---

## Overview

**Planet Bloom** is a responsive single-page botanical storefront and plant-care playground built with **React 19**, **Vite**, **TypeScript**, **Tailwind CSS v4**, **Three.js**, **GSAP**, and **Firebase (Auth + Cloud Firestore)**. Rooted in West Bengal's home-orchard culture and modern indoor plant design, it lets visitors:

1. Practice real plant care inside an interactive **3D Plant Care Simulator** (with a graceful 2D SVG fallback).
2. Browse and filter **37 plants and orchard trees** priced in **INR** — including **Supari**, **Assam Supari**, **Coconut Tree**, **Govardhan Coconut**, **Tropical Coconut**, **Mango Tree**, **Lemon Tree**, **Guava Tree**, and **Sweet Lime (Mosambi)**.
3. Track watering schedules, diagnose common leaf problems, place orders with seed-to-bloom tracking, and sync everything across devices with Google Sign-In.

---

## Features

- **Interactive 3D Plant Care Simulator (Hero)**: Powered by Three.js with orbit-style controls and a 2D SVG fallback. Choose between Supari, Coconut, Mango, Lemon, and Monstera, then water, raise sunlight, spray organic insecticide, fertilise, mist, introduce test pests, or reset the plant state.
- **Day & Night Theme**: Smooth dark/light mode (`@custom-variant dark`) where illustrated flowers gently close and fireflies drift across the screen at night.
- **9 Full-Screen Animated Slides**: GSAP-powered parallax showcase for *Trending Plants*, *Orchard & Palms*, *Rare & Exotic*, *Indoor Jungle*, *Air Purifiers*, *Medicinal Herbs*, *Succulents*, *Flowering Plants*, and *Seasonal Offers* with swipe, arrows, and autoplay/pause controls.
- **Magical Search Bar**: Animated glowing vine border, pollen accents, voice search support, typo-tolerant fuzzy matching, filters (price, sunlight, watering, pet safety, room type), and a confetti-burst **"Surprise Me"** seed button.
- **37-Plant Shop (INR)**: 3D-tilt product cards, stock & discount badges, blooming wishlist hearts, detail modal with image zoom, pot-style customization, related plants, reviews, and delivery pincode check.
- **Cart Drawer, Checkout & Order Tracking**: Fly-to-pot animation, quantity controls, coupons (`FIRSTLEAF`, `BLOOM15`, `JUNGLE200`), saved-for-later items, Google Sign-In / guest checkout, and a 5-stage visual seed-to-bloom order tracker.
- **Plant Care Hub & Lifestyle Quiz**: Care guides (water, sunlight, soil, fertiliser, temperature), **My Garden** tracker, watering reminders, and an interactive plant-matching quiz.
- **Plant Doctor Diagnostic Lab**: Built-in botanical guidance database with quick symptom chips (*yellow leaves*, *brown tips*, *pests*, *drooping*, *root rot*), photo upload preview, causes, step-by-step remedies, prevention tips, and an animated mascot. (Clearly labeled as general guidance.)
- **Community Feedback, Query Tickets, FAQ & Chat Helper**: Star ratings, wilted-to-blooming emoji reactions, confetti-leaf thank-you burst, query tickets with auto-generated ticket numbers, accordion FAQ, and a floating helper widget.
- **Clean Retro 90s × Gen Z Bottom Taskbar**: Quick-access **Products**, **Sale**, **Wishlist**, **Cart**, and **About** buttons with live count badges, plus a **START** menu containing all secondary sections, draggable desktop windows (*Wishlist*, *Orders*, *Stickers*, and hidden *Dewdrop Catcher* mini-game), Day/Night toggle, and live IST clock.
- **Founder & Nursery Story (`#about`)**: Dedicated About section featuring founder **Sohan Jana**, **QQQP+78F Raghurampur, West Bengal**, and direct access to the live website.

---

## System Architecture

```text
┌──────────────────────────────────────────────────────────────────────┐
│                         Browser / Client SPA                         │
│     React 19 · Vite · Tailwind CSS v4 · Three.js · GSAP              │
└────────────────────────────────┬─────────────────────────────────────┘
                                 │
          ┌──────────────────────┼──────────────────────┐
          ▼                      ▼                      ▼
┌──────────────────┐   ┌──────────────────┐   ┌───────────────────────┐
│  UI & Feature    │   │ Interactive 3D & │   │  State, Persistence   │
│  Sections        │   │ Motion Layer     │   │  & Error Boundary     │
│                  │   │                  │   │                       │
│ • 3D Simulator   │   │ • Three.js Scene │   │ • FirebaseProvider    │
│   Hero           │   │   (Water, Sun,   │   │   (Auth Readiness)    │
│ • 9 Parallax     │   │   Insecticide)   │   │ • cloudSync Helpers   │
│   Slides         │   │ • 2D SVG Fallback│   │   (Bounded & Clamped) │
│ • Shop & Search  │   │ • GSAP Timelines │   │ • localStorage Cache  │
│ • Cart & Orders  │   │ • Day/Night Mode │   │ • React ErrorBoundary │
│ • Care Hub/Quiz  │   └──────────────────┘   └───────────┬───────────┘
│ • Plant Doctor   │                                      │
│ • About / Footer │                                      │
│ • Retro Taskbar  │                                      │
└──────────────────┘                                      ▼
                                     ┌────────────────────────────────┐
                                     │       Firebase Backend         │
                                     │     (region: asia-southeast1)  │
                                     │                                │
                                     │ • Firebase Auth (Google Popup) │
                                     │ • Cloud Firestore (Named DB)   │
                                     │ • Hardened Security Rules      │
                                     └────────────────────────────────┘
```

### Architectural Highlights

- **Zero-Friction Guest Mode**: Browsing, filtering, simulation, mini-game high scores, cart, wishlist, and garden tracking all work immediately offline or signed out using safe `localStorage` helpers (`src/utils/storage.ts`).
- **One-Time Cloud Migration**: Signing in with Google (`signInWithPopup`) checks `/users/{uid}`. If the account is brand new, existing guest items (bounded per batch) migrate automatically to Firestore; returning accounts hydrate state from Firestore.
- **Fault Tolerance**: WebGL unavailability automatically falls back to a bespoke 2D SVG plant simulator; image load errors fall back to inline botanical SVG illustrations; runtime/cloud failures are caught by a top-level `ErrorBoundary` and structured `handleFirestoreError()` logger.
- **Accessibility & Motion**: Respects `prefers-reduced-motion`, provides keyboard-accessible menus/modals/escape handlers, visible focus rings, single-line taskbar controls, and WCAG-friendly contrast in both Day and Night modes.

---

## Data Flow & Cloud Sync

```text
User Action (e.g. Add to Cart / Water Plant / Place Order)
        │
        ├─► Update React State (instant optimistic UI feedback)
        │
        ├─► Persist to localStorage (guest & offline cache)
        │
        └─► If signed in with verified Google account:
                └─► cloudSync.* sanitizes & clamps payload
                        └─► Firestore write/batch (serverTimestamp)
                                ├─► Validated by firestore.rules
                                └─► On error: handleFirestoreError()
```

- **Public Reads**: `/feedback` uses a bounded query (`where('rating', '>=', 1)`, `where('rating', '<=', 5)`, `limit(25)`) so all visitors see recent community notes with zero PII exposed.
- **Atomic Orders**: Checkout executes a `writeBatch` writing the parent order document, immutable line items under `/items/{itemId}`, and deleting cleared cart items in one operation.
- **Quota Efficiency**: Uses one-time bounded `getDocs` queries (`limit(50)`) rather than unbounded listeners, never writes inside `onSnapshot` or on high-frequency events (keystrokes, drags, game ticks), and stores growing lists in subcollections.

---

## Firestore Data Model & Security

Planet Bloom uses a **named Firestore database** provisioned in `asia-southeast1` and strictly follows the intermediate schema in `firebase-blueprint.json` paired with `firestore.rules`.

| Collection Path | Access | Purpose |
| :--- | :--- | :--- |
| `/users/{userId}/private/profile` | Owner only | Isolated PII (`uid`, `displayName`, `email`, `city`, optional `https://` `photoUrl`) |
| `/users/{userId}/addresses/{addressId}` | Owner only | Saved delivery addresses with default checkout toggle |
| `/users/{userId}/notifications/{notifId}` | Owner only | Account, order, and care notification feed |
| `/users/{userId}/cartItems/{itemId}` | Owner only | Shopping cart line items (`quantity` 1–50, `unitPrice` INR) |
| `/users/{userId}/savedItems/{itemId}` | Owner only | Saved-for-later items |
| `/users/{userId}/wishlist/{plantId}` | Owner only | Wishlisted plant IDs |
| `/users/{userId}/garden/{gardenId}` | Owner only | My Garden tracked plants & watering dates |
| `/users/{userId}/reminders/{reminderId}` | Owner only | Care reminders (Water, Mist, Fertilise, Rotate) with next-cycle reschedule |
| `/users/{userId}/orders/{orderId}` | Owner read/create · Admin update | Orders with shipping PII; stage updates locked to verified admins |
| `/users/{userId}/orders/{orderId}/items/{itemId}` | Owner/Admin read · Owner create | Immutable line items guarded by `existsAfter` / `getAfter` |
| `/users/{userId}/returns/{returnId}` | Owner create/read · Admin moderate | Return & refund requests (`Requested` → `Approved` / `Refunded` / `Rejected`) |
| `/users/{userId}/tickets/{ticketId}` | Owner/Admin read · Admin update status | Support query tickets containing contact PII |
| `/catalogOverrides/{plantId}` | Public read · Admin write | Live stock, price, and active visibility overrides |
| `/plants/{plantId}/reviews/{reviewId}` | Public read · Verified author create/edit · Owner/Admin delete | Persisted community product reviews |
| `/admins/{adminUid}` | Client read-only | Optional console-managed admin UID markers |
| `/feedback/{feedbackId}` | Public read · Verified author write · Owner/Admin delete | Non-PII community feedback notes |

### Key Security Rule Guarantees

- **Default Deny Catch-All**: Every unspecified path (including `/test/connection`) denies read and write access.
- **Verified Identity**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
- **PII Isolation**: Emails, phone numbers, and shipping addresses are never stored in shared or public collections.
- **Strict Validation Blueprints**: Every write verifies `hasAll` + `hasOnly`, ID regex (`^[a-zA-Z0-9_\-]+$`), string length limits, enums, numeric bounds, and `request.time` server timestamps.
- **Admin-Only Order Lifecycle**: Orders start at `stage == 0`; only verified admins can advance stages monotonically up to `stage == 4` (*Bloomed!*).
- **Anti-Update-Gap**: Update rules wrap validation helpers and lock immutable fields (`uid`, `userId`, `orderCode`, `createdAt`) while allowlisting changed keys via `affectedKeys().hasOnly(...)`.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **UI Framework** | React 19, TypeScript |
| **Build Tool** | Vite 8 + esbuild (`server.js`) |
| **Styling** | Tailwind CSS v4 (`@tailwindcss/vite`), custom Day/Night CSS variables |
| **3D Graphics** | Three.js (with 2D SVG fallback) |
| **Animation** | GSAP (parallax slides & reveals) + CSS keyframes |
| **Icons** | Lucide React |
| **Fonts** | Bricolage Grotesque, DM Sans, Silkscreen (Google Fonts) |
| **Server API** | Express (`server.ts`) — pricing quotes (HMAC), pincode zones, order verify, Razorpay test hooks, error logs |
| **Backend & Auth** | Firebase Authentication (Google + Email/Password) & Cloud Firestore (`asia-southeast1`) |
| **Rules Linting** | ESLint + `@firebase/eslint-plugin-security-rules` |
| **Hosting** | Cloudflare Workers (`workers.dev`) / Node.js host (`npm start`) |

---

## Project Structure

```text
planet-bloom/
├── index.html                  # HTML entry point, SEO, OpenGraph & JSON-LD metadata
├── firebase-applet-config.json # Firebase client config (named Firestore databaseId)
├── firebase-blueprint.json     # Schema IR for Firestore entities & collection paths
├── firestore.rules             # Production Firestore security rules
├── firestore.rules.test.ts     # "Dirty Dozen" security test specification
├── security_spec.md            # Data invariants & threat model documentation
├── eslint.config.mjs           # ESLint flat config for security rules auditing
├── src/
│   ├── main.tsx                # Root mount wrapped in ErrorBoundary & FirebaseProvider
│   ├── App.tsx                 # Main layout, state orchestration, cart/wishlist/garden sync
│   ├── firebase.ts             # Firebase init, startup testConnection & error handler
│   ├── types.ts                # Shared TypeScript interfaces & enums
│   ├── index.css               # Tailwind v4 tokens, Day/Night themes & animations
│   ├── data/
│   │   ├── plants.ts           # 37 plants, 9 slides, pots & coupon definitions
│   │   └── plantDoctorDb.ts    # Diagnostic entries, quiz questions, FAQs & chat replies
│   ├── utils/
│   │   ├── cloudSync.ts        # Sanitized Firestore CRUD & guest migration helpers
│   │   ├── storage.ts          # Safe localStorage wrappers & INR formatting
│   │   └── search.ts           # Typo-tolerant fuzzy search helpers
│   └── components/
│       ├── PlantSimulatorHero.tsx # Interactive 3D Three.js simulator (+ 2D fallback)
│       ├── ParallaxSlides.tsx     # 9 GSAP-animated category slides
│       ├── MagicalSearchBar.tsx   # Expanding search with filters & Surprise Me
│       ├── ShopSection.tsx        # 3D-tilt catalog grid & category tabs
│       ├── ProductModal.tsx       # Detail view, zoom, pot picker & pincode check
│       ├── CartDrawer.tsx         # Pot drawer, coupons, Google login & order tracker
│       ├── CareHub.tsx            # Care guides, reminders, My Garden & quiz
│       ├── PlantDoctor.tsx        # Symptom checker & friendly mascot
│       ├── AboutSection.tsx       # Founder Sohan Jana, address & live site link
│       ├── FeedbackSection.tsx    # Star/emoji feedback, tickets & FAQ accordion
│       ├── RetroTaskbar.tsx       # Bottom dock (Products, Sale, Wishlist, Cart, About)
│       ├── DraggableWindow.tsx    # Wishlist, Orders, Stickers & Dewdrop mini-game
│       ├── BotanicalArt.tsx       # Custom inline botanical SVGs & media fallback
│       ├── EffectsLayer.tsx       # Sprout loader, leaves/fireflies, cursor trail, confetti
│       ├── ChatHelper.tsx         # Floating nursery FAQ helper
│       ├── FirebaseProvider.tsx   # Auth readiness & Google Sign-In context
│       └── ErrorBoundary.tsx      # React error boundary fallback screen
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Local Development Setup

### 1. Prerequisites

- **Node.js** 18+ (20+ recommended)
- **npm** (or Bun)

### 2. Install & Run

```bash
# Install dependencies
npm install

# Start local development server on port 3000
npm run dev
```

### 3. Type-Check & Build

```bash
# Run TypeScript check
npm run lint

# Build production bundle into dist/
npm run build

# Preview production build locally
npm run preview
```

### 4. Firebase Configuration

1. Update `firebase-applet-config.json` with your Firebase project credentials (keeping `firestoreDatabaseId` set explicitly if using a named database).
2. Enable **Google Sign-In** in Firebase Authentication and add your local/production domains (e.g., `localhost`, `plant-bloom.sohanjana2013.workers.dev`) to **Authorized domains**.
3. If using environment variables, see `.env.example` for template names (never commit private secrets).

---

## Security Rules Linting & Testing

This repository includes an ESLint flat configuration for auditing `firestore.rules`:

```bash
# Lint Firestore security rules
npx eslint firestore.rules
```

Review `security_spec.md` and `firestore.rules.test.ts` for the **Dirty Dozen** adversarial payloads (cross-user reads, shadow field injection, unverified emails, ID poisoning, order stage shortcutting, terminal order tampering, orphaned line items, and client-spoofed timestamps). Always re-lint and review rules before deploying changes broadly.

---

## Deployment & Verification Checklist

Planet Bloom's static storefront is live at **[https://plant-bloom.sohanjana2013.workers.dev](https://plant-bloom.sohanjana2013.workers.dev)**.

### Option A — Full-Stack Node.js Host (Free Tier: Render / Railway / Fly.io)
Serves both the compiled React app (`dist/`) and all Express `/api/*` routes (`server.js`):
1. Build with `npm run build` (generates `dist/` + `server.js`).
2. Start with `npm start` (`node server.js`).
3. Set `QUOTE_SIGNING_SECRET` (random 32+ char string) in environment variables. Optionally set `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` (test sandbox) and `RESEND_API_KEY`.

### Option B — Cloudflare Workers Static Assets (`workers.dev`)
1. Run `npm run build` to generate `dist/` (including `dist/_headers` security headers).
2. Point your `wrangler.toml` / `wrangler.jsonc` `[assets]` directory to `./dist` with SPA fallback routing (`not_found_handling = "single-page-application"`).
3. Deploy via `npx wrangler deploy`.
4. **Important:** Static Workers hosting does **not** run Express (`server.js`). Either port `/api/*` (`server.ts` / `server/catalog.ts`) to a Cloudflare Worker handler, or run `server.js` on a Node host and proxy `/api/*` to it.

### Scripts (Smoke Test & Public Backup)
```bash
# Lint Firestore security rules
npx eslint firestore.rules

# Run live API smoke tests (requires dev server or npm start running on :3000)
node scripts/smoke-test.mjs

# Export public Firestore collections (catalogOverrides, feedback) to backups/
node scripts/export-backup.mjs
```

### Honest Pre-Launch Checklist
- [ ] **Enable Email/Password Auth** in Firebase Console (`serious-proxy-f4flp` → Authentication → Sign-in method → Email/Password → Enable). Only Google Sign-In is enabled by default.
- [ ] **Authorized domains**: Confirm `localhost`, your Node host URL, and `plant-bloom.sohanjana2013.workers.dev` are listed in Firebase Authentication → Settings → Authorized domains.
- [ ] **Firestore `collectionGroup` indexes**: Open the Admin Console (`orders`, `tickets`, `returns`) once signed in as verified admin and click any index-creation link Firestore prompts for.
- [ ] **Set `QUOTE_SIGNING_SECRET`** on your production server so HMAC cart quotes survive restarts.
- [ ] **Live payments & order emails**: Configure Razorpay **test** keys and a free-tier email provider (`RESEND_API_KEY`) when ready; otherwise checkout explicitly runs in **demo-test mode** and sends no real emails.
- [ ] **Live server overrides**: `server/catalog.ts` validates cart pricing against static base `PLANTS` prices/stock rather than live `/catalogOverrides` (Starter-tier projects lack Admin SDK IAM access).
- [ ] **Review `firestore.rules` & run emulator tests**: Run `@firebase/rules-unit-testing` locally against `firestore.rules.test.ts` (17 adversarial cases).
- [ ] **Spot-check responsive viewports**: Test `320px`, `375px`, `414px`, `768px`, and `1440px` in browser DevTools and verify real phone FPS / safe-area insets.
- [ ] **Backups**: Run `node scripts/export-backup.mjs` periodically for public collections, and use Firebase Console export tools when upgrading or needing full private data backups.

---

## Credits & Location

- **Founder & Creator:** Sohan Jana
- **Nursery Address:** QQQP+78F Raghurampur, West Bengal, India
- **Live Website:** [https://plant-bloom.sohanjana2013.workers.dev](https://plant-bloom.sohanjana2013.workers.dev)

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](./LICENSE) file for details.

```text
MIT License

Copyright (c) 2026 Sohan Jana — Planet Bloom

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
