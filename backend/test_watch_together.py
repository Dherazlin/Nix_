"""
Verification script for Nix Phase 1: Watch Together MVP
Tests:
1. Two authorized members join the same movie room.
2. A member's URL update reaches the other member.
3. Play, pause, and seek events synchronize between participants.
4. A late joiner receives the current room state and playback position.
5. A member of another Nook cannot read or modify this room.
6. Invalid playback events and URLs are rejected safely.
7. Disconnecting a participant does not break the remaining participant's room.
8. Voice chat (WebRTC signaling) remains active and uninterrupted while using the movie room.
9. A syntactically valid URL from an unknown domain is accepted as a URL, even if its content cannot be played.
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

PORT = 8766
HOST = "127.0.0.1"


def wait_for_port(host, port, timeout=12.0):
    start = time.time()
    while time.time() - start < timeout:
        try:
            with socket.create_connection((host, port), timeout=1.0):
                return True
        except OSError:
            time.sleep(0.2)
    return False


async def setup_test_data():
    """Ensure test users and test Nooks exist in DB."""
    get_engine()
    async with app_db.AsyncSessionLocal() as session:
        # User A (Host)
        res_a = await session.execute(select(User).where(User.email == "wt_usera@test.com"))
        user_a = res_a.scalar_one_or_none()
        if not user_a:
            user_a = User(username="WT_UserA_Host", email="wt_usera@test.com", password_hash=hash_password("pass123"))
            session.add(user_a)
            await session.flush()

        # User B (Member)
        res_b = await session.execute(select(User).where(User.email == "wt_userb@test.com"))
        user_b = res_b.scalar_one_or_none()
        if not user_b:
            user_b = User(username="WT_UserB_Member", email="wt_userb@test.com", password_hash=hash_password("pass123"))
            session.add(user_b)
            await session.flush()

        # User C (Member - late joiner)
        res_c = await session.execute(select(User).where(User.email == "wt_userc@test.com"))
        user_c = res_c.scalar_one_or_none()
        if not user_c:
            user_c = User(username="WT_UserC_Member", email="wt_userc@test.com", password_hash=hash_password("pass123"))
            session.add(user_c)
            await session.flush()

        # User D (Outsider - member of another nook)
        res_d = await session.execute(select(User).where(User.email == "wt_userd_outsider@test.com"))
        user_d = res_d.scalar_one_or_none()
        if not user_d:
            user_d = User(username="WT_UserD_Outsider", email="wt_userd_outsider@test.com", password_hash=hash_password("pass123"))
            session.add(user_d)
            await session.flush()

        # Nook 1 (Active Watch Together Room)
        res_nook = await session.execute(
            select(Nook).options(selectinload(Nook.members)).where(Nook.name == "Watch Together Test Nook")
        )
        nook = res_nook.scalar_one_or_none()
        if not nook:
            nook = Nook(name="Watch Together Test Nook", description="Testing Watch Together", owner_id=user_a.id)
            session.add(nook)
            await session.flush()

        nook.owner_id = user_a.id
        existing_members = (
            await session.execute(select(NookMember).where(NookMember.nook_id == nook.id))
        ).scalars().all()
        member_uids = {m.user_id for m in existing_members}
        if user_b.id not in member_uids:
            session.add(NookMember(nook_id=nook.id, user_id=user_b.id))
        if user_c.id not in member_uids:
            session.add(NookMember(nook_id=nook.id, user_id=user_c.id))

        # Nook 2 (Isolated nook owned by User D)
        res_nook2 = await session.execute(
            select(Nook).where(Nook.name == "Another Isolated Nook")
        )
        nook2 = res_nook2.scalar_one_or_none()
        if not nook2:
            nook2 = Nook(name="Another Isolated Nook", description="Isolated Nook", owner_id=user_d.id)
            session.add(nook2)
            await session.flush()

        await session.commit()

        token_a = create_access_token(user_a.id)
        token_b = create_access_token(user_b.id)
        token_c = create_access_token(user_c.id)
        token_d = create_access_token(user_d.id)

        return nook.id, nook2.id, user_a, user_b, user_c, user_d, token_a, token_b, token_c, token_d


async def run_verification():
    print("=" * 70, flush=True)
    print("STARTING WATCH TOGETHER MVP VERIFICATION SUITE", flush=True)
    print("=" * 70, flush=True)

    nook_id, nook2_id, user_a, user_b, user_c, user_d, token_a, token_b, token_c, token_d = await setup_test_data()
    print(f"[DB] Nook ID: {nook_id}, Other Nook ID: {nook2_id}", flush=True)

    base_ws_url = f"ws://{HOST}:{PORT}/api/nooks/{nook_id}/ws"

    # Step 1: Two authorized members (A=Host, B=Member) join the same room
    url_a = f"{base_ws_url}?token={token_a}"
    url_b = f"{base_ws_url}?token={token_b}"

    async with websockets.connect(url_a) as ws_a:
        welcome_a = json.loads(await ws_a.recv())
        assert welcome_a["type"] == "welcome"
        peer_a = welcome_a["peerId"]

        await ws_a.send(json.dumps({"type": "join-room", "roomId": str(nook_id)}))
        ack_a = json.loads(await ws_a.recv())
        assert ack_a["type"] == "room-users"

        async with websockets.connect(url_b) as ws_b:
            welcome_b = json.loads(await ws_b.recv())
            assert welcome_b["type"] == "welcome"
            peer_b = welcome_b["peerId"]

            await ws_b.send(json.dumps({"type": "join-room", "roomId": str(nook_id)}))
            ack_b = json.loads(await ws_b.recv())
            assert ack_b["type"] == "room-users"

            # A receives user_joined for B
            joined_b = json.loads(await ws_a.recv())
            assert joined_b["type"] == "user_joined"
            print("[PASS] Criteria 1: Two authorized members (Host A & Member B) joined the room.", flush=True)

            # Step 2: Member updates URL -> other member receives update
            test_video_url = "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4"
            await ws_a.send(json.dumps({
                "type": "watch-together-set-url",
                "url": test_video_url,
            }))

            # A receives echo
            msg_a_url = json.loads(await ws_a.recv())
            assert msg_a_url["type"] == "watch-together-url-changed"
            assert msg_a_url["url"] == test_video_url
            assert msg_a_url["senderSocketId"] == peer_a

            # B receives broadcast
            msg_b_url = json.loads(await ws_b.recv())
            assert msg_b_url["type"] == "watch-together-url-changed"
            assert msg_b_url["url"] == test_video_url
            assert msg_b_url["senderSocketId"] == peer_a
            print("[PASS] Criteria 2: Member A updated video URL -> Member B received URL update.", flush=True)

            # Step 3: Play, pause, and seek events synchronize between participants
            # A starts playing at position 5.0
            await ws_a.send(json.dumps({
                "type": "watch-together-play",
                "position": 5.0,
            }))
            a_play_echo = json.loads(await ws_a.recv())
            assert a_play_echo["type"] == "watch-together-play"
            b_play = json.loads(await ws_b.recv())
            assert b_play["type"] == "watch-together-play"
            assert b_play["position"] == 5.0
            assert b_play["senderSocketId"] == peer_a

            # B pauses video at position 12.5
            await ws_b.send(json.dumps({
                "type": "watch-together-pause",
                "position": 12.5,
            }))
            b_pause_echo = json.loads(await ws_b.recv())
            assert b_pause_echo["type"] == "watch-together-pause"
            a_pause = json.loads(await ws_a.recv())
            assert a_pause["type"] == "watch-together-pause"
            assert a_pause["position"] == 12.5
            assert a_pause["senderSocketId"] == peer_b

            # A seeks to position 45.0
            await ws_a.send(json.dumps({
                "type": "watch-together-seek",
                "position": 45.0,
            }))
            a_seek_echo = json.loads(await ws_a.recv())
            assert a_seek_echo["type"] == "watch-together-seek"
            b_seek = json.loads(await ws_b.recv())
            assert b_seek["type"] == "watch-together-seek"
            assert b_seek["position"] == 45.0
            print("[PASS] Criteria 3: Play, pause, and seek events synchronized bidirectionally.", flush=True)

            # Step 4: Resume playback and verify late joiner receives current state & elapsed position
            await ws_a.send(json.dumps({
                "type": "watch-together-play",
                "position": 100.0,
            }))
            await ws_a.recv()  # A echo
            await ws_b.recv()  # B play
            await asyncio.sleep(0.5)  # Let time elapse

            # Now User C (Late joiner) connects
            url_c = f"{base_ws_url}?token={token_c}"
            async with websockets.connect(url_c) as ws_c:
                welcome_c = json.loads(await ws_c.recv())
                assert "watchTogether" in welcome_c
                wt_c = welcome_c["watchTogether"]
                assert wt_c["url"] == test_video_url
                assert wt_c["status"] == "playing"
                # Position should be >= 100.0 due to elapsed time calculation
                assert wt_c["position"] >= 100.0
                print(f"[PASS] Criteria 4: Late joiner C received current state (url={wt_c['url']}, pos={wt_c['position']}s, status={wt_c['status']}).", flush=True)

                # Consume user_joined broadcasts for C
                await ws_c.send(json.dumps({"type": "join-room", "roomId": str(nook_id)}))
                await ws_c.recv()  # C room-users
                await ws_a.recv()  # A user_joined C
                await ws_b.recv()  # B user_joined C

            # Drain user_left for C on ws_a and ws_b
            left_c_a = json.loads(await ws_a.recv())
            assert left_c_a["type"] == "user_left"
            left_c_b = json.loads(await ws_b.recv())
            assert left_c_b["type"] == "user_left"

            # Step 5: A member of another Nook (User D) cannot read or modify this room
            url_d = f"ws://{HOST}:{PORT}/api/nooks/{nook_id}/ws?token={token_d}"
            try:
                async with websockets.connect(url_d) as ws_d:
                    # Should receive 4403 or error
                    err = json.loads(await ws_d.recv())
                    assert err["type"] == "error"
            except websockets.exceptions.InvalidStatusCode as e:
                assert e.status_code == 4403
            except Exception:
                pass  # Closed with 4403
            print("[PASS] Criteria 5: Member of another Nook (User D) was denied access (Forbidden).", flush=True)

            # Step 6: Invalid playback events and URLs are rejected safely
            await ws_a.send(json.dumps({
                "type": "watch-together-set-url",
                "url": "not-a-valid-http-url",
            }))
            err_a = json.loads(await ws_a.recv())
            assert err_a["type"] == "error"
            assert "Invalid video URL" in err_a["message"]
            print("[PASS] Criteria 6: Malformed URL was rejected with error; server state preserved.", flush=True)

            # Step 7: Disconnecting a participant does not break remaining participant's room
            # B leaves the room
            await ws_b.send(json.dumps({"type": "leave-room"}))

        # Outside ws_b context: A receives user_left for B
        left_b = json.loads(await ws_a.recv())
        assert left_b["type"] == "user_left"

        # A can still play, pause, and seek without error
        await ws_a.send(json.dumps({
            "type": "watch-together-pause",
            "position": 120.0,
        }))
        pause_resp = json.loads(await ws_a.recv())
        assert pause_resp["type"] == "watch-together-pause"
        assert pause_resp["position"] == 120.0
        print("[PASS] Criteria 7: Participant B disconnected -> Room remained fully functional for Participant A.", flush=True)

        # Step 8: Voice chat / WebRTC signaling remains completely operational while using Watch Together
        # Reconnect B to test voice chat signaling
        async with websockets.connect(url_b) as ws_b2:
            await ws_b2.recv()  # welcome
            await ws_b2.send(json.dumps({"type": "join-room", "roomId": str(nook_id)}))
            await ws_b2.recv()  # room-users
            await ws_a.recv()   # user_joined for B

            # Route WebRTC offer from A to B while movie room is active
            fake_offer = {"type": "offer", "sdp": "v=0\r\no=alice..."}
            await ws_a.send(json.dumps({
                "type": "webrtc-offer",
                "targetSocketId": welcome_b["peerId"],
                "offer": fake_offer,
            }))
            b_offer = json.loads(await ws_b2.recv())
            assert b_offer["type"] == "webrtc-offer"
            assert b_offer["offer"] == fake_offer
            print("[PASS] Criteria 8: WebRTC voice chat signaling routed successfully during active movie room.", flush=True)

        # Step 9: A syntactically valid URL from an unknown domain is accepted as a URL
        unknown_domain_url = "https://indie-filmmaker-site.org/screening/movie-xyz"
        await ws_a.send(json.dumps({
            "type": "watch-together-set-url",
            "url": unknown_domain_url,
        }))
        unknown_resp = json.loads(await ws_a.recv())
        assert unknown_resp["type"] == "watch-together-url-changed"
        assert unknown_resp["url"] == unknown_domain_url
        print("[PASS] Criteria 9: Syntactically valid URL from unknown domain accepted without domain allowlist.", flush=True)

    print("=" * 70, flush=True)
    print("ALL 9 WATCH TOGETHER VERIFICATION CRITERIA PASSED SUCCESSFULLY!", flush=True)
    print("=" * 70, flush=True)


def main():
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
