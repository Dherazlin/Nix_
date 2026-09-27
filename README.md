# Joa

### Create your own nook.

Joa is a social virtual hangout platform where people can create shared online spaces called **Nooks** and spend time together.

Instead of being focused on meetings or formal collaboration, Joa is designed around **hanging out online** — creating a space, inviting people, and eventually doing things together such as watching videos, listening to music, playing games, chatting, using voice/video, and collaborating.

---

## ✨ Current Status

Joa is currently in the **core platform + realtime foundation stage**.

### Implemented

* User registration and login
* JWT authentication
* Password hashing with bcrypt
* Persistent PostgreSQL database
* Neon database integration
* User authentication with `/me`
* Nook creation
* Nook listing
* Nook details
* Joining Nooks
* Leaving Nooks
* Nook deletion
* Persistent Nook ownership
* Host/Member roles
* Native FastAPI backend foundation
* React/Vite frontend
* SQLAlchemy database layer
* WebSocket/WebRTC foundation

### 🚧 Planned

* Realtime Nook presence
* Stable multi-user WebRTC
* Text chat
* Screen sharing
* File sharing
* Collaborative whiteboard
* Games
* Watch-together
* Shared music
* Better Nook customization
* Notifications
* Production deployment improvements
* Monitoring and observability

---

# 🏗️ Architecture

Joa follows a separated frontend/backend architecture.

```text
                         ┌─────────────────────┐
                         │       Joa User      │
                         └──────────┬──────────┘
                                    │
                                    ▼
                         ┌─────────────────────┐
                         │   React Frontend   │
                         │      Vite + JS      │
                         │     Tailwind CSS    │
                         └──────────┬──────────┘
                                    │
                         REST API   │
                                    ▼
                         ┌─────────────────────┐
                         │   FastAPI Backend  │
                         │       Python        │
                         └──────────┬──────────┘
                                    │
                   ┌────────────────┼────────────────┐
                   │                │                │
                   ▼                ▼                ▼
              REST APIs        WebSockets         WebRTC
                   │                │                │
                   │                │                │
                   ▼                ▼                ▼
             PostgreSQL       Realtime          Peer-to-Peer
                / Neon         Signaling        Media
```

---

### Tech Stack

### Frontend

* **React** — User interface and frontend application
* **Vite** — Frontend development and build tool
* **TypeScript** — Type-safe JavaScript
* **Tailwind CSS** — Styling and UI design

### Backend

* **FastAPI** — Backend framework and REST API
* **Python** — Backend programming language

### Real Time

* **WebSockets** — Real-time communication and synchronization
* **WebRTC** — Voice, video and screen sharing

### ORM

* **SQLAlchemy** — Tool that helps the backend communicate with the database

### Database

* **PostgreSQL** — Database used to store application data
* **Neon** — Platform for hosting PostgreSQL databases

> As Atlas hosts MongoDB, Neon hosts PostgreSQL.

---

## Others

### Authentication

* **JWT Authentication** — User authentication and protected sessions
* **bcrypt** — Password hashing

### Security

* JWT authentication
* bcrypt password hashing
* Protected API routes
* Input validation
* Environment variables
* CORS configuration
* Rate limiting
* Secure HTTP headers

### Version Control

* Git + GitHub

### Deployment

* **Vercel** — Frontend
* **Render** — Backend
* **Neon** — Database

---

# So far idea is

## Joa / Nook System

* Nooks — shared virtual spaces
* Nook membership system
* Invite/join system
* Online/offline presence
* Room state management

---

## Social Features

* Real-time text chat — WebSockets
* Emoji reactions — WebSockets
* Voice — WebRTC
* Video — WebRTC
* Mute/unmute — WebRTC
* Camera on/off — WebRTC
* Screen sharing — WebRTC

---

## Watch Together

* Video player — React
* Socket.IO synchronization — Real-time playback synchronization
* Play/pause sync — Real-time synchronization
* Seek synchronization — Real-time synchronization
* Current playback timestamp — Real-time room state
* Host/controller state — Backend + real-time synchronization

---

## Games

* React game components — React
* Socket.IO real-time game state — Real-time game synchronization
* Room-based multiplayer — WebSockets
* Game state synchronization — WebSockets

---

## Music

* Audio player — React
* Shared playback state — WebSockets
* Play/pause/seek synchronization — WebSockets
* Queue — Backend + PostgreSQL
* Socket.IO synchronization — Real-time synchronization

---

## Collaborative Activities

### Whiteboard

* Canvas API — Drawing interface
* Real-time drawing synchronization — WebSockets
* Clear/undo functionality — WebSockets + room state

# 📁 Project Structure

```text
Joa/
│
├── .git/
├── .gitignore
├── README.md
│
├── frontend/
│   │
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── utils/
│   │   └── ...
│   │
│   ├── index.html
│   ├── package.json
│   ├── pnpm-lock.yaml
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   └── vercel.json
│
└── backend/
    │
    ├── .env
    ├── .env.example
    ├── requirements.txt
    │
    └── app/
        │
        ├── __init__.py
        ├── main.py
        ├── database.py
        ├── dependencies.py
        │
        ├── models/
        │   ├── __init__.py
        │   ├── user.py
        │   ├── nook.py
        │   └── nook_member.py
        │
        ├── routes/
        │   ├── __init__.py
        │   ├── health.py
        │   ├── auth.py
        │   └── nooks.py
        │
        ├── schemas/
        │   ├── __init__.py
        │   ├── auth.py
        │   └── nook.py
        │
        ├── services/
        │   └── __init__.py
        │
        └── websocket/
            └── __init__.py
```

---

# 🔐 Authentication

Joa uses JWT-based authentication.

### Registration

```text
POST /api/auth/register
```

Request:

```json
{
  "name": "Alice",
  "email": "alice@example.com",
  "password": "password"
}
```

The password is hashed using bcrypt before being stored.

---

### Login

```text
POST /api/auth/login
```

Returns:

```json
{
  "success": true,
  "token": "...",
  "user": {
    "id": "...",
    "name": "Alice",
    "email": "alice@example.com"
  }
}
```

---

### Current User

```text
GET /api/auth/me
```

The JWT is provided through the `Authorization` header.

```text
Authorization: Bearer <token>
```

---

# 🏠 Nooks

A **Nook** is Joa's shared virtual space.

Each Nook has:

```text
Nook
├── id
├── name
├── description
├── owner_id
└── created_at
```

Membership is stored separately:

```text
NookMember
├── id
├── nook_id
├── user_id
└── joined_at
```

---

# 👑 Nook Roles

Joa uses persistent database ownership.

The person who creates the Nook becomes its **Host**.

Anyone who joins afterwards becomes a **Member**.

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

### Important ownership rule

Host ownership is **never based on join order**.

There is also **no automatic host transfer**.

The owner is determined by:

```text
Nook.owner_id
```

This means the Host remains the Host until the Nook is deleted.

### Leaving

Members can leave normally.

The Host cannot leave the Nook.

Instead, the Host must delete the Nook.

```text
Member → Leave Nook
Host   → Delete Nook
```

Deleting the Nook also removes its memberships.

---

# 🗄️ Database Architecture

Neon hosts the PostgreSQL database.

Current database relationships:

```text
              ┌─────────────┐
              │    User     │
              └──────┬──────┘
                     │
          ┌──────────┴──────────┐
          │                     │
          ▼                     ▼
   ┌─────────────┐       ┌─────────────┐
   │    Nook     │       │ NookMember  │
   └──────┬──────┘       └──────┬──────┘
          │                     │
          └──────────┬──────────┘
                     │
                     ▼
                  User
```

Current tables:

```text
users
nooks
nook_members
```

The `nook_members` table contains a unique constraint on:

```text
(nook_id, user_id)
```

This prevents the same user from being added to the same Nook multiple times.

---

# ⚡ Realtime Architecture

Joa is designed to use two different realtime technologies for different purposes.

## WebSockets

FastAPI WebSockets are used for:

* Nook presence
* User joined events
* User left events
* WebRTC signaling
* Future realtime features

WebSockets act as the **signaling/realtime communication layer**.

---

## WebRTC

WebRTC handles peer-to-peer media.

```text
             WebSocket
          Signaling Server
          /      |       \
         /       |        \
        ▼        ▼         ▼
      User A   User B    User C
        │        │         │
        └────WebRTC────────┘
              P2P Media
```

The WebSocket server does **not** carry the actual audio/video media.

It is used to exchange:

* SDP offers
* SDP answers
* ICE candidates
* Realtime presence information

The actual media connection is handled by WebRTC.

---

# 🧩 API Structure

Current API organization:

```text
/api
│
├── /auth
│   ├── POST /register
│   ├── POST /login
│   └── GET  /me
│
└── /nooks
    ├── POST   /
    ├── GET    /
    ├── GET    /{id}
    ├── POST   /{id}/join
    ├── POST   /{id}/leave
    └── DELETE /{id}
```

---

# 💻 Local Development

## Frontend

Navigate to:

```powershell
cd frontend
```

Install dependencies:

```powershell
pnpm install
```

Start development server:

```powershell
pnpm dev
```

---

## Backend

Navigate to:

```powershell
cd backend
```

Install Python dependencies:

```powershell
python -m pip install -r requirements.txt
```

Start FastAPI:

```powershell
python -m uvicorn app.main:app --reload
```

Backend:

```text
http://127.0.0.1:8000
```

API documentation:

```text
http://127.0.0.1:8000/docs
```

---

# 🔑 Environment Variables

Backend `.env` contains environment-specific secrets and must **not** be committed.

Example:

```env
DATABASE_URL=your_neon_database_url
JWT_SECRET=your_secret
```

Use `.env.example` to document required variables without exposing real credentials.

---

# 🚀 Development Roadmap

## Phase 1 — Foundation ✅

* [x] Separate Joa from the previous project architecture
* [x] React/Vite frontend
* [x] FastAPI backend
* [x] PostgreSQL database
* [x] Neon integration
* [x] SQLAlchemy setup
* [x] Environment configuration

---

## Phase 2 — Authentication ✅

* [x] User registration
* [x] Login
* [x] Password hashing
* [x] JWT authentication
* [x] Current-user endpoint
* [x] Frontend authentication integration

---

## Phase 3 — Nooks ✅

* [x] Create Nook
* [x] List Nooks
* [x] View Nook
* [x] Join Nook
* [x] Leave Nook
* [x] Delete Nook
* [x] Persistent Host ownership
* [x] Host/Member roles
* [x] Host cannot leave
* [x] No automatic ownership transfer

---

## Phase 4 — Realtime 🚧

* [ ] FastAPI WebSocket connection
* [ ] Nook presence tracking
* [ ] User joined/left events
* [ ] WebRTC signaling
* [ ] Multi-user peer connections
* [ ] Audio
* [ ] Video
* [ ] Reliable reconnect/cleanup

---

## Phase 5 — Communication 🔜

* [ ] Text chat
* [ ] Reactions
* [ ] Typing indicators
* [ ] Voice controls
* [ ] Video controls
* [ ] Screen sharing

---

## Phase 6 — Shared Activities 🔜

Nooks will eventually support activities such as:

* [ ] Watch together
* [ ] Shared music
* [ ] Games
* [ ] Collaborative whiteboard
* [ ] File sharing
* [ ] Shared activities

---

## Phase 7 — Nook Experience 🔜

* [ ] Nook customization
* [ ] Avatars
* [ ] Persistent Nook settings
* [ ] Invite links
* [ ] Notifications
* [ ] Better presence indicators
* [ ] Activity history

---

## Phase 8 — Production 🔜

* [ ] Deploy frontend to Vercel
* [ ] Deploy backend to Render
* [ ] Production WebSocket configuration
* [ ] CORS configuration
* [ ] TURN server for reliable WebRTC
* [ ] Error handling
* [ ] Logging
* [ ] Monitoring
* [ ] Rate limiting
* [ ] Security hardening

---

# 🔮 Long-Term Vision

Joa is intended to become a place where people can open a Nook and simply **spend time together online**.

The goal is not to recreate a traditional meeting application.

Instead, a Nook should feel like a shared digital room:

```text
                 ┌─────────────────────┐
                 │        JOA          │
                 │                     │
                 │       My Nook       │
                 │                     │
                 │  👤  👤  👤         │
                 │                     │
                 │  💬 Chat            │
                 │  🎵 Music           │
                 │  🎮 Games           │
                 │  🎬 Watch           │
                 │  🎨 Create          │
                 │  📹 Video           │
                 │                     │
                 └─────────────────────┘
```
