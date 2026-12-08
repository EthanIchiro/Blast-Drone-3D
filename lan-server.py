#!/usr/bin/env python3
"""
BLAST DRONE: Explosive Defense 3D (v2.0) — Zero-Dependency LAN Server
- Serves the game over HTTP (port 8765)
- Runs a WebSocket LAN relay (port 8766)
- Runs UDP LAN Auto-Discovery (port 8767) so players see a clickable list of named LAN servers!
"""
import base64
import hashlib
import http.server
import json
import os
import socket
import socketserver
import struct
import threading
import time

HTTP_PORT = 8765
WS_PORT = 8766
DISCOVERY_PORT = 8767
GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"

clients = {}          # cid -> conn
client_rooms = {}     # cid -> room info dict (for hosts connected to this server)
discovered = {}       # key (wsUrl) -> { serverName, hostName, ip, wsUrl, httpUrl, planet, wave, players, lastSeen }
lock = threading.Lock()


def get_lan_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


LAN_IP = get_lan_ip()


def ws_encode_text(msg: str) -> bytes:
    data = msg.encode("utf-8")
    length = len(data)
    if length < 126:
        header = struct.pack("!BB", 0x81, length)
    elif length < 65536:
        header = struct.pack("!BBH", 0x81, 126, length)
    else:
        header = struct.pack("!BBQ", 0x81, 127, length)
    return header + data


def recv_exact(conn, n):
    buf = bytearray()
    while len(buf) < n:
        chunk = conn.recv(n - len(buf))
        if not chunk:
            return None
        buf.extend(chunk)
    return bytes(buf)


def ws_read_frame(conn):
    hdr = recv_exact(conn, 2)
    if not hdr:
        return None
    opcode = hdr[0] & 0x0F
    if opcode == 0x8:  # Close
        return None
    masked = (hdr[1] & 0x80) != 0
    length = hdr[1] & 0x7F
    if length == 126:
        ext = recv_exact(conn, 2)
        if not ext:
            return None
        length = struct.unpack("!H", ext)[0]
    elif length == 127:
        ext = recv_exact(conn, 8)
        if not ext:
            return None
        length = struct.unpack("!Q", ext)[0]
    mask = recv_exact(conn, 4) if masked else None
    payload = recv_exact(conn, length)
    if payload is None:
        return None
    if masked and mask:
        payload = bytes(b ^ mask[i % 4] for i, b in enumerate(payload))
    if opcode == 0x9:  # Ping -> Pong
        try:
            conn.sendall(struct.pack("!BB", 0x8A, 0))
        except Exception:
            pass
        return ""
    if opcode == 0x1:  # Text
        return payload.decode("utf-8", errors="replace")
    return ""


def broadcast(raw_text, sender_id=None):
    frame = ws_encode_text(raw_text)
    dead = []
    with lock:
        for cid, conn in list(clients.items()):
            if cid == sender_id:
                continue
            try:
                conn.sendall(frame)
            except Exception:
                dead.append(cid)
        for cid in dead:
            clients.pop(cid, None)
            client_rooms.pop(cid, None)


def handle_ws_client(conn, addr):
    cid = f"{addr[0]}:{addr[1]}"
    try:
        req = b""
        while b"\r\n\r\n" not in req and len(req) < 8192:
            chunk = conn.recv(1024)
            if not chunk:
                return
            req += chunk
        headers = {}
        for line in req.decode("utf-8", errors="ignore").split("\r\n")[1:]:
            if ":" in line:
                k, v = line.split(":", 1)
                headers[k.strip().lower()] = v.strip()
        key = headers.get("sec-websocket-key")
        if not key:
            return
        accept = base64.b64encode(hashlib.sha1((key + GUID).encode()).digest()).decode()
        handshake = (
            "HTTP/1.1 101 Switching Protocols\r\n"
            "Upgrade: websocket\r\n"
            "Connection: Upgrade\r\n"
            f"Sec-WebSocket-Accept: {accept}\r\n\r\n"
        )
        conn.sendall(handshake.encode())

        with lock:
            clients[cid] = conn
        print(f"[LAN] Player connected: {cid} ({len(clients)} total)")

        while True:
            msg = ws_read_frame(conn)
            if msg is None:
                break
            if msg:
                # Inspect room registration messages so LAN discovery advertises server name
                try:
                    parsed = json.loads(msg)
                    mtype = parsed.get("type")
                    if mtype == "register_room":
                        with lock:
                            client_rooms[cid] = {
                                "serverName": str(parsed.get("serverName") or "Blast Drone LAN Server")[:36],
                                "hostName": str(parsed.get("hostName") or parsed.get("name") or "Host")[:20],
                                "planet": str(parsed.get("planet") or "Terra Nova")[:24],
                                "wave": int(parsed.get("wave") or 1),
                                "ip": LAN_IP,
                                "wsUrl": f"ws://{LAN_IP}:{WS_PORT}",
                                "httpUrl": f"http://{LAN_IP}:{HTTP_PORT}",
                                "players": max(1, len(clients)),
                                "lastSeen": time.time(),
                            }
                        continue
                    elif mtype == "unregister_room":
                        with lock:
                            client_rooms.pop(cid, None)
                        continue
                except Exception:
                    pass
                broadcast(msg, sender_id=cid)
    except Exception:
        pass
    finally:
        with lock:
            clients.pop(cid, None)
            client_rooms.pop(cid, None)
        try:
            conn.close()
        except Exception:
            pass
        broadcast(json.dumps({"type": "peer_disconnect", "cid": cid}))
        print(f"[LAN] Player disconnected: {cid}")


def run_ws_server():
    srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    srv.bind(("0.0.0.0", WS_PORT))
    srv.listen(16)
    while True:
        conn, addr = srv.accept()
        threading.Thread(target=handle_ws_client, args=(conn, addr), daemon=True).start()


def run_udp_broadcaster():
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
    while True:
        try:
            with lock:
                rooms = list(client_rooms.values())
                player_count = len(clients)
            for room in rooms:
                room["players"] = max(1, player_count)
                room["lastSeen"] = time.time()
                pkt = json.dumps({"magic": "BLAST_DRONE_LAN_V2", **room}).encode("utf-8")
                sock.sendto(pkt, ("255.255.255.255", DISCOVERY_PORT))
        except Exception:
            pass
        time.sleep(2.0)


def run_udp_listener():
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    try:
        sock.bind(("", DISCOVERY_PORT))
    except Exception:
        return
    while True:
        try:
            data, addr = sock.recvfrom(4096)
            msg = json.loads(data.decode("utf-8", errors="ignore"))
            if msg.get("magic") != "BLAST_DRONE_LAN_V2":
                continue
            ws_url = msg.get("wsUrl") or f"ws://{addr[0]}:{WS_PORT}"
            with lock:
                discovered[ws_url] = {
                    "serverName": msg.get("serverName", "Blast Drone LAN Server"),
                    "hostName": msg.get("hostName", "Host"),
                    "ip": msg.get("ip", addr[0]),
                    "wsUrl": ws_url,
                    "httpUrl": msg.get("httpUrl", f"http://{addr[0]}:{HTTP_PORT}"),
                    "planet": msg.get("planet", "Terra Nova"),
                    "wave": msg.get("wave", 1),
                    "players": msg.get("players", 1),
                    "lastSeen": time.time(),
                }
        except Exception:
            pass


def get_active_servers():
    now = time.time()
    merged = {}
    with lock:
        # Remove stale UDP servers (> 7s since last beacon)
        for k in list(discovered.keys()):
            if now - discovered[k].get("lastSeen", 0) > 7.5:
                discovered.pop(k, None)
        for k, v in discovered.items():
            merged[k] = dict(v)
        for r in client_rooms.values():
            r_copy = dict(r)
            r_copy["players"] = max(1, len(clients))
            merged[r_copy["wsUrl"]] = r_copy
    return list(merged.values())


class LanHttpHandler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.split("?")[0] == "/api/lan-servers":
            body = json.dumps({"servers": get_active_servers(), "localIp": LAN_IP, "wsPort": WS_PORT}).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()

    def log_message(self, format, *args):
        pass


if __name__ == "__main__":
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    threading.Thread(target=run_ws_server, daemon=True).start()
    threading.Thread(target=run_udp_broadcaster, daemon=True).start()
    threading.Thread(target=run_udp_listener, daemon=True).start()
    print("=" * 64)
    print("  BLAST DRONE: Explosive Defense 3D (v2.0) — LAN Server")
    print("=" * 64)
    print(f"  Play on THIS PC:      http://localhost:{HTTP_PORT}")
    print(f"  Friends on your LAN:  http://{LAN_IP}:{HTTP_PORT}")
    print(f"  LAN WebSocket Relay:  ws://{LAN_IP}:{WS_PORT}")
    print(f"  LAN Auto-Discovery:   UDP Broadcast on port {DISCOVERY_PORT}")
    print("=" * 64)
    print("  1. Click '🌐 LAN Multiplayer', pick a Server Name, & Host!")
    print("  2. Friends open the LAN Server List and click Join!")
    print("  Press Ctrl+C to stop the server.")
    with socketserver.ThreadingTCPServer(("0.0.0.0", HTTP_PORT), LanHttpHandler) as httpd:
        httpd.serve_forever()
