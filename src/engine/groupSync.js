export function generateGroupCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

/**
 * Global Zero-Config Room Sync (HTTPS Port 443 SSE + Cached History + Local BroadcastChannel).
 * - Never blocks on NAT/firewalls (port 443 only)
 * - Never times out if Host switches apps (WhatsApp)
 * - Zero CORS preflight issues on Chrome, Safari, iOS, Android
 */
export class GroupSync {
  constructor(onEvent) {
    this.onEvent = onEvent;
    this.es = null;
    this.bc = null;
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

  publish(payload) {
    if (!this.topic) return;
    const msg = { ...payload, sender: this.myId, ts: Date.now() };

    // Instant local multi-tab sync
    try {
      this.bc?.postMessage(msg);
    } catch {}

    // Global HTTPS Port 443 publish (simple POST, no custom headers = zero CORS preflight)
    fetch(`https://ntfy.sh/${this.topic}`, {
      method: "POST",
      body: JSON.stringify(msg),
    }).catch(() => {});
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
      const res = await fetch(`https://ntfy.sh/${this.topic}/json?poll=1&since=2h`);
      if (!res.ok) return;
      this.onEvent({ type: "STATUS", ok: true });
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
    this.roomCode = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    this.topic = `glitchstax_v4_${this.roomCode}`;
    this.myName = (name || "TRADER").trim().toUpperCase();
    this.isHost = isHost;
    this.joinedAt = Date.now();
    this.inMatch = false;
    this.players = {
      [this.myId]: { id: this.myId, name: this.myName, isHost, netWorth: 4000 },
    };

    // Enter lobby immediately (never stuck on "Connecting...")
    onReady?.(this.roomCode, Object.values(this.players));

    // Same-browser tab channel
    try {
      this.bc = new BroadcastChannel(this.topic);
      this.bc.onmessage = (e) => this.handleMessage(e.data);
    } catch {}

    // Live SSE stream (auto-reconnects natively across mobile/desktop)
    try {
      this.es = new EventSource(`https://ntfy.sh/${this.topic}/sse?since=2h`);
      this.es.onopen = () => this.onEvent({ type: "STATUS", ok: true });
      this.es.onmessage = (event) => {
        try {
          const frame = JSON.parse(event.data);
          if (frame.event === "message" && frame.message) {
            this.handleMessage(JSON.parse(frame.message));
          }
        } catch {}
      };
    } catch {}

    // Pull existing room players + broadcast our join
    this.fetchHistory();
    this.publish({ type: "JOIN", name: this.myName, isHost, netWorth: 4000 });

    // Backup poll every 3.5s while waiting in lobby
    this.pollTimer = setInterval(() => {
      if (!this.inMatch) this.fetchHistory();
    }, 3500);

    // Re-sync the instant user returns from WhatsApp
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
    const clean = (newName || "TRADER").trim().toUpperCase();
    if (!clean) return;
    this.myName = clean;
    if (this.players[this.myId]) this.players[this.myId].name = clean;
    this.onEvent({ type: "PLAYERS", players: Object.values(this.players) });
    this.publish({ type: "JOIN", name: clean, isHost: this.isHost, netWorth: 4000 });
  }

  startMatch(seed) {
    const matchId = `m_${Date.now()}`;
    this.startedMatchId = matchId;
    this.inMatch = true;
    clearInterval(this.pollTimer);
    this.publish({ type: "START", seed, matchId });
  }

  sendNetWorth(netWorth) {
    const rounded = Math.round(netWorth);
    if (this.players[this.myId]) {
      this.players[this.myId].netWorth = rounded;
      this.onEvent({ type: "PLAYERS", players: Object.values(this.players) });
    }
    this.publish({ type: "NET_WORTH", name: this.myName, netWorth: rounded });
  }

  destroy() {
    clearInterval(this.pollTimer);
    if (this.onVisChange) {
      document.removeEventListener("visibilitychange", this.onVisChange);
      this.onVisChange = null;
    }
    if (this.bc) {
      this.bc.close();
      this.bc = null;
    }
    if (this.es) {
      this.es.close();
      this.es = null;
    }
  }
}
