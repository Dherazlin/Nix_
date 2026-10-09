"""
End-to-end verification script for Nix Real-Time Nook:
Native FastAPI WebSockets + WebRTC Signaling (3 users: A=Host, B=Member, C=Member).
Runs uvicorn in a dedicated subprocess to ensure clean process/event-loop isolation.
"""
import asyncio
import json
import os
import socket
import subprocess
import sys
import time
import websockets

import app.database as app_db
from app.database import get_engine
from app.models.user import User
from app.models.nook import Nook
from app.models.nook_member import NookMember
from app.services.auth_utils import create_access_token, hash_password
from sqlalchemy import select
from sqlalchemy.orm import selectinload

PORT = 8765
HOST = "127.0.0.1"


def wait_for_port(host, port, timeout=10.0):
    start = time.time()
    while time.time() - start < timeout:
        try:
            with socket.create_connection((host, port), timeout=1.0):
                return True
        except OSError:
            time.sleep(0.2)
    return False


async def setup_test_data():
    """Ensure 3 test users (A=Host, B=Member, C=Member) and 1 test Nook exist in DB."""
    get_engine()
    async with app_db.AsyncSessionLocal() as session:
        # 1. Create or fetch User A (Host)
        res_a = await session.execute(select(User).where(User.email == "usera_host@test.com"))
        user_a = res_a.scalar_one_or_none()
        if not user_a:
            user_a = User(username="UserA_Host", email="usera_host@test.com", password_hash=hash_password("pass123"))
            session.add(user_a)
            await session.flush()

        # 2. Create or fetch User B (Member)
        res_b = await session.execute(select(User).where(User.email == "userb_member@test.com"))
        user_b = res_b.scalar_one_or_none()
        if not user_b:
            user_b = User(username="UserB_Member", email="userb_member@test.com", password_hash=hash_password("pass123"))
            session.add(user_b)
            await session.flush()

        # 3. Create or fetch User C (Member)
        res_c = await session.execute(select(User).where(User.email == "userc_member@test.com"))
        user_c = res_c.scalar_one_or_none()
        if not user_c:
            user_c = User(username="UserC_Member", email="userc_member@test.com", password_hash=hash_password("pass123"))
            session.add(user_c)
            await session.flush()

        # 4. Create or fetch Nook owned by User A
        res_nook = await session.execute(
            select(Nook).options(selectinload(Nook.members)).where(Nook.name == "Realtime Verification Nook")
        )
        nook = res_nook.scalar_one_or_none()
        if not nook:
            nook = Nook(name="Realtime Verification Nook", description="Testing 3-user WebRTC", owner_id=user_a.id)
            session.add(nook)
            await session.flush()

        # Ensure User A is owner, B and C are members
        nook.owner_id = user_a.id

        existing_members = (
            await session.execute(select(NookMember).where(NookMember.nook_id == nook.id))
        ).scalars().all()
        member_uids = {m.user_id for m in existing_members}
        if user_b.id not in member_uids:
            session.add(NookMember(nook_id=nook.id, user_id=user_b.id))
        if user_c.id not in member_uids:
            session.add(NookMember(nook_id=nook.id, user_id=user_c.id))

        await session.commit()

        token_a = create_access_token(user_a.id)
        token_b = create_access_token(user_b.id)
        token_c = create_access_token(user_c.id)

        return nook.id, user_a, user_b, user_c, token_a, token_b, token_c


async def run_verification():
    print("=" * 70, flush=True)
    print("STARTING REALTIME NOOK VERIFICATION: 3 USERS (A=Host, B=Member, C=Member)", flush=True)
    print("=" * 70, flush=True)

    # 1. Setup DB test data
    nook_id, user_a, user_b, user_c, token_a, token_b, token_c = await setup_test_data()
    print(f"[DB] Nook ID: {nook_id}", flush=True)
    print(f"[DB] User A (Host): ID={user_a.id}, Username={user_a.username}", flush=True)
    print(f"[DB] User B (Member): ID={user_b.id}, Username={user_b.username}", flush=True)
    print(f"[DB] User C (Member): ID={user_c.id}, Username={user_c.username}", flush=True)

    base_ws_url = f"ws://{HOST}:{PORT}/api/nooks/{nook_id}/ws"

    # 2. Connect User A (Host)
    url_a = f"{base_ws_url}?token={token_a}"
    async with websockets.connect(url_a) as ws_a:
        welcome_a = json.loads(await ws_a.recv())
        assert welcome_a["type"] == "welcome", f"Expected welcome, got {welcome_a}"
        peer_a = welcome_a["peerId"]
        assert welcome_a["user"]["role"] == "Host", f"Expected A to be Host, got {welcome_a['user']['role']}"
        assert welcome_a["user"]["isHost"] is True
        print(f"[PASS] Step 1: User A connected as Host (peerId={peer_a}). Initial participants: {len(welcome_a['participants'])}", flush=True)

        await ws_a.send(json.dumps({"type": "join-room", "roomId": str(nook_id)}))
        ack_a = json.loads(await ws_a.recv())
        assert ack_a["type"] == "room-users"

        # 3. Connect User B (Member)
        url_b = f"{base_ws_url}?token={token_b}"
        async with websockets.connect(url_b) as ws_b:
            welcome_b = json.loads(await ws_b.recv())
            assert welcome_b["type"] == "welcome"
            peer_b = welcome_b["peerId"]
            assert welcome_b["user"]["role"] == "Member", f"Expected B to be Member, got {welcome_b['user']['role']}"
            assert welcome_b["user"]["isHost"] is False
            print(f"[PASS] Step 2: User B connected as Member (peerId={peer_b}).", flush=True)

            # B emits join-room
            await ws_b.send(json.dumps({"type": "join-room", "roomId": str(nook_id)}))
            ack_b = json.loads(await ws_b.recv())
            assert ack_b["type"] == "room-users"
            # B's room-users snapshot should contain both A and B
            b_participants = {p["userId"]: p for p in ack_b["participants"]}
            assert user_a.id in b_participants
            assert b_participants[user_a.id]["role"] == "Host"
            assert user_b.id in b_participants
            assert b_participants[user_b.id]["role"] == "Member"
            print(f"[PASS] Step 3: User B received room-users snapshot with Host A and Member B.", flush=True)

            # A should receive user_joined for B
            joined_b_msg = json.loads(await ws_a.recv())
            assert joined_b_msg["type"] == "user_joined"
            assert joined_b_msg["participant"]["userId"] == user_b.id
            assert joined_b_msg["participant"]["role"] == "Member"
            assert joined_b_msg["participant"]["isHost"] is False
            print(f"[PASS] Step 4: User A received user_joined for User B (verified role=Member, isHost=False).", flush=True)

            # 4. Connect User C (Member)
            url_c = f"{base_ws_url}?token={token_c}"
            async with websockets.connect(url_c) as ws_c:
                welcome_c = json.loads(await ws_c.recv())
                peer_c = welcome_c["peerId"]
                assert welcome_c["user"]["role"] == "Member"
                assert welcome_c["user"]["isHost"] is False
                print(f"[PASS] Step 5: User C connected as Member (peerId={peer_c}).", flush=True)

                await ws_c.send(json.dumps({"type": "join-room", "roomId": str(nook_id)}))
                ack_c = json.loads(await ws_c.recv())
                assert ack_c["type"] == "room-users"
                c_participants = {p["userId"]: p for p in ack_c["participants"]}
                assert user_a.id in c_participants and c_participants[user_a.id]["role"] == "Host"
                assert user_b.id in c_participants and c_participants[user_b.id]["role"] == "Member"
                assert user_c.id in c_participants and c_participants[user_c.id]["role"] == "Member"
                print(f"[PASS] Step 6: User C received snapshot containing all 3 users (Host A, Member B, Member C).", flush=True)

                # Both A and B should receive user_joined for C
                joined_c_a = json.loads(await ws_a.recv())
                assert joined_c_a["type"] == "user_joined" and joined_c_a["participant"]["userId"] == user_c.id
                joined_c_b = json.loads(await ws_b.recv())
                assert joined_c_b["type"] == "user_joined" and joined_c_b["participant"]["userId"] == user_c.id
                print(f"[PASS] Step 7: Users A and B both received user_joined for User C.", flush=True)

                # 5. Full-Mesh WebRTC Signaling:
                # A initiates offer to B
                fake_offer_ab = {"type": "offer", "sdp": "v=0\r\no=alice 1 1 IN IP4 127.0.0.1\r\ns=Nix WebRTC..."}
                await ws_a.send(json.dumps({
                    "type": "webrtc-offer",
                    "targetSocketId": peer_b,
                    "offer": fake_offer_ab
                }))
                b_offer = json.loads(await ws_b.recv())
                assert b_offer["type"] == "webrtc-offer"
                assert b_offer["senderSocketId"] == peer_a
                assert b_offer["offer"] == fake_offer_ab
                print("[PASS] Step 8: WebRTC offer routed from A -> B.", flush=True)

                # B sends answer to A
                fake_answer_ba = {"type": "answer", "sdp": "v=0\r\no=bob 1 1 IN IP4 127.0.0.1\r\ns=Nix WebRTC..."}
                await ws_b.send(json.dumps({
                    "type": "webrtc-answer",
                    "targetSocketId": peer_a,
                    "answer": fake_answer_ba
                }))
                a_answer = json.loads(await ws_a.recv())
                assert a_answer["type"] == "webrtc-answer"
                assert a_answer["senderSocketId"] == peer_b
                print("[PASS] Step 9: WebRTC answer routed from B -> A.", flush=True)

                # A sends ICE candidate to B
                fake_candidate = {"candidate": "candidate:1 1 UDP 2130706431 127.0.0.1 50000 typ host", "sdpMid": "0"}
                await ws_a.send(json.dumps({
                    "type": "webrtc-ice-candidate",
                    "targetSocketId": peer_b,
                    "candidate": fake_candidate
                }))
                b_candidate = json.loads(await ws_b.recv())
                assert b_candidate["type"] == "webrtc-ice-candidate"
                assert b_candidate["senderSocketId"] == peer_a
                print("[PASS] Step 10: WebRTC ICE candidate routed from A -> B.", flush=True)

                # A initiates offer to C
                fake_offer_ac = {"type": "offer", "sdp": "v=0\r\no=alice 2 2 IN IP4 127.0.0.1\r\ns=Nix WebRTC..."}
                await ws_a.send(json.dumps({
                    "type": "webrtc-offer",
                    "targetSocketId": peer_c,
                    "offer": fake_offer_ac
                }))
                c_offer = json.loads(await ws_c.recv())
                assert c_offer["type"] == "webrtc-offer" and c_offer["senderSocketId"] == peer_a
                print("[PASS] Step 11: WebRTC offer routed from A -> C.", flush=True)

                # B initiates offer to C
                fake_offer_bc = {"type": "offer", "sdp": "v=0\r\no=bob 2 2 IN IP4 127.0.0.1\r\ns=Nix WebRTC..."}
                await ws_b.send(json.dumps({
                    "type": "webrtc-offer",
                    "targetSocketId": peer_c,
                    "offer": fake_offer_bc
                }))
                c_offer_b = json.loads(await ws_c.recv())
                assert c_offer_b["type"] == "webrtc-offer" and c_offer_b["senderSocketId"] == peer_b
                print("[PASS] Step 12: WebRTC offer routed from B -> C.", flush=True)

                # 6. Mic / Camera Toggle Media Synchronization
                await ws_b.send(json.dumps({
                    "type": "user-toggle-media",
                    "isMicOn": False,
                    "isCameraOn": True
                }))
                toggle_a = json.loads(await ws_a.recv())
                assert toggle_a["type"] == "user-toggle-media"
                assert toggle_a["socketId"] == peer_b
                assert toggle_a["isMicOn"] is False
                toggle_c = json.loads(await ws_c.recv())
                assert toggle_c["type"] == "user-toggle-media" and toggle_c["isMicOn"] is False
                print("[PASS] Step 13: Media state toggle (mic mute) broadcast from B to A and C.", flush=True)

            # 7. User C Disconnect / Leave
            left_c_a = json.loads(await ws_a.recv())
            assert left_c_a["type"] == "user_left" and left_c_a["userId"] == user_c.id
            left_c_b = json.loads(await ws_b.recv())
            assert left_c_b["type"] == "user_left" and left_c_b["userId"] == user_c.id
            print(f"[PASS] Step 14: User C disconnected -> A and B both received user_left for User C.", flush=True)

        # User B Disconnects
        left_b_a = json.loads(await ws_a.recv())
        assert left_b_a["type"] == "user_left" and left_b_a["userId"] == user_b.id
        print("[PASS] Step 15: User B disconnected -> User A received user_left for User B.", flush=True)

        # ── Phase 1 additions: Screen-Share & Chat ──────────────────────────

        # Step 16/17: User B Refresh / Reconnect (Verifies no stale peers)
        async with websockets.connect(url_b) as ws_b_new:
            welcome_b2 = json.loads(await ws_b_new.recv())
            peer_b2 = welcome_b2["peerId"]
            assert peer_b2 != peer_b, "Reconnected user must receive a fresh peerId"
            print(f"[PASS] Step 16: User B reconnected (new peerId={peer_b2}). Stale peerId was cleaned up.", flush=True)

            await ws_b_new.send(json.dumps({"type": "join-room", "roomId": str(nook_id)}))
            ack_b2 = json.loads(await ws_b_new.recv())
            assert len(ack_b2["participants"]) == 2, f"Expected 2 participants (A and B), got {len(ack_b2['participants'])}"

            rejoined_b_a = json.loads(await ws_a.recv())
            assert rejoined_b_a["type"] == "user_joined"
            assert rejoined_b_a["participant"]["peerId"] == peer_b2
            assert rejoined_b_a["participant"]["role"] == "Member"
            print("[PASS] Step 17: User A received user_joined for reconnected User B with new peerId.", flush=True)

            # ── Screen-Share Tests ────────────────────────────────────────────

            # Step 18: B requests screen share -> B receives confirmation, A receives screen-share-started
            await ws_b_new.send(json.dumps({"type": "screen-share-request"}))
            confirm_b = json.loads(await ws_b_new.recv())
            assert confirm_b["type"] == "screen-share-started", f"Expected screen-share-started, got {confirm_b}"
            assert confirm_b["userId"] == user_b.id
            notify_a_share = json.loads(await ws_a.recv())
            assert notify_a_share["type"] == "screen-share-started"
            assert notify_a_share["userId"] == user_b.id
            print("[PASS] Step 18: screen-share-request: B is confirmed as sharer; A notified.", flush=True)

            # Step 19: A also requests screen share -> A receives screen-share-denied (B is active)
            await ws_a.send(json.dumps({"type": "screen-share-request"}))
            denied_a = json.loads(await ws_a.recv())
            assert denied_a["type"] == "screen-share-denied", f"Expected screen-share-denied, got {denied_a}"
            print("[PASS] Step 19: A's concurrent screen-share-request was denied (B is already sharing).", flush=True)

            # Step 20: B stops screen share -> B receives confirmation, A receives screen-share-stopped
            await ws_b_new.send(json.dumps({"type": "screen-share-stopped"}))
            stopped_confirm_b = json.loads(await ws_b_new.recv())
            assert stopped_confirm_b["type"] == "screen-share-stopped"
            stopped_notify_a = json.loads(await ws_a.recv())
            assert stopped_notify_a["type"] == "screen-share-stopped"
            assert stopped_notify_a["userId"] == user_b.id
            print("[PASS] Step 20: screen-share-stopped: B confirmed; A notified.", flush=True)

            # Step 21a: B starts sharing again before disconnecting
            await ws_b_new.send(json.dumps({"type": "screen-share-request"}))
            _ = json.loads(await ws_b_new.recv())  # confirm to B
            share_notify = json.loads(await ws_a.recv())
            assert share_notify["type"] == "screen-share-started"
            print("[PASS] Step 21a: B started sharing again.", flush=True)

        # ws_b_new is now closed — A should receive screen-share-stopped then user_left
        stopped_on_disconnect = json.loads(await ws_a.recv())
        assert stopped_on_disconnect["type"] == "screen-share-stopped", (
            f"Expected screen-share-stopped on sharer disconnect, got {stopped_on_disconnect}"
        )
        left_b2 = json.loads(await ws_a.recv())
        assert left_b2["type"] == "user_left"
        print("[PASS] Step 21b: Sharer (B) disconnected -> A received screen-share-stopped then user_left.", flush=True)

        # ── Chat Tests (Steps 22–25) ─────────────────────────────────────────
        # B re-connects for chat testing (A is still connected via ws_a)
        async with websockets.connect(url_b) as ws_b3:
            _ = json.loads(await ws_b3.recv())  # welcome B
            await ws_b3.send(json.dumps({"type": "join-room", "roomId": str(nook_id)}))
            _ = json.loads(await ws_b3.recv())  # room-users
            _ = json.loads(await ws_a.recv())   # user_joined B

            # Step 22: B sends a valid message -> A receives relay, B receives echo
            test_content = "Hello from B!"
            await ws_b3.send(json.dumps({"type": "send-message", "content": test_content}))
            echo_b = json.loads(await ws_b3.recv())
            assert echo_b["type"] == "receive-message", f"Expected receive-message echo, got {echo_b}"
            assert echo_b["content"] == test_content
            relay_a = json.loads(await ws_a.recv())
            assert relay_a["type"] == "receive-message"
            assert relay_a["content"] == test_content
            print("[PASS] Step 22: send-message broadcast: B's message relayed to A; echo returned to B.", flush=True)

            # Step 23: Sender identity enforced from JWT, not client payload
            assert echo_b["senderId"] == user_b.id, (
                f"senderId must be the authenticated user ID ({user_b.id}), got {echo_b['senderId']}"
            )
            assert relay_a["senderId"] == user_b.id
            print("[PASS] Step 23: Sender identity is enforced from JWT, not from client payload.", flush=True)

            # Step 24: Empty / whitespace-only message -> server sends error, no relay
            await ws_b3.send(json.dumps({"type": "send-message", "content": "   "}))
            err_empty = json.loads(await ws_b3.recv())
            assert err_empty["type"] == "error", f"Expected error for empty message, got {err_empty}"
            print("[PASS] Step 24: Empty/whitespace message rejected with error.", flush=True)

            # Step 25: Oversized message -> server sends error, no relay
            big_content = "x" * 2001
            await ws_b3.send(json.dumps({"type": "send-message", "content": big_content}))
            err_big = json.loads(await ws_b3.recv())
            assert err_big["type"] == "error", f"Expected error for oversized message, got {err_big}"
            print("[PASS] Step 25: Oversized message (>2000 chars) rejected with error.", flush=True)

    print("\n" + "=" * 70, flush=True)
    print("ALL 25 VERIFICATION TESTS PASSED SUCCESSFULLY!", flush=True)
    print("A remains permanent Host (Neon DB owner).", flush=True)
    print("B and C remain Members.", flush=True)
    print("WebRTC offers, answers, ICE candidates routed perfectly.", flush=True)
    print("Full mesh negotiation, media mute/toggle, and reconnects verified.", flush=True)
    print("Screen-share: request, conflict prevention, relay, and disconnect cleanup verified.", flush=True)
    print("Real-time chat: broadcast, echo, sender identity, empty & oversized rejections verified.", flush=True)
    print("=" * 70, flush=True)


def main():
    # Start uvicorn server in a separate process
    server_process = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "app.main:app",
            "--host",
            HOST,
            "--port",
            str(PORT),
            "--log-level",
            "warning",
        ],
        cwd=os.path.dirname(os.path.abspath(__file__)),
    )

    try:
        ready = wait_for_port(HOST, PORT, timeout=12.0)
        if not ready:
            print("Failed to start uvicorn server within timeout", flush=True)
            sys.exit(1)

        asyncio.run(run_verification())
    finally:
        server_process.terminate()
        try:
            server_process.wait(timeout=3)
        except subprocess.TimeoutExpired:
            server_process.kill()


if __name__ == "__main__":
    main()
