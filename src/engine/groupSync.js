import { Peer } from "peerjs";

export function generateGroupCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

/**
 * Vercel-Ready Zero-Config Group Multiplayer using PeerJS (WebRTC).
 * Works across different devices/networks on Vercel with NO backend or API keys.
 */
export class GroupSync {
  constructor(onEvent) {
    this.onEvent = onEvent;
    this.peer = null;
    this.conns = new Map(); // host tracks all guest connections
    this.hostConn = null;   // guest tracks connection to host
    this.isHost = false;
    this.roomCode = "";
    this.myName = "ANON";
    this.players = {};      // { id: { name, netWorth, isHost } }
  }

  createRoom(name, onReady, onError) {
    this.isHost = true;
    this.myName = name || "HOST_01";
    this.roomCode = generateGroupCode();
    const peerId = `glitch-stax-${this.roomCode}`;

    this.peer = new Peer(peerId);
    this.peer.on("open", (id) => {
      this.players[id] = { id, name: this.myName, netWorth: 4000, isHost: true };
      onReady(this.roomCode, Object.values(this.players));
    });

    this.peer.on("connection", (conn) => {
      conn.on("open", () => {
        this.conns.set(conn.peer, conn);
      });
      conn.on("data", (msg) => {
        if (msg.type === "JOIN") {
          this.players[conn.peer] = { id: conn.peer, name: msg.name, netWorth: 4000, isHost: false };
          this.broadcast({ type: "PLAYERS", players: Object.values(this.players) });
          this.onEvent({ type: "PLAYERS", players: Object.values(this.players) });
        } else if (msg.type === "NET_WORTH") {
          if (this.players[conn.peer]) {
            this.players[conn.peer].netWorth = msg.netWorth;
            this.broadcast({ type: "PLAYERS", players: Object.values(this.players) });
            this.onEvent({ type: "PLAYERS", players: Object.values(this.players) });
          }
        } else if (msg.type === "SABOTAGE") {
          // Relay sabotage to target or all other players
          this.broadcast(msg, conn.peer);
          this.onEvent(msg);
        }
      });
      conn.on("close", () => {
        this.conns.delete(conn.peer);
        delete this.players[conn.peer];
        this.broadcast({ type: "PLAYERS", players: Object.values(this.players) });
        this.onEvent({ type: "PLAYERS", players: Object.values(this.players) });
      });
    });

    this.peer.on("error", (err) => onError?.(err.message || "Connection error"));
  }

  joinRoom(code, name, onConnected, onError) {
    this.isHost = false;
    this.myName = name || "TRADER";
    this.roomCode = code.trim().toUpperCase();
    const hostPeerId = `glitch-stax-${this.roomCode}`;

    this.peer = new Peer();
    this.peer.on("open", () => {
      const conn = this.peer.connect(hostPeerId, { reliable: true });
      this.hostConn = conn;
      conn.on("open", () => {
        conn.send({ type: "JOIN", name: this.myName });
        onConnected(this.roomCode);
      });
      conn.on("data", (msg) => this.onEvent(msg));
      conn.on("error", (err) => onError?.(err.message || "Failed to join room"));
    });

    this.peer.on("error", (err) => onError?.(err.message || "Room not found"));
  }

  broadcast(msg, excludeId = null) {
    this.conns.forEach((conn, id) => {
      if (id !== excludeId && conn.open) conn.send(msg);
    });
  }

  startMatch(seed) {
    if (!this.isHost) return;
    this.broadcast({ type: "START", seed });
  }

  sendNetWorth(netWorth) {
    if (this.isHost && this.peer?.id) {
      if (this.players[this.peer.id]) this.players[this.peer.id].netWorth = netWorth;
      const list = Object.values(this.players);
      this.broadcast({ type: "PLAYERS", players: list });
      this.onEvent({ type: "PLAYERS", players: list });
    } else if (this.hostConn?.open) {
      this.hostConn.send({ type: "NET_WORTH", netWorth });
    }
  }

  sendSabotage(attackId) {
    const msg = { type: "SABOTAGE", attackId, from: this.myName };
    if (this.isHost) this.broadcast(msg);
    else if (this.hostConn?.open) this.hostConn.send(msg);
  }

  destroy() {
    this.conns.forEach((c) => c.close());
    if (this.hostConn) this.hostConn.close();
    if (this.peer) this.peer.destroy();
  }
}
