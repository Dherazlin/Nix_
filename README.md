# Joa — "Create your own nook."

Joa is a **social virtual hangout platform** where people create shared online spaces called **Nooks** and spend time together. It is built around the idea of hanging out online — not meetings, not stand-ups, not business calls. Think of a Nook as your own digital room where friends, creators, or communities can gather, talk, and eventually do things together.

> **Joa is not a business meeting app.** There are no agendas, presenters, or corporate meeting hosts. The "Host" in Joa is simply the person who created the Nook — they own it, and they can delete it. Everyone else is a Member.

---

## Table of Contents

1. [What Is a Nook](#what-is-a-nook)
2. [Current Architecture](#current-architecture)
3. [Folder Structure](#folder-structure)
4. [What Is Implemented](#what-is-implemented)
5. [Nook Ownership Rules](#nook-ownership-rules)
6. [Current Limitations](#current-limitations)
7. [Future Roadmap](#future-roadmap)
8. [Local Setup](#local-setup)
9. [Where We Are Now](#where-we-are-now)
10. [What To Work On Next](#what-to-work-on-next)

---

## What Is a Nook

A **Nook** is a persistent shared space in Joa. It has a name, an optional description, a creator (Host), and a list of Members. Anyone who knows the Nook ID can be invited to join it. Once inside a Nook, users can see each other in real time with audio and video via WebRTC.

Nooks are meant to feel permanent and cozy — like a room that is always there, not a call you schedule and end. The Host created it. Members join it. When everyone leaves, the Nook still exists.

---

## Current Architecture

```text
                    JOA USER
                       │
                       ▼
              ┌─────────────────┐
              │ React Frontend  │
              │ Vite + JSX      │
              │ Tailwind CSS    │
              └───────┬─────────┘
                      │
             ┌────────┴────────┐
             │                 │
             ▼                 ▼
        REST API          WebSocket
             │            Signaling
             ▼                 │
      ┌─────────────┐          │
      │  FastAPI    │          │
      │   Backend   │          │
      └──────┬──────┘          │
             │                 │
             ▼                 ▼
      PostgreSQL/Neon      WebRTC Peers
                              │
                    ┌─────────┼─────────┐
                    ▼         ▼         ▼
                   User A    User B    User C
```

### How the Parts Communicate

| Channel             | Purpose                       |
| ------------------- | ----------------------------- |
| REST HTTP (`fetch`) | Authentication and Nook CRUD  |
| Native WebSocket    | Presence and WebRTC signaling |
| WebRTC (P2P)        | Live audio and video          |

The WebSocket is used **only for signaling**. Audio and video are transferred directly between browsers through WebRTC.

### Technology Stack

| Layer              | Technology                |
| ------------------ | ------------------------- |
| Frontend           | React 18 + Vite 5         |
| Frontend language  | JavaScript / JSX          |
| Styling            | Tailwind CSS 3            |
| Routing            | React Router DOM 6        |
| Icons              | Lucide React              |
| Package manager    | pnpm                      |
| Backend            | FastAPI 0.115             |
| Runtime            | Python + Uvicorn          |
| ORM                | SQLAlchemy 2.0 (async)    |
| Database driver    | asyncpg                   |
| Database           | PostgreSQL on Neon        |
| Authentication     | JWT + bcrypt              |
| Realtime           | Native FastAPI WebSockets |
| Audio/Video        | WebRTC                    |
| Environment config | python-dotenv + Vite env  |

---

## Folder Structure

```text
Joa/
├── README.md
├── .gitignore
│
├── backend/
│   ├── .env
│   ├── .env.example
│   ├── requirements.txt
│   ├── test_realtime.py
│   └── app/
│       ├── main.py
│       ├── database.py
│       ├── dependencies.py
│       ├── models/
│       │   ├── __init__.py
│       │   ├── user.py
│       │   ├── nook.py
│       │   └── nook_member.py
│       ├── routes/
│       │   ├── auth.py
│       │   ├── nooks.py
│       │   └── health.py
│       ├── schemas/
│       │   ├── auth.py
│       │   └── nook.py
│       ├── services/
│       │   └── auth_utils.py
│       └── websocket/
│           ├── __init__.py
│           └── nook.py
│
└── frontend/
    ├── .env.example
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    ├── vercel.json
    ├── index.html
    └── src/
        ├── main.jsx
        ├── App.jsx
        ├── index.css
        ├── routes/
        │   └── AppRoutes.jsx
        ├── context/
        │   ├── AuthContext.jsx
        │   └── ThemeContext.jsx
        ├── hooks/
        │   └── useWebRTC.js
        ├── utils/
        │   ├── api.js
        │   └── socket.js
        ├── pages/
        │   ├── Landing.jsx
        │   ├── Login.jsx
        │   ├── Register.jsx
        │   ├── Dashboard.jsx
        │   ├── CreateMeeting.jsx
        │   ├── JoinMeeting.jsx
        │   └── MeetingRoom.jsx
        └── components/
            ├── common/
            ├── dashboard/
            ├── layout/
            └── meeting/
```

> **Note:** Some frontend files still use the legacy word `Meeting` in their names. Renamed to `Nook` in a future cleanup.

---

## What Is Implemented

### Authentication

* Register, login, and current-user endpoints
* JWT authentication
* Password hashing with bcrypt
* Protected and public-only routes
* Auth state managed through `AuthContext`

### Database

* PostgreSQL on Neon
* `users`, `nooks`, and `nook_members` tables
* Unique Nook membership constraint
* Nook ownership stored through `owner_id`
* Cascade deletion for related records
* Database tables created automatically during development

### Realtime

* Native FastAPI WebSockets
* Presence tracking
* Join/leave events
* WebRTC offer/answer/ICE signaling
* Mic/camera state broadcasting
* Automatic WebSocket reconnection
* Multi-user WebRTC foundation

 Chat, file sharing, whiteboard, and screen sharing are **not fully connected/implemented yet**.

### Verification

`backend/test_realtime.py` verifies WebSocket presence and WebRTC signaling between multiple simulated users. It is a development verification script, not a full automated test suite.

---

## Nook Ownership Rules

| Rule                             | Implementation                     |
| -------------------------------- | ---------------------------------- |
| Creator is permanent Host        | `Nook.owner_id`                    |
| Host comes from database         | `current_user.id == nook.owner_id` |
| Join order cannot create Host    | No promotion logic                 |
| No automatic Host transfer       | Host remains owner                 |
| Host cannot leave                | Host must delete Nook              |
| Only Host can delete             | Owner check on delete              |
| Members can leave                | Membership row is removed          |
| Duplicate membership blocked     | Unique `(nook_id, user_id)`        |
| Owner cannot join their own Nook | Join endpoint returns `400`        |

---

## Current Limitations

* **WebRTC uses STUN only.** A TURN server is not configured yet, so some real-world networks may fail to establish peer connections.
* **Nook access is open by ID.** There is no invite-only/private Nook system yet.
* **Chat is UI-only.**
* **File sharing is UI-only.**
* **Whiteboard is local-only.**
* **Screen sharing is present in the UI but not fully implemented/tested.**
* **WebSocket connection state is stored in memory**, so multiple backend workers/instances are not currently supported.
* No persistent activity log.
* Some frontend routes/files still use the legacy `Meeting` naming.
* No email verification.
* No password reset.
* No user profile management.

---

## Future Roadmap

### Phase 1 — Stabilise WebRTC

* [ ] Add TURN server
* [ ] Test 3+ users across real networks
* [ ] Test peer reconnection
* [ ] Test mobile browsers

### Phase 2 — Realtime Chat

* [ ] Add messages table
* [ ] Add `chat-message` WebSocket event
* [ ] Connect `ChatPanel.jsx`

### Phase 3 — Screen Sharing

* [ ] Implement `getDisplayMedia()`
* [ ] Add screen tracks to peer connections
* [ ] Update video grid
* [ ] Complete screen-share flow

### Phase 4 — File Sharing

* [ ] Add file storage
* [ ] Add Nook file API
* [ ] Connect `FilePanel.jsx`
* [ ] Restrict files to Nook members

### Phase 5 — Collaborative Whiteboard

* [ ] Broadcast drawing events through WebSocket
* [ ] Sync whiteboard for new users
* [ ] Add undo/clear

### Phase 6 — Watch Together / Shared Music

* [ ] Explore YouTube/Spotify integrations
* [ ] Synchronize playback through WebSocket

### Phase 7 — Games

* [ ] Choose supported games
* [ ] Synchronize game state through WebSocket

### Phase 8 — Invitations & Customization

* [ ] Private Nooks
* [ ] Invite links
* [ ] Notifications
* [ ] Nook avatars/themes
* [ ] User profiles

### Phase 9 — Production

* [ ] Redis/pub-sub for multiple backend instances
* [ ] Rate limiting
* [ ] HTTPS/WSS
* [ ] Structured logging
* [ ] Alembic migrations
* [ ] CI/CD
* [ ] Email verification
* [ ] Password reset

---

## Local Setup

Run the frontend and backend in **two separate terminals**.

### Prerequisites

* Python 3.11+
* Node.js 18+
* pnpm
* Neon PostgreSQL database
* Git

### Backend

```bash
cd backend

python -m venv .venv

# Windows
.venv\Scripts\activate

# macOS/Linux
source .venv/bin/activate

pip install -r requirements.txt

# Copy .env.example to .env
```

Start the server:

```bash
python -m uvicorn app.main:app --reload
```

Backend: `http://localhost:8000`
API Docs: `http://localhost:8000/docs`

### Frontend

```bash
cd frontend

pnpm install

# Copy .env.example to .env

pnpm dev
```
Frontend: `http://localhost:5173`

---

## Environment Variables

Located at `backend/.env`.

Check .env.example


### Ownership

`Nook.owner_id` is the only source of truth for Host status.

Do not determine Host based on:

* Join order
* Online status
* Connection ID
* In-memory state

### SQLAlchemy

* Use `AsyncSession`.
* Use async SQLAlchemy queries.
* Avoid lazy-loaded relationships in async contexts.
* Use `selectinload()` or explicit queries when relationships are required.
* Do not keep a database session open for the lifetime of a WebSocket connection.

---

## Where We Are Now

Joa has a **working full-stack foundation**:

* Users can register and log in.
* Users can create, join, leave, and delete Nooks.
* Host/Member ownership is database-based.
* Nooks persist in PostgreSQL.
* WebSocket presence and signaling are implemented.
* WebRTC audio/video foundation is implemented.
* The Nook room UI and participant system are in place.

The main remaining realtime task is **stabilising and verifying WebRTC across real networks**, followed by TURN support and the planned social features.

---

## What To Work On Next

1. **Verify multi-user WebRTC** with two or more real devices.
2. **Add TURN support** for reliable internet connections.
3. **Rename legacy Meeting files/routes** to Nook naming.
4. **Implement realtime chat.**
5. **Remove or implement stale file-sharing API stubs.**

---

*Last updated: September 2026*
