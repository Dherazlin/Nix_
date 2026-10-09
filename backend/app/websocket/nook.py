"""
FastAPI Native WebSocket Signaling & Presence for Nix Nooks.
Enforces:
- Peer tracking strictly per Nook (room isolation)
- Permanent database host/member role (Nook.owner_id is always Host)
- WebRTC signaling routing (offer, answer, ice-candidate)
- Participant presence (user_joined, user_left, room-users)
- Media state synchronization (mic/camera toggle)
"""
import asyncio
from datetime import datetime, timezone
import logging
import time
import uuid
from typing import Dict, List, Optional
from urllib.parse import urlparse

from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect, status
from sqlalchemy import select
from sqlalchemy.orm import selectinload

import app.database as app_db
from app.models.nook import Nook
from app.models.nook_member import NookMember
from app.models.user import User
from app.services.auth_utils import decode_access_token

logger = logging.getLogger("nix.websocket")
logger.setLevel(logging.INFO)

router = APIRouter(tags=["websocket"])


def is_valid_http_url(url: str) -> bool:
    """Validate that the input is a syntactically valid HTTP or HTTPS URL."""
    if not url or not isinstance(url, str):
        return False
    url = url.strip()
    if len(url) > 2048:
        return False
    try:
        parsed = urlparse(url)
        return parsed.scheme in ("http", "https") and bool(parsed.netloc)
    except Exception:
        return False


class NookConnection:
    """Represents a single active WebSocket connection in a Nook."""

    def __init__(
        self,
        peer_id: str,
        user_id: int,
        name: str,
        email: str,
        role: str,
        is_host: bool,
        websocket: WebSocket,
        is_mic_on: bool = True,
        is_camera_on: bool = True,
    ):
        self.peer_id = peer_id
        self.user_id = user_id
        self.name = name
        self.email = email
        self.role = role
        self.is_host = is_host
        self.websocket = websocket
        self.is_mic_on = is_mic_on
        self.is_camera_on = is_camera_on

    def to_dict(self) -> dict:
        return {
            "peer_id": self.peer_id,
            "peerId": self.peer_id,
            "socketId": self.peer_id,
            "user_id": self.user_id,
            "userId": self.user_id,
            "name": self.name,
            "userName": self.name,
            "email": self.email,
            "role": self.role,
            "is_host": self.is_host,
            "isHost": self.is_host,
            "isMicOn": self.is_mic_on,
            "isCameraOn": self.is_camera_on,
        }


class NookConnectionManager:
    """
    In-memory connection manager tracking active users per Nook.
    Isolated by nook_id: events and signaling are strictly scoped to the same Nook.
    """

    def __init__(self):
        # nook_id (int) -> { peer_id (str): NookConnection }
        self._rooms: Dict[int, Dict[str, NookConnection]] = {}
        # nook_id (int) -> peer_id (str)
        self._screen_sharers: Dict[int, str] = {}
        # nook_id (int) -> Watch Together state dict
        self._watch_together_rooms: Dict[int, dict] = {}
        self._lock = asyncio.Lock()

    async def connect(
        self,
        websocket: WebSocket,
        nook_id: int,
        user: User,
        is_host: bool,
    ) -> NookConnection:
        """Register a new connection in the Nook, replacing any prior stale connection for the same user."""
        role = "Host" if is_host else "Member"
        async with self._lock:
            if nook_id not in self._rooms:
                self._rooms[nook_id] = {}

            # If user already has an active connection (e.g. fast refresh/reconnect),
            # clean up the old one first to avoid stale peer connections.
            old_conn: Optional[NookConnection] = None
            old_was_screen_sharer = False
            for p_id, existing in list(self._rooms[nook_id].items()):
                if existing.user_id == user.id:
                    old_conn = existing
                    if self._screen_sharers.get(nook_id) == p_id:
                        self._screen_sharers.pop(nook_id, None)
                        old_was_screen_sharer = True
                    del self._rooms[nook_id][p_id]
                    break

            peer_id = f"peer_{user.id}_{uuid.uuid4().hex[:8]}"
            conn = NookConnection(
                peer_id=peer_id,
                user_id=user.id,
                name=user.username,
                email=user.email,
                role=role,
                is_host=is_host,
                websocket=websocket,
            )
            self._rooms[nook_id][peer_id] = conn

        # Notify peers about old connection cleanup if any
        if old_conn:
            logger.info("Replacing stale connection %s for user %d in nook %d", old_conn.peer_id, user.id, nook_id)
            if old_was_screen_sharer:
                await self.broadcast_to_room(
                    nook_id,
                    {
                        "type": "screen-share-stopped",
                        "socketId": old_conn.peer_id,
                        "peerId": old_conn.peer_id,
                        "peer_id": old_conn.peer_id,
                        "userId": old_conn.user_id,
                        "user_id": old_conn.user_id,
                        "userName": old_conn.name,
                    },
                    exclude_peer_id=peer_id,
                )
            await self.broadcast_to_room(
                nook_id,
                {
                    "type": "user_left",
                    "peer_id": old_conn.peer_id,
                    "peerId": old_conn.peer_id,
                    "socketId": old_conn.peer_id,
                    "user_id": old_conn.user_id,
                    "userId": old_conn.user_id,
                    "name": old_conn.name,
                    "userName": old_conn.name,
                },
                exclude_peer_id=peer_id,
            )
            try:
                await old_conn.websocket.close(code=1000, reason="Replaced by new connection")
            except Exception:
                pass

        logger.info("User %s (%d, role=%s) joined Nook %d with peer_id=%s", user.username, user.id, role, nook_id, peer_id)
        return conn

    async def disconnect(self, nook_id: int, peer_id: str) -> Optional[NookConnection]:
        """Remove a connection from the Nook."""
        async with self._lock:
            if nook_id in self._rooms and peer_id in self._rooms[nook_id]:
                conn = self._rooms[nook_id].pop(peer_id)
                if not self._rooms[nook_id]:
                    del self._rooms[nook_id]
                    self._screen_sharers.pop(nook_id, None)
                    self._watch_together_rooms.pop(nook_id, None)
                logger.info("Peer %s disconnected from Nook %d", peer_id, nook_id)
                return conn
        return None

    def get_watch_together_state(self, nook_id: int) -> dict:
        """Returns the synchronized Watch Together state for a Nook."""
        state = self._watch_together_rooms.get(nook_id)
        if not state:
            return {
                "active": False,
                "url": "",
                "status": "idle",
                "position": 0.0,
                "updated_at": time.time(),
                "updated_by": None,
                "updated_by_name": None,
            }

        current_pos = state.get("position", 0.0)
        if state.get("status") == "playing":
            elapsed = time.time() - state.get("updated_at", time.time())
            current_pos = max(0.0, current_pos + elapsed)

        return {
            "active": state.get("active", True),
            "url": state.get("url", ""),
            "status": state.get("status", "idle"),
            "position": round(current_pos, 2),
            "updated_at": state.get("updated_at", time.time()),
            "updated_by": state.get("updated_by"),
            "updated_by_name": state.get("updated_by_name"),
        }

    async def update_watch_together_url(self, nook_id: int, url: str, peer_id: str, user_name: str) -> dict:
        async with self._lock:
            state = {
                "active": True,
                "url": url,
                "status": "paused",
                "position": 0.0,
                "updated_at": time.time(),
                "updated_by": peer_id,
                "updated_by_name": user_name,
            }
            self._watch_together_rooms[nook_id] = state
            return dict(state)

    async def update_watch_together_playback(
        self, nook_id: int, status: str, position: float, peer_id: str, user_name: str
    ) -> dict:
        async with self._lock:
            state = self._watch_together_rooms.get(nook_id)
            if not state:
                state = {
                    "active": True,
                    "url": "",
                    "status": status,
                    "position": max(0.0, float(position)),
                    "updated_at": time.time(),
                    "updated_by": peer_id,
                    "updated_by_name": user_name,
                }
                self._watch_together_rooms[nook_id] = state
            else:
                state["status"] = status
                state["position"] = max(0.0, float(position))
                state["updated_at"] = time.time()
                state["updated_by"] = peer_id
                state["updated_by_name"] = user_name
            return dict(state)

    async def close_watch_together(self, nook_id: int) -> None:
        async with self._lock:
            self._watch_together_rooms.pop(nook_id, None)

    def get_participants(self, nook_id: int, exclude_peer_id: Optional[str] = None) -> List[dict]:
        """Get all active participants currently in this Nook."""
        room = self._rooms.get(nook_id, {})
        return [
            c.to_dict()
            for p_id, c in room.items()
            if exclude_peer_id is None or p_id != exclude_peer_id
        ]

    async def broadcast_to_room(
        self,
        nook_id: int,
        message: dict,
        exclude_peer_id: Optional[str] = None,
    ) -> None:
        """Broadcast a JSON message to all active connections in the given Nook."""
        room = self._rooms.get(nook_id, {})
        targets = [
            c for p_id, c in list(room.items())
            if exclude_peer_id is None or p_id != exclude_peer_id
        ]
        for conn in targets:
            try:
                await conn.websocket.send_json(message)
            except Exception as e:
                logger.warning("Error broadcasting to peer %s: %s", conn.peer_id, e)

    async def send_to_peer(self, nook_id: int, target_peer_id: str, message: dict) -> bool:
        """Send a JSON signaling message directly to a target peer in the same Nook."""
        room = self._rooms.get(nook_id, {})
        target = room.get(target_peer_id)
        if not target:
            logger.warning("Target peer %s not found in nook %d", target_peer_id, nook_id)
            return False
        try:
            await target.websocket.send_json(message)
            return True
        except Exception as e:
            logger.warning("Error sending message to peer %s: %s", target_peer_id, e)
            return False


# Global singleton manager instance
nook_manager = NookConnectionManager()


async def nook_ws_handler(
    websocket: WebSocket,
    nook_id: str,
    token: Optional[str] = Query(None),
):
    """
    Native FastAPI WebSocket handler for Nix Nook real-time communication.
    1. Authenticates token
    2. Validates Nook existence & user membership/ownership
    3. Handles presence & WebRTC signaling
    """
    await websocket.accept()

    # 1. Extract Token (query param or Authorization header or Sec-WebSocket-Protocol)
    auth_token = token or websocket.query_params.get("token")
    if not auth_token:
        header = websocket.headers.get("authorization")
        if header and header.startswith("Bearer "):
            auth_token = header[7:]

    if not auth_token:
        await websocket.send_json({"type": "error", "message": "Authentication token required"})
        await websocket.close(code=4401, reason="Authentication token required")
        return

    # 2. Decode JWT
    user_id = decode_access_token(auth_token)
    if not user_id:
        await websocket.send_json({"type": "error", "message": "Invalid or expired token"})
        await websocket.close(code=4401, reason="Invalid or expired token")
        return

    # 3. Parse Nook ID
    try:
        nid = int(nook_id)
    except ValueError:
        await websocket.send_json({"type": "error", "message": "Invalid Nook ID"})
        await websocket.close(code=4400, reason="Invalid Nook ID")
        return

    # 4. Check database: User & Nook membership/ownership
    app_db.get_engine()
    async with app_db.AsyncSessionLocal() as session:
        user = (await session.execute(select(User).where(User.id == user_id))).scalar_one_or_none()
        if not user:
            await websocket.send_json({"type": "error", "message": "User not found"})
            await websocket.close(code=4404, reason="User not found")
            return

        nook = (await session.execute(select(Nook).where(Nook.id == nid))).scalar_one_or_none()
        if not nook:
            await websocket.send_json({"type": "error", "message": f"Nook {nid} not found"})
            await websocket.close(code=4404, reason="Nook not found")
            return

        is_owner = bool(nook.owner_id == user.id)
        is_member = False
        if not is_owner:
            member_row = (await session.execute(
                select(NookMember).where(NookMember.nook_id == nid, NookMember.user_id == user.id)
            )).scalar_one_or_none()
            is_member = bool(member_row is not None)

        if not is_owner and not is_member:
            await websocket.send_json({
                "type": "error",
                "message": "Access denied. You are not a member or host of this Nook. Please join first.",
            })
            await websocket.close(code=4403, reason="Forbidden")
            return

    # 5. Connect user to room
    conn = await nook_manager.connect(
        websocket=websocket,
        nook_id=nid,
        user=user,
        is_host=is_owner,
    )

    # 6. Send initial welcome packet with self info and existing active participants
    welcome_packet = {
        "type": "welcome",
        "peer_id": conn.peer_id,
        "peerId": conn.peer_id,
        "socketId": conn.peer_id,
        "user": conn.to_dict(),
        "participants": nook_manager.get_participants(nid),
        "watchTogether": nook_manager.get_watch_together_state(nid),
    }
    await websocket.send_json(welcome_packet)

    has_broadcast_joined = False

    try:
        while True:
            data = await websocket.receive_json()
            msg_type = data.get("type") or data.get("event") or data.get("action")

            if msg_type in ("join-room", "join_room"):
                conn.is_mic_on = data.get("isMicOn", conn.is_mic_on)
                conn.is_camera_on = data.get("isCameraOn", conn.is_camera_on)

                # Send snapshot of room users and Watch Together state
                await websocket.send_json({
                    "type": "room-users",
                    "participants": nook_manager.get_participants(nid),
                    "watchTogether": nook_manager.get_watch_together_state(nid),
                })

                # Broadcast user_joined to other active participants in this nook
                if not has_broadcast_joined:
                    has_broadcast_joined = True
                    await nook_manager.broadcast_to_room(
                        nid,
                        {
                            "type": "user_joined",
                            "participant": conn.to_dict(),
                        },
                        exclude_peer_id=conn.peer_id,
                    )

            elif msg_type in ("webrtc-offer", "webrtc_offer"):
                # If join-room wasn't explicitly called, ensure presence broadcast
                if not has_broadcast_joined:
                    has_broadcast_joined = True
                    await nook_manager.broadcast_to_room(
                        nid,
                        {"type": "user_joined", "participant": conn.to_dict()},
                        exclude_peer_id=conn.peer_id,
                    )

                target_id = (
                    data.get("targetSocketId")
                    or data.get("target_peer_id")
                    or data.get("target_id")
                )
                offer = data.get("offer")
                if target_id and offer:
                    await nook_manager.send_to_peer(
                        nid,
                        target_id,
                        {
                            "type": "webrtc-offer",
                            "senderSocketId": conn.peer_id,
                            "sender_peer_id": conn.peer_id,
                            "offer": offer,
                        },
                    )

            elif msg_type in ("webrtc-answer", "webrtc_answer"):
                target_id = (
                    data.get("targetSocketId")
                    or data.get("target_peer_id")
                    or data.get("target_id")
                )
                answer = data.get("answer")
                if target_id and answer:
                    await nook_manager.send_to_peer(
                        nid,
                        target_id,
                        {
                            "type": "webrtc-answer",
                            "senderSocketId": conn.peer_id,
                            "sender_peer_id": conn.peer_id,
                            "answer": answer,
                        },
                    )

            elif msg_type in ("webrtc-ice-candidate", "webrtc_ice_candidate"):
                target_id = (
                    data.get("targetSocketId")
                    or data.get("target_peer_id")
                    or data.get("target_id")
                )
                candidate = data.get("candidate")
                if target_id and candidate:
                    await nook_manager.send_to_peer(
                        nid,
                        target_id,
                        {
                            "type": "webrtc-ice-candidate",
                            "senderSocketId": conn.peer_id,
                            "sender_peer_id": conn.peer_id,
                            "candidate": candidate,
                        },
                    )

            elif msg_type in ("user-toggle-media", "user_toggle_media"):
                if "isMicOn" in data:
                    conn.is_mic_on = bool(data["isMicOn"])
                if "isCameraOn" in data:
                    conn.is_camera_on = bool(data["isCameraOn"])

                await nook_manager.broadcast_to_room(
                    nid,
                    {
                        "type": "user-toggle-media",
                        "socketId": conn.peer_id,
                        "peer_id": conn.peer_id,
                        "isMicOn": conn.is_mic_on,
                        "isCameraOn": conn.is_camera_on,
                    },
                    exclude_peer_id=conn.peer_id,
                )

            elif msg_type in ("screen-share-request", "screen_share_request"):
                # Only one sharer at a time per Nook
                async with nook_manager._lock:
                    current_sharer = nook_manager._screen_sharers.get(nid)
                if current_sharer and current_sharer != conn.peer_id:
                    # Another peer is already sharing — reject
                    await websocket.send_json({
                        "type": "screen-share-denied",
                        "message": "Another user is already sharing their screen.",
                    })
                else:
                    async with nook_manager._lock:
                        nook_manager._screen_sharers[nid] = conn.peer_id
                    await nook_manager.broadcast_to_room(
                        nid,
                        {
                            "type": "screen-share-started",
                            "socketId": conn.peer_id,
                            "peerId": conn.peer_id,
                            "peer_id": conn.peer_id,
                            "userId": conn.user_id,
                            "user_id": conn.user_id,
                            "userName": conn.name,
                        },
                        exclude_peer_id=conn.peer_id,
                    )
                    # Also confirm to the sender
                    await websocket.send_json({
                        "type": "screen-share-started",
                        "socketId": conn.peer_id,
                        "peerId": conn.peer_id,
                        "peer_id": conn.peer_id,
                        "userId": conn.user_id,
                        "user_id": conn.user_id,
                        "userName": conn.name,
                    })

            elif msg_type in ("screen-share-started", "screen_share_started"):
                # Client confirmed the stream is live; ensure state is recorded
                async with nook_manager._lock:
                    nook_manager._screen_sharers[nid] = conn.peer_id

            elif msg_type in ("screen-share-stopped", "screen_share_stopped"):
                async with nook_manager._lock:
                    is_sharer = nook_manager._screen_sharers.get(nid) == conn.peer_id
                    if is_sharer:
                        nook_manager._screen_sharers.pop(nid, None)
                if is_sharer:
                    await nook_manager.broadcast_to_room(
                        nid,
                        {
                            "type": "screen-share-stopped",
                            "socketId": conn.peer_id,
                            "peerId": conn.peer_id,
                            "peer_id": conn.peer_id,
                            "userId": conn.user_id,
                            "user_id": conn.user_id,
                            "userName": conn.name,
                        },
                        exclude_peer_id=conn.peer_id,
                    )
                    # Confirm to sender
                    await websocket.send_json({
                        "type": "screen-share-stopped",
                        "socketId": conn.peer_id,
                        "peerId": conn.peer_id,
                        "peer_id": conn.peer_id,
                        "userId": conn.user_id,
                        "user_id": conn.user_id,
                        "userName": conn.name,
                    })

            elif msg_type in ("send-message", "send_message"):
                _MAX_MSG_LEN = 2000
                content = (data.get("content") or data.get("message") or "").strip()
                if not content:
                    await websocket.send_json({"type": "error", "message": "Message content is required."})
                elif len(content) > _MAX_MSG_LEN:
                    await websocket.send_json({
                        "type": "error",
                        "message": f"Message too long (max {_MAX_MSG_LEN} characters).",
                    })
                else:
                    msg_id = str(uuid.uuid4())
                    timestamp = datetime.now(timezone.utc).isoformat()
                    chat_payload = {
                        "type": "receive-message",
                        "id": msg_id,
                        "content": content,
                        "senderId": conn.user_id,
                        "sender_id": conn.user_id,
                        "senderName": conn.name,
                        "sender_name": conn.name,
                        "socketId": conn.peer_id,
                        "peer_id": conn.peer_id,
                        "timestamp": timestamp,
                    }
                    # Broadcast to others and echo back to sender
                    await nook_manager.broadcast_to_room(nid, chat_payload, exclude_peer_id=conn.peer_id)
                    await websocket.send_json(chat_payload)

            elif msg_type in ("watch-together-state", "watch_together_state", "watch-together-init"):
                await websocket.send_json({
                    "type": "watch-together-state",
                    "state": nook_manager.get_watch_together_state(nid),
                })

            elif msg_type in ("watch-together-set-url", "watch_together_set_url"):
                raw_url = (data.get("url") or "").strip()
                if not is_valid_http_url(raw_url):
                    await websocket.send_json({
                        "type": "error",
                        "message": "Invalid video URL. Please provide a valid HTTP or HTTPS URL.",
                    })
                else:
                    state = await nook_manager.update_watch_together_url(nid, raw_url, conn.peer_id, conn.name)
                    broadcast_payload = {
                        "type": "watch-together-url-changed",
                        "url": raw_url,
                        "state": state,
                        "senderSocketId": conn.peer_id,
                        "senderName": conn.name,
                    }
                    await nook_manager.broadcast_to_room(nid, broadcast_payload, exclude_peer_id=conn.peer_id)
                    await websocket.send_json(broadcast_payload)

            elif msg_type in ("watch-together-play", "watch_together_play"):
                try:
                    position = float(data.get("position", 0.0))
                    if position < 0:
                        position = 0.0
                except (ValueError, TypeError):
                    position = 0.0

                state = await nook_manager.update_watch_together_playback(
                    nid, status="playing", position=position, peer_id=conn.peer_id, user_name=conn.name
                )
                play_payload = {
                    "type": "watch-together-play",
                    "position": position,
                    "state": state,
                    "timestamp": time.time(),
                    "senderSocketId": conn.peer_id,
                    "senderName": conn.name,
                }
                await nook_manager.broadcast_to_room(nid, play_payload, exclude_peer_id=conn.peer_id)
                await websocket.send_json(play_payload)

            elif msg_type in ("watch-together-pause", "watch_together_pause"):
                try:
                    position = float(data.get("position", 0.0))
                    if position < 0:
                        position = 0.0
                except (ValueError, TypeError):
                    position = 0.0

                state = await nook_manager.update_watch_together_playback(
                    nid, status="paused", position=position, peer_id=conn.peer_id, user_name=conn.name
                )
                pause_payload = {
                    "type": "watch-together-pause",
                    "position": position,
                    "state": state,
                    "timestamp": time.time(),
                    "senderSocketId": conn.peer_id,
                    "senderName": conn.name,
                }
                await nook_manager.broadcast_to_room(nid, pause_payload, exclude_peer_id=conn.peer_id)
                await websocket.send_json(pause_payload)

            elif msg_type in ("watch-together-seek", "watch_together_seek"):
                try:
                    position = float(data.get("position", 0.0))
                    if position < 0:
                        position = 0.0
                except (ValueError, TypeError):
                    position = 0.0

                current_state = nook_manager.get_watch_together_state(nid)
                status_val = current_state.get("status", "paused")
                state = await nook_manager.update_watch_together_playback(
                    nid, status=status_val, position=position, peer_id=conn.peer_id, user_name=conn.name
                )
                seek_payload = {
                    "type": "watch-together-seek",
                    "position": position,
                    "status": status_val,
                    "state": state,
                    "timestamp": time.time(),
                    "senderSocketId": conn.peer_id,
                    "senderName": conn.name,
                }
                await nook_manager.broadcast_to_room(nid, seek_payload, exclude_peer_id=conn.peer_id)
                await websocket.send_json(seek_payload)

            elif msg_type in ("watch-together-close", "watch_together_close"):
                await nook_manager.close_watch_together(nid)
                close_payload = {
                    "type": "watch-together-closed",
                    "senderSocketId": conn.peer_id,
                    "senderName": conn.name,
                }
                await nook_manager.broadcast_to_room(nid, close_payload, exclude_peer_id=conn.peer_id)
                await websocket.send_json(close_payload)

            elif msg_type in ("leave-room", "leave_room"):
                break

    except WebSocketDisconnect:
        pass
    except Exception as e:
        logger.warning("WebSocket exception for peer %s in nook %d: %s", conn.peer_id, nid, e)
    finally:
        disconnected = await nook_manager.disconnect(nid, conn.peer_id)
        if disconnected:
            # Clean up screen-share state if the sharer disconnected
            async with nook_manager._lock:
                was_sharer = nook_manager._screen_sharers.get(nid) == disconnected.peer_id
                if was_sharer:
                    nook_manager._screen_sharers.pop(nid, None)
            if was_sharer:
                await nook_manager.broadcast_to_room(
                    nid,
                    {
                        "type": "screen-share-stopped",
                        "socketId": disconnected.peer_id,
                        "peerId": disconnected.peer_id,
                        "peer_id": disconnected.peer_id,
                        "userId": disconnected.user_id,
                        "user_id": disconnected.user_id,
                        "userName": disconnected.name,
                    },
                )

            await nook_manager.broadcast_to_room(
                nid,
                {
                    "type": "user_left",
                    "peer_id": disconnected.peer_id,
                    "peerId": disconnected.peer_id,
                    "socketId": disconnected.peer_id,
                    "user_id": disconnected.user_id,
                    "userId": disconnected.user_id,
                    "name": disconnected.name,
                    "userName": disconnected.name,
                },
            )


# Register routes for both URL conventions
@router.websocket("/nooks/{nook_id}/ws")
async def nook_ws_route_1(
    websocket: WebSocket,
    nook_id: str,
    token: Optional[str] = Query(None),
):
    await nook_ws_handler(websocket, nook_id, token)


@router.websocket("/ws/nooks/{nook_id}")
async def nook_ws_route_2(
    websocket: WebSocket,
    nook_id: str,
    token: Optional[str] = Query(None),
):
    await nook_ws_handler(websocket, nook_id, token)
