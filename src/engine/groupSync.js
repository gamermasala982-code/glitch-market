export function generateGroupCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

/**
 * Zero-Config Global Room Sync (HTTPS Port 443 SSE + Cached History).
 * No WebRTC NAT blocks, no Host-offline timeouts, works on Vercel across any Wi-Fi/5G.
 */
export class GroupSync {
  constructor(onEvent) {
    this.onEvent = onEvent;
    this.es = null;
    this.pollTimer = null;
    this.roomCode = "";
    this.topic = "";
    this.myId = `p_${Math.random().toString(36).slice(2, 9)}`;
    this.myName = "TRADER";
    this.isHost = false;
    this.players = {};
    this.startedMatchId = null;
    this.joinedAt = Date.now();
    this.inMatch = false;
    this.onVisChange = null;
  }

  async publish(payload) {
    if (!this.topic) return;
    try {
      await fetch(`https://ntfy.sh/${this.topic}`, {
        method: "POST",
        body: JSON.stringify({ ...payload, sender: this.myId, ts: Date.now() }),
      });
    } catch {}
  }

  handleMessage(msg) {
    if (!msg || !msg.type) return;

    if (msg.type === "JOIN") {
      const prev = this.players[msg.sender] || {};
      this.players[msg.sender] = {
        id: msg.sender,
        name: msg.name || prev.name || "TRADER",
        isHost: Boolean(msg.isHost || prev.isHost),
        netWorth: typeof msg.netWorth === "number" ? msg.netWorth : (prev.netWorth ?? 4000),
      };
      this.onEvent({ type: "PLAYERS", players: Object.values(this.players) });
    } else if (msg.type === "NET_WORTH") {
      const prev = this.players[msg.sender] || {};
      this.players[msg.sender] = {
        id: msg.sender,
        name: msg.name || prev.name || "TRADER",
        isHost: Boolean(prev.isHost),
        netWorth: msg.netWorth,
      };
      this.onEvent({ type: "PLAYERS", players: Object.values(this.players) });
    } else if (msg.type === "START") {
      // Trigger start once per matchId (ignore stale starts older than 2 minutes before join)
      if (msg.matchId && msg.matchId !== this.startedMatchId && msg.ts > this.joinedAt - 120000) {
        this.startedMatchId = msg.matchId;
        this.inMatch = true;
        clearInterval(this.pollTimer);
        this.onEvent({ type: "START", seed: msg.seed, matchId: msg.matchId });
      }
    }
  }

  async fetchHistory() {
    if (!this.topic) return;
    try {
      const res = await fetch(`https://ntfy.sh/${this.topic}/json?poll=1&since=2h`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const text = await res.text();
      if (!text.trim()) return;
      text.trim().split("\n").forEach((line) => {
        try {
          const frame = JSON.parse(line);
          if (frame.event === "message" && frame.message) {
            this.handleMessage(JSON.parse(frame.message));
          }
        } catch {}
      });
    } catch {}
  }

  connectRoom(code, name, isHost, onReady) {
    this.destroy();
    this.roomCode = code.trim().toUpperCase();
    this.topic = `glitchstax_live_v3_${this.roomCode}`;
    this.myName = (name || "TRADER").trim().toUpperCase();
    this.isHost = isHost;
    this.joinedAt = Date.now();
    this.inMatch = false;
    this.players = {
      [this.myId]: { id: this.myId, name: this.myName, isHost, netWorth: 4000 },
    };

    // Immediately show self in lobby
    onReady?.(this.roomCode, Object.values(this.players));

    // Open persistent SSE stream (auto-reconnects natively on mobile/tab switch)
    this.es = new EventSource(`https://ntfy.sh/${this.topic}/sse?since=2h`);
    this.es.onmessage = (event) => {
      try {
        const frame = JSON.parse(event.data);
        if (frame.event === "message" && frame.message) {
          this.handleMessage(JSON.parse(frame.message));
        }
      } catch {}
    };

    // Instant history pull + announce presence
    this.fetchHistory();
    this.publish({ type: "JOIN", name: this.myName, isHost, netWorth: 4000 });

    // Light backup poll ONLY while waiting in lobby (cleared on match start)
    this.pollTimer = setInterval(() => {
      if (!this.inMatch) this.fetchHistory();
    }, 3000);

    // Re-sync immediately when returning from WhatsApp / background tab
    this.onVisChange = () => {
      if (document.visibilityState === "visible") this.fetchHistory();
    };
    document.addEventListener("visibilitychange", this.onVisChange);
  }

  createRoom(name, onReady) {
    const code = generateGroupCode();
    this.connectRoom(code, name, true, onReady);
  }

  joinRoom(code, name, onReady) {
    this.connectRoom(code, name, false, onReady);
  }

  updateName(newName) {
    this.myName = (newName || "TRADER").trim().toUpperCase();
    if (this.players[this.myId]) this.players[this.myId].name = this.myName;
    this.onEvent({ type: "PLAYERS", players: Object.values(this.players) });
    this.publish({ type: "JOIN", name: this.myName, isHost: this.isHost, netWorth: 4000 });
  }

  startMatch(seed) {
    const matchId = `m_${Date.now()}`;
    this.startedMatchId = matchId;
    this.inMatch = true;
    clearInterval(this.pollTimer);
    this.publish({ type: "START", seed, matchId });
  }

  sendNetWorth(netWorth) {
    if (this.players[this.myId]) {
      this.players[this.myId].netWorth = netWorth;
      this.onEvent({ type: "PLAYERS", players: Object.values(this.players) });
    }
    this.publish({ type: "NET_WORTH", name: this.myName, netWorth });
  }

  destroy() {
    clearInterval(this.pollTimer);
    if (this.onVisChange) {
      document.removeEventListener("visibilitychange", this.onVisChange);
      this.onVisChange = null;
    }
    if (this.es) {
      this.es.close();
      this.es = null;
    }
  }
}
