# Joa — "Create your own nook."

Joa is a **social virtual hangout platform** where people create shared online spaces called **Nooks** and spend time together.

It is built around the idea of hanging out online — not meetings, not stand-ups, and not business calls.

Think of a Nook as your own digital room where friends, creators, or communities can gather, talk, and eventually do things together.

> **Joa is not a business meeting app.**
>
> There are no agendas, presenters, or corporate-style meeting hosts. The "Host" in Joa simply means the person who created the Nook. They own the Nook and can delete it. Everyone else is a Member.

---

# Table of Contents

1. [What Is a Nook](#what-is-a-nook)
2. [Current Architecture](#current-architecture)
3. [Folder Structure](#folder-structure)
4. [What Is Implemented](#what-is-implemented)
5. [Nook Ownership Rules](#nook-ownership-rules)
6. [Current Limitations](#current-limitations)
7. [Future Roadmap](#future-roadmap)
8. [Local Setup](#local-setup)
9. [Environment Variables](#environment-variables)
10. [Development Rules](#development-rules)
11. [Where We Are Now](#where-we-are-now)
12. [What To Work On Next](#what-to-work-on-next)

---

# What Is a Nook

A **Nook** is a persistent shared space in Joa.

Each Nook has:

* A name
* An optional description
* A creator/Host
* Members
* A persistent database identity

Anyone who knows the Nook ID can currently join it while authenticated.

Nooks are intended to feel permanent and cozy — like a room that is always there rather than a call that gets scheduled and ended.

The Host creates the Nook.

Members join it.

When everyone leaves, the Nook still exists.

The Nook is only removed when its Host explicitly deletes it.

---

# Current Architecture

```text
+-------------------------------------------------------+
|                    Browser (User)                     |
|                                                       |
|   React 18 + Vite + Tailwind CSS                     |
|                                                       |
|   +----------------+   +----------------------------+ |
|   |    REST API    |   | Native WebSocket           | |
|   |    fetch()     |   | Browser WebSocket API      | |
|   +-------+--------+   +-------------+--------------+ |
+-----------|-------------------------|-----------------+
            | HTTP/HTTPS              | WebSocket
            v                         v
+-------------------------------------------------------+
|              FastAPI Backend (Python)                 |
|                                                       |
|   HTTP Routes              WebSocket Handler          |
|   /api/auth/*              /api/nooks/{id}/ws         |
|   /api/nooks/*             /ws/nooks/{id}             |
|   /api/health                                         |
|                                                       |
|   SQLAlchemy (async) + asyncpg                        |
|            |                                          |
|            v                                          |
|   PostgreSQL on Neon (cloud)                          |
|   Tables: users, nooks, nook_members                  |
+-------------------------------------------------------+
            |
            | WebRTC signaling is handled above
            | through WebSocket
            v
+-------------------------------------------------------+
|       Browser <------ P2P Audio/Video ------> Browser |
+-------------------------------------------------------+
```

## How the Parts Communicate

| Channel             | Purpose                                    |
| ------------------- | ------------------------------------------ |
| REST HTTP (`fetch`) | Authentication and Nook CRUD               |
| Native WebSocket    | Presence, WebRTC signaling, realtime state |
| WebRTC (P2P)        | Live audio and video between users         |

The WebSocket acts as a **signaling and realtime communication channel**.

It does **not** carry the actual audio/video media.

WebSocket messages are used to exchange information such as:

* SDP offers
* SDP answers
* ICE candidates
* User joined/left events
* Media state changes

After signaling is completed, WebRTC handles the actual peer-to-peer media connection.

---

# Technology Stack

| Layer                       | Technology                |
| --------------------------- | ------------------------- |
| Frontend framework          | React 18                  |
| Frontend build tool         | Vite 5                    |
| Frontend language           | JavaScript / JSX          |
| Frontend styling            | Tailwind CSS 3            |
| Frontend routing            | React Router DOM 6        |
| Frontend icons              | Lucide React              |
| Package manager             | pnpm                      |
| Backend framework           | FastAPI 0.115             |
| Backend runtime             | Python + Uvicorn          |
| ORM                         | SQLAlchemy 2.0 (async)    |
| Database driver             | asyncpg 0.29              |
| Database                    | PostgreSQL on Neon        |
| Authentication              | JWT via `python-jose`     |
| Password hashing            | `passlib[bcrypt]`         |
| Realtime transport          | Native FastAPI WebSockets |
| Realtime A/V                | Browser-native WebRTC     |
| Backend environment config  | python-dotenv             |
| Frontend environment config | Vite `import.meta.env`    |

### Important

Joa does **not** use:

* Express
* MongoDB
* Mongoose
* Socket.IO

Those belonged to the previous Korus architecture.

---

# Folder Structure

```text
Joa/

├── README.md
├── .gitignore
│
├── backend/
│   ├── .env                     # Real secrets — never commit
│   ├── .env.example             # Template — commit this
│   ├── requirements.txt         # Python dependencies
│   ├── test_realtime.py         # Realtime verification script
│   │
│   └── app/
│       ├── __init__.py
│       ├── main.py              # FastAPI app, CORS, routers, DB lifespan
│       ├── database.py          # Async SQLAlchemy engine + Neon config
│       ├── dependencies.py      # JWT -> current User dependency
│       │
│       ├── models/
│       │   ├── __init__.py
│       │   ├── user.py          # User ORM model
│       │   ├── nook.py          # Nook ORM model
│       │   └── nook_member.py   # NookMember ORM model
│       │
│       ├── routes/
│       │   ├── auth.py          # Authentication endpoints
│       │   ├── nooks.py         # Nook CRUD + membership
│       │   └── health.py        # Health endpoint
│       │
│       ├── schemas/
│       │   ├── auth.py          # Auth Pydantic schemas
│       │   └── nook.py          # Nook Pydantic schemas
│       │
│       ├── services/
│       │   └── auth_utils.py    # Password + JWT utilities
│       │
│       └── websocket/
│           ├── __init__.py
│           └── nook.py          # WebSocket connection manager + handler
│
└── frontend/
    ├── .env.example
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    ├── vercel.json
    ├── index.html
    │
    └── src/
        ├── main.jsx
        ├── App.jsx
        ├── index.css
        │
        ├── routes/
        │   └── AppRoutes.jsx
        │
        ├── context/
        │   ├── AuthContext.jsx
        │   └── ThemeContext.jsx
        │
        ├── hooks/
        │   └── useWebRTC.js
        │
        ├── utils/
        │   ├── api.js
        │   └── socket.js
        │
        ├── pages/
        │   ├── Landing.jsx
        │   ├── Login.jsx
        │   ├── Register.jsx
        │   ├── Dashboard.jsx
        │   ├── CreateMeeting.jsx
        │   ├── JoinMeeting.jsx
        │   └── MeetingRoom.jsx
        │
        └── components/
            ├── common/
            ├── dashboard/
            ├── layout/
            └── meeting/
                ├── VideoGrid.jsx
                ├── VideoTile.jsx
                ├── MeetingControls.jsx
                ├── MeetingHeader.jsx
                ├── ParticipantPanel.jsx
                ├── ChatPanel.jsx
                ├── FilePanel.jsx
                ├── SidePanel.jsx
                ├── MoreMenu.jsx
                ├── ScreenShareModal.jsx
                ├── Whiteboard.jsx
                └── WhiteboardControls.jsx
```

> **Note on naming:** Several frontend files still use the word `Meeting`, such as `MeetingRoom.jsx`, `CreateMeeting.jsx`, and `MeetingControls.jsx`. These are legacy names from the previous project. The actual Joa domain concept is **Nook**. A future refactor can rename these files and routes to use Nook terminology consistently.

---

# What Is Implemented

## Authentication

### Register

```text
POST /api/auth/register
```

Creates a new user, hashes the password using bcrypt, stores the user in PostgreSQL, and returns a JWT.

### Login

```text
POST /api/auth/login
```

Validates email/password and returns a JWT and user information.

### Current User

```text
GET /api/auth/me
```

Validates the JWT and returns the authenticated user.

### Frontend Authentication

* JWT stored in `localStorage`
* Storage key: `joa_auth_token`
* `AuthContext.jsx` manages authentication state
* Stored tokens are checked through `/api/auth/me`
* `ProtectedRoute` protects authenticated pages
* `PublicOnlyRoute` prevents authenticated users from opening login/register pages

---

# Database

Joa uses asynchronous SQLAlchemy with PostgreSQL hosted on Neon.

## Current Tables

### `users`

Stores registered users.

```text
id
username
email
password_hash
created_at
```

### `nooks`

Stores Nooks.

```text
id
name
description
owner_id
created_at
```

### `nook_members`

Stores Nook membership.

```text
id
nook_id
user_id
joined_at
```

There is a unique constraint on:

```text
(nook_id, user_id)
```

This prevents duplicate membership records.

The database tables are currently created automatically during application startup using SQLAlchemy metadata.

---

# Nook CRUD API

| Method   | Endpoint                | Auth     | Description                               |
| -------- | ----------------------- | -------- | ----------------------------------------- |
| `POST`   | `/api/nooks`            | Required | Create a Nook; caller becomes Host        |
| `GET`    | `/api/nooks`            | Required | List Nooks owned by or joined by the user |
| `GET`    | `/api/nooks/{id}`       | Required | Get Nook details and members              |
| `POST`   | `/api/nooks/{id}/join`  | Required | Join a Nook as Member                     |
| `POST`   | `/api/nooks/{id}/leave` | Required | Leave a Nook as Member                    |
| `DELETE` | `/api/nooks/{id}`       | Required | Delete a Nook; Host only                  |
| `GET`    | `/api/health`           | None     | Backend health check                      |

---

# Nook Ownership Rules

Joa uses **persistent database ownership**.

The creator of a Nook becomes its Host.

Anyone joining afterward becomes a Member.

```text
Alice creates Nook
        │
        ▼
Alice → Host

Bob joins
        │
        ▼
Bob → Member

Charlie joins
        │
        ▼
Charlie → Member
```

## The Source of Truth

Host status comes exclusively from:

```text
Nook.owner_id
```

It must **never** be determined by:

* Join order
* Connection order
* Peer ID
* Who is currently online
* In-memory room state

---

## No Automatic Host Transfer

If the Host disconnects:

```text
Host disconnects
       │
       ▼
Nook remains owned by Host
       │
       ▼
No Member becomes Host
```

The owner remains the owner until the Nook is deleted.

---

## Leaving

Members can leave normally.

The Host cannot leave.

```text
Member → Leave Nook

Host   → Delete Nook
```

Only the Host can delete the Nook.

Deleting a Nook also removes its memberships.

---

# Native WebSocket Realtime Layer

Joa uses the browser's native `WebSocket` API and FastAPI WebSockets.

There is **no Socket.IO dependency**.

## Frontend

```text
frontend/src/utils/socket.js
```

contains the `MeetingSocket` wrapper around the native browser WebSocket API.

It provides an event-based interface used by the realtime/WebRTC code.

The wrapper supports:

* Connection
* Disconnection
* Event listeners
* Event removal
* Sending messages
* Reconnection handling

---

# Backend WebSocket Handler

```text
backend/app/websocket/nook.py
```

The backend maintains an in-memory connection manager organized by Nook.

The WebSocket validates:

1. JWT
2. Nook ID
3. Nook existence
4. Nook membership/ownership

Only users who belong to a Nook can establish its realtime connection.

## WebSocket Routes

The current implementation supports:

```text
ws://localhost:8000/api/nooks/{nook_id}/ws?token=<jwt>
```

and:

```text
ws://localhost:8000/ws/nooks/{nook_id}?token=<jwt>
```

Both are handled by the same Nook WebSocket system.

---

# Realtime Events

The realtime layer handles events such as:

| Message                | Purpose                                    |
| ---------------------- | ------------------------------------------ |
| `join-room`            | User joins the realtime Nook               |
| `room-users`           | Current participant snapshot               |
| `user_joined`          | Notify existing users of a new participant |
| `user_left`            | Notify users when someone disconnects      |
| `webrtc-offer`         | Send WebRTC offer                          |
| `webrtc-answer`        | Send WebRTC answer                         |
| `webrtc-ice-candidate` | Send ICE candidate                         |
| `user-toggle-media`    | Sync microphone/camera state               |
| `leave-room`           | Cleanly leave the realtime connection      |

---

# WebRTC

WebRTC handles peer-to-peer media.

```text
                 WebSocket
               Signaling Layer
                /     |      \
               /      |       \
              ▼       ▼        ▼
           User A   User B   User C
              \       |       /
               \      |      /
                \     |     /
                 WebRTC P2P
                    Media
```

The WebSocket exchanges:

* SDP offers
* SDP answers
* ICE candidates

WebRTC then establishes the actual media connection.

## `useWebRTC.js`

```text
frontend/src/hooks/useWebRTC.js
```

The hook handles:

* Camera access
* Microphone access
* `RTCPeerConnection` creation
* Peer management
* Offer creation
* Answer creation
* ICE candidate handling
* Remote streams
* Microphone state
* Camera state
* Peer cleanup

The current implementation is designed for multiple users using a peer-to-peer mesh.

---

# Realtime Room UI

The main room currently lives in:

```text
frontend/src/pages/MeetingRoom.jsx
```

It contains:

* Video grid
* Participant list
* Mic controls
* Camera controls
* Screen-share UI
* Leave/delete flow
* Chat UI shell
* File UI shell
* Whiteboard UI

The participant list is populated from realtime events rather than relying solely on an old REST snapshot.

---

# Realtime Verification

The backend contains:

```text
backend/test_realtime.py
```

This is a standalone development verification script.

It can be used to verify:

* Multiple WebSocket connections
* Nook presence
* Join events
* Leave events
* WebRTC signaling message routing

It is **not** intended to be a complete automated production test suite.

---

# Current Limitations

## WebRTC Reliability

The current WebRTC implementation relies on STUN and does not yet have a TURN server configured.

Therefore, WebRTC may work correctly on localhost or some networks but fail when users are behind restrictive NAT/firewall configurations.

A TURN server is required for better real-world reliability.

---

## WebSocket Connection Manager

The current `NookConnectionManager` stores active connections in memory.

This works for a single backend process.

It is not suitable for multiple backend instances/workers because each process would have its own connection state.

A future production architecture can use Redis/pub-sub or another shared realtime layer.

---

## Nook Access

Currently, authenticated users who know a Nook ID can attempt to join it.

There is not yet:

* Private Nook mode
* Invite-only mode
* Invite links
* Invitation permissions

These are future features.

---

## Chat

`ChatPanel.jsx` currently exists as a UI shell.

There is no persistent chat backend yet.

---

## File Sharing

`FilePanel.jsx` exists as a UI shell.

The frontend contains some legacy file API helpers, but the backend file-storage system has not been implemented yet.

These should either be implemented properly or removed during cleanup.

---

## Whiteboard

`Whiteboard.jsx` provides a local canvas experience.

Drawing is not yet synchronized between users through WebSockets.

---

## Screen Sharing

Screen-sharing UI exists, but end-to-end production-ready screen sharing has not yet been completed and validated.

---

## Activity History

The Dashboard may contain activity-related UI, but persistent activity history is not currently implemented as a dedicated backend system.

---

## User Profiles

There is currently no complete profile management system for:

* Avatar uploads
* Display-name changes
* Profile pages
* User customization

---

## Email Verification

Registration currently does not require email verification.

---

## Password Reset

A complete password-reset flow has not yet been implemented.

---

## Legacy Naming

Some frontend files and routes still use `Meeting` terminology.

Examples:

```text
CreateMeeting.jsx
JoinMeeting.jsx
MeetingRoom.jsx
MeetingControls.jsx
/meeting/new
/meeting/join
/meeting/:roomId
```

This is technical legacy naming and does not mean Joa is a meeting application.

A future refactor can rename these to Nook terminology.

---

# Future Roadmap

The following features are **future work**.

They should be implemented progressively rather than all at once.

---

# Phase 1 — Stabilise Realtime/WebRTC

**Next major priority.**

* [ ] Test two users on separate machines
* [ ] Test three or more users
* [ ] Verify audio
* [ ] Verify video
* [ ] Verify mic toggle synchronization
* [ ] Verify camera toggle synchronization
* [ ] Verify peer cleanup
* [ ] Verify reconnection
* [ ] Add TURN server
* [ ] Test across different networks
* [ ] Test mobile browsers

---

# Phase 2 — Realtime Chat

* [ ] Add `messages` database table
* [ ] Add Nook-scoped chat messages
* [ ] Add `chat-message` WebSocket event
* [ ] Connect `ChatPanel.jsx`
* [ ] Add message timestamps
* [ ] Add message history
* [ ] Add emoji reactions
* [ ] Add typing indicators

Possible model:

```text
Message
├── id
├── nook_id
├── user_id
├── content
└── created_at
```

---

# Phase 3 — Screen Sharing

* [ ] Implement `getDisplayMedia()`
* [ ] Add display stream handling
* [ ] Integrate screen track with existing WebRTC peers
* [ ] Handle renegotiation if required
* [ ] Update video grid
* [ ] Finish screen-share UI
* [ ] Test screen sharing with multiple participants

---

# Phase 4 — File Sharing

* [ ] Choose storage provider
* [ ] Add file storage backend
* [ ] Add Nook-scoped file permissions
* [ ] Add upload endpoint
* [ ] Add file listing endpoint
* [ ] Add download endpoint
* [ ] Connect `FilePanel.jsx`

Potential storage options:

* Cloudflare R2
* Amazon S3
* Other compatible object storage

---

# Phase 5 — Collaborative Whiteboard

* [ ] Broadcast drawing events through WebSockets
* [ ] Synchronize strokes
* [ ] Sync canvas state for late joiners
* [ ] Clear canvas
* [ ] Undo/redo
* [ ] Improve conflict handling

---

# Phase 6 — Watch Together

A Nook should eventually allow users to watch content together.

Potential architecture:

```text
React Video Player
        │
        ▼
WebSocket
        │
        ▼
Nook Media State
```

Possible features:

* [ ] Shared video player
* [ ] Play/pause synchronization
* [ ] Seek synchronization
* [ ] Playback timestamp
* [ ] Controller permissions
* [ ] Reconnection state recovery

---

# Phase 7 — Shared Music

Potential features:

* [ ] Shared audio player
* [ ] Play/pause synchronization
* [ ] Seek synchronization
* [ ] Shared playback state
* [ ] Music queue
* [ ] Queue persistence
* [ ] Nook music state

PostgreSQL can store persistent queue information while WebSockets synchronize active playback.

---

# Phase 8 — Games

Nooks may eventually support lightweight multiplayer games.

Possible architecture:

```text
React Game
     │
     ▼
WebSocket
     │
     ▼
Nook Game State
```

Possible features:

* [ ] Multiplayer game components
* [ ] Room-based multiplayer
* [ ] Realtime game state
* [ ] Player synchronization
* [ ] Multiple game types

---

# Phase 9 — Nook Experience

Make Nooks feel more like personal shared spaces.

Possible features:

* [ ] Nook customization
* [ ] Nook themes
* [ ] Avatars
* [ ] Cover images
* [ ] Persistent Nook settings
* [ ] Invite links
* [ ] Private Nooks
* [ ] Notifications
* [ ] Better presence indicators
* [ ] Activity history
* [ ] User profiles

---

# Phase 10 — Production Hardening

* [ ] Production frontend deployment
* [ ] Production backend deployment
* [ ] HTTPS
* [ ] Secure WebSockets / WSS
* [ ] TURN server
* [ ] Rate limiting
* [ ] Structured logging
* [ ] Monitoring
* [ ] Error tracking
* [ ] Database migrations with Alembic
* [ ] Redis/pub-sub for multi-instance realtime
* [ ] CI/CD
* [ ] Email verification
* [ ] Password reset

---

# Local Setup

Both the frontend and backend need to run simultaneously.

Use **two separate terminals**.

## Prerequisites

* Python 3.11+
* Node.js 18+
* pnpm
* Git
* Neon PostgreSQL database

---

# 1. Clone the Repository

```bash
git clone <your-repository-url>
cd Joa
```

---

# 2. Backend Setup

Open **Terminal 1**:

```powershell
cd backend
```

Create a virtual environment:

```powershell
python -m venv .venv
```

Activate it on Windows:

```powershell
.venv\Scripts\activate
```

Install dependencies:

```powershell
python -m pip install -r requirements.txt
```

Create your environment file from the example:

```powershell
copy .env.example .env
```

Open `.env` and provide the required values.

---

## Start Backend

From the `backend` directory:

```powershell
python -m uvicorn app.main:app --reload
```

Backend:

```text
http://localhost:8000
```

Swagger API documentation:

```text
http://localhost:8000/docs
```

Health check:

```text
http://localhost:8000/api/health
```

---

# 3. Frontend Setup

Open **Terminal 2**:

```powershell
cd frontend
```

Install dependencies:

```powershell
pnpm install
```

Create the frontend environment file:

```powershell
copy .env.example .env
```

Start Vite:

```powershell
pnpm dev
```

The frontend will normally be available at:

```text
http://localhost:5173
```

Open that address in your browser.

---

# Local Development Summary

| Service  | Command                                   | Default URL                        |
| -------- | ----------------------------------------- | ---------------------------------- |
| Backend  | `python -m uvicorn app.main:app --reload` | `http://localhost:8000`            |
| Frontend | `pnpm dev`                                | `http://localhost:5173`            |
| API Docs | Automatic                                 | `http://localhost:8000/docs`       |
| Health   | Automatic                                 | `http://localhost:8000/api/health` |

---

# Environment Variables

## Backend

File:

```text
backend/.env
```

Never commit this file.

Example:

```env
DATABASE_URL=your_neon_database_url
JWT_SECRET=your_secret
JWT_ALGORITHM=HS256
JWT_EXPIRE_MINUTES=60
```

Additional variables should be documented in:

```text
backend/.env.example
```

The exact `.env.example` file in the repository should be treated as the source of truth for currently required variables.

---

# Frontend

File:

```text
frontend/.env
```

Example:

```env
VITE_API_URL=http://localhost:8000/api
```

The frontend WebSocket URL is derived/configured from the API configuration used by the current frontend implementation.

Use:

```text
frontend/.env.example
```

as the source of truth for the currently supported frontend variables.

---

# Development Rules

These rules are important for keeping Joa consistent.

## 1. Use the Joa Stack

| Concern  | Use               | Do NOT reintroduce                                |
| -------- | ----------------- | ------------------------------------------------- |
| Frontend | React + Vite      | Unplanned framework migration                     |
| Backend  | FastAPI + Python  | Express                                           |
| Database | PostgreSQL + Neon | MongoDB                                           |
| ORM      | SQLAlchemy async  | SQLModel                                          |
| Realtime | Native WebSockets | Socket.IO                                         |
| Media    | WebRTC            | Third-party meeting SDK unless explicitly decided |

---

# 2. Joa Is Not Korus

Joa evolved from an earlier project called **Korus**.

Korus used:

```text
Node.js
Express
MongoDB
Socket.IO
WebRTC
```

Joa intentionally uses a different architecture:

```text
React
   +
FastAPI
   +
PostgreSQL / Neon
   +
SQLAlchemy
   +
Native WebSockets
   +
WebRTC
```

Do not bring the old Korus backend architecture back into Joa.

---

# 3. Ownership Must Stay Database-Based

The only source of truth for Host ownership is:

```text
Nook.owner_id
```

Never determine Host status using:

* First connected user
* First joined user
* Peer ID
* Socket connection order
* In-memory room state

If the Host disconnects, another user must **not** automatically become Host.

---

# 4. Host Cannot Leave

The Host owns the Nook.

Therefore:

```text
Host → Delete Nook
Member → Leave Nook
```

Do not introduce automatic ownership transfer.

---

# 5. WebSockets Are Not Media Transport

Use:

```text
WebSocket → signaling + realtime state
WebRTC    → audio/video/media
```

Do not send actual audio/video through WebSockets.

---

# 6. SQLAlchemy Async

Use asynchronous SQLAlchemy patterns.

Prefer:

```python
await session.execute(...)
```

with SQLAlchemy `select()` queries.

Avoid lazy-loading relationships inside async request/connection flows when they can cause `MissingGreenlet` errors.

Use explicit queries or appropriate eager loading such as `selectinload()` where required.

The WebSocket connection should not keep a database session open for its entire lifetime.

---

# Where We Are Now

Joa has a **full-stack core foundation**.

Currently:

```text
React + Vite + Tailwind
            │
            ▼
        FastAPI
            │
      ┌─────┴─────┐
      ▼           ▼
   REST API    WebSocket
      │           │
      ▼           ▼
 PostgreSQL    Signaling
    / Neon        │
                  ▼
               WebRTC
                  │
                  ▼
             P2P Media
```

The core platform supports:

* User registration
* Login
* JWT authentication
* Persistent PostgreSQL users
* Nook creation
* Nook listing
* Nook details
* Nook membership
* Nook deletion
* Persistent Host ownership
* Host/Member roles
* Host cannot leave
* Native WebSocket connections
* Nook presence events
* WebRTC signaling
* WebRTC audio/video foundation
* Participant video UI

The realtime layer is the current area requiring the most attention.

---

# What To Work On Next

## 1. Stabilise Multi-user WebRTC

First verify:

```text
User A ─┐
        ├── Same Nook
User B ─┤
        │
User C ─┘
```

Verify that:

* Everyone can see the other participants
* Everyone can hear the other participants
* Mic toggles synchronize
* Camera toggles synchronize
* Leaving removes the correct peer
* Rejoining does not create stale connections
* Host ownership does not change

Test with multiple browsers and, ideally, different physical machines/networks.

---

## 2. Add TURN

Once the local WebRTC flow is confirmed, add a TURN server so Joa can work reliably across restrictive networks.

---

## 3. Rename Legacy Meeting Files

Eventually rename:

```text
CreateMeeting.jsx → CreateNook.jsx
JoinMeeting.jsx   → JoinNook.jsx
MeetingRoom.jsx   → NookRoom.jsx
```

and eventually:

```text
/meeting/*
```

to:

```text
/nook/*
```

This is primarily a naming/domain cleanup and should not change the underlying architecture.

---

## 4. Connect Chat

Next major social feature:

```text
ChatPanel.jsx
      │
      ▼
WebSocket
      │
      ▼
messages table
```

Add Nook-scoped realtime messaging without introducing another realtime technology.

---

## 5. Clean Up Stale UI/API Stubs

Review legacy helpers such as file APIs in `api.js`.

Anything that points to an endpoint that does not exist yet should either:

* Be implemented properly, or
* Be removed until the feature is actually built.

This prevents future developers from assuming unfinished features already exist.

---

# Long-Term Vision

Joa should become a place where people can open a Nook and simply **spend time together online**.

The goal is not to recreate a traditional meeting application.

A Nook should feel like a shared digital room:

```text
                 ┌─────────────────────┐
                 │         JOA         │
                 │                     │
                 │      My Nook        │
                 │                     │
                 │   👤   👤   👤      │
                 │                     │
                 │   💬 Chat           │
                 │   🎵 Music          │
                 │   🎮 Games          │
                 │   🎬 Watch          │
                 │   🎨 Create         │
                 │   📹 Video          │
                 │                     │
                 └─────────────────────┘
```

The long-term idea is simple:

> **Create a Nook. Invite your people. Hang out.**

Joa should feel less like a meeting room and more like a **shared digital space that people can actually spend time in.**

---

# Final Project Principle

Everything in Joa should support one central idea:

> **Joa is a place to be together, not a place to hold meetings.**

The Nook is the foundation.

Everything else — chat, voice, video, games, music, watch-together, whiteboard, files, and future activities — should build naturally around that shared space.


