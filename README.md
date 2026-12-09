# Trip Splitter — Collaborative Trip Expense Management

A mobile-first, real-time web app for splitting trip expenses with friends. Create a trip room, invite friends with a shareable link, log group and personal expenses, and settle up with the fewest payments possible.

**Live demo:** deploy `dist/` to Netlify (config included) · **Stack:** React 18, TypeScript, Tailwind CSS, Firebase (Auth + Firestore), Recharts, ExcelJS, jsPDF.

---

## Features

### Authentication
- Email/password sign-up and login with friendly error messages
- Google sign-in (official multicolor button)
- Persistent sessions, protected routes, logout from the header
- Invitation links survive login: opening `/join/:code` signed-out saves the invite and resumes the join right after auth

### Trip rooms
- Create rooms with name, destination, dates, currency (INR, USD, EUR, GBP, AED, SGD), description, and cover image (URL with live validation + preset gallery, or auto gradient fallback)
- Each room gets a unique ID and an unguessable 8-character invitation code; shareable link is `…/join/:code`
- Room statuses: active / completed / archived
- Admin can edit settings, regenerate the invite code (old links stop working), archive/reactivate, and remove members
- Members can leave (with last-admin safeguard); admins can promote members to admin

### Expenses (paise-accurate — all money stored as integer paise)
- **Equal group split** — e.g. ₹2,000 dinner ÷ 4 = ₹500 each, remainder paise distributed exactly
- **Custom amount split** — per-member ₹ inputs validated to sum exactly to the total
- **Custom percentage split** — validated to 100%, converted to paise with exact-sum rounding
- **Personal expenses** — private to the owner: visible only in their own lists, dashboard, and analytics; everyone else only ever sees aggregates
- **Custom "Other" categories** — typing a name under Other saves it as a real category (charts, filters, exports)
- Expenses page defaults to **Group**, with a Group | Personal segmented tab; search, category (incl. custom ones), member, date-aware sorting (newest/oldest/highest/lowest)
- Owners and admins can edit; deletion is soft (`isDeleted`) so balances stay auditable
- Full activity log (room created, joins, leaves, expense add/update/delete, settlements)

### Balances & settlements
- Per-member: paid, share owed, personal spending, net balance
- Greedy debt-simplification suggests the **minimum transactions** to clear the room
- One-tap "Record" on any suggestion; duplicate-submission guard (same payer/receiver/amount within 60s)
- Settlement history with admin delete

### Analytics & reports
- Category pie, per-member bars, daily trend line, top expenses, group-vs-personal tiles
- **Excel export (ExcelJS):** styled workbook with Summary (totals, balances, who-owes-whom), Group Expenses, Personal Expenses, Members, and Settlements sheets — colored headers, grid borders, number formats, filters, frozen panes
- **PDF export (jsPDF + autotable):** title band, summary, color-coded balances, who-owes-whom, expense and settlement tables, page numbers

### Experience
- Mobile-first with bottom tab navigation inside rooms; light theme only
- Manrope typeface, glassmorphism surfaces, skeleton loaders, empty/error states, toasts, confirmation dialogs
- Real-time Firestore listeners on rooms, members, expenses, settlements, and activity (with clean unsubscribe)

---

## Project structure

```
├── public/
│   ├── favicon.svg          # custom app mark
│   └── _redirects           # Netlify SPA fallback (fixes refresh-404 + invite links)
├── src/
│   ├── firebase/config.ts   # single Firebase app/auth/firestore instance
│   ├── types/               # Room, Member, Expense, Settlement, Activity models
│   ├── utils/
│   │   ├── finance.ts       # paise math, equal/% splits, balances, settlement suggestions, privacy filter
│   │   ├── format.ts        # currency/date/avatar formatting
│   │   ├── categories.ts    # category icons + styles
│   │   ├── cover.ts         # cover-URL normalizer (Drive/Dropbox fixes) + presets
│   │   └── export.ts        # ExcelJS workbook + styled PDF builders
│   ├── contexts/            # AuthContext (profile bootstrap), ThemeContext (light-only)
│   ├── hooks/useFirestore.ts# realtime hooks: rooms, room, members, expenses, settlements, activity
│   ├── services/tripService.ts # room CRUD, join/leave, expenses, settlements (batched writes)
│   ├── components/          # Layout, ui primitives, ExpenseForm, SettlementForm,
│   │                        # InviteModal, ProfileModal, CoverImage, AuthLayout, GoogleIcon
│   └── pages/               # Landing, Login, Signup, JoinTrip, MyTrips, CreateTrip,
│                            # RoomDashboard, ExpensesPage, MembersPage, BalancesPage, AnalyticsPage
├── firestore.rules          # member/admin gates, self-join/leave, owner-private reads model
├── netlify.toml             # Netlify build + SPA redirect + asset caching
└── firebase.json            # Firestore rules path + Hosting rewrites
```

### Firestore model
- `users/{uid}` → `{ uid, displayName, email, photoURL, createdAt }`
- `rooms/{roomId}` → `{ name, destination, startDate, endDate, description, currency, coverImage, inviteCode, createdBy, status, memberIds[], createdAt, updatedAt }`
- `rooms/{roomId}/members/{uid}` → `{ uid, displayName, email, photoURL, role, joinedAt }`
- `rooms/{roomId}/expenses/{id}` → `{ roomId, title, category, amountPaise, expenseType, splitType, paidBy, paidByName, participants[{uid, displayName, sharePaise, sharePercent?}], createdBy, createdByName, expenseDate(Str), notes, isDeleted, createdAt, updatedAt }`
- `rooms/{roomId}/settlements/{id}` → `{ roomId, payerId, payerName, receiverId, receiverName, amountPaise, paymentDate(Str), notes, createdBy, createdAt }`
- `rooms/{roomId}/activity/{id}` → `{ roomId, type, message, actorId, actorName, createdAt }`

---

## Getting started

### Prerequisites
- Node.js 18+ and a Firebase project (this repo is wired to `trip-splitter-1f6c5`, override via `.env`)

### 1. Firebase console setup
1. **Authentication → Sign-in method:** enable **Email/Password** and **Google**; add `localhost` and your deploy domain under authorized domains.
2. **Firestore Database → Create database** (production mode), then publish the rules:
   ```bash
   npm i -g firebase-tools
   firebase login
   firebase use trip-splitter-1f6c5
   firebase deploy --only firestore:rules
   ```
   The rules enforce: signed-in reads, member-only room data, admin-only settings, self-join/leave without privilege escalation, validated expense/settlement writes, and append-only activity. Client role checks are UI convenience only — never the security boundary.

### 2. Run locally
```bash
cp .env.example .env   # fill in your Firebase keys (or keep the prefilled project)
npm install
npm run dev            # → http://localhost:5173
```

### 3. Build & deploy (Netlify)
```bash
npm run build          # → dist/
```
- **Repo-connected deploys:** `netlify.toml` already sets the build command, publish dir, and the `/* → /index.html (200)` SPA redirect — just push.
- **Manual deploys:** drag the `dist/` folder into Netlify Deploys (`public/_redirects` is copied into `dist` automatically and covers the same redirect).
- Without the SPA redirect, refreshing any page or opening an invite link (`/join/:code`) returns Netlify's 404.

### Environment variables (`VITE_` prefix required)
| Key | Purpose |
|---|---|
| `VITE_FIREBASE_API_KEY` | Firebase API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Auth domain |
| `VITE_FIREBASE_PROJECT_ID` | Project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | Storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Sender ID |
| `VITE_FIREBASE_APP_ID` | App ID |
| `VITE_FIREBASE_MEASUREMENT_ID` | Analytics ID (optional) |

See `.env.example` for the template. Never commit `.env` (already gitignored).

---

## Scripts
| Command | Description |
|---|---|
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type-check (`tsc`) + production build to `dist/` |
| `npm run preview` | Preview the production build locally |

## Notes & trade-offs
- Invite codes are capability secrets (unguessable random strings) readable via list queries; for stronger secrecy move join-by-code to a Cloud Function + App Check.
- Personal-expense privacy is enforced across all app screens; per the product decision, per-member personal *totals* remain visible on the Members page while private *entries* stay hidden.
- ExcelJS adds ~650 KB to the bundle (lazy-loading the export path is the natural next optimization if load time matters).
