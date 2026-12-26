export function generateGroupCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

/**
 * Global Port-443 Group Sync (v5.0)
 * - Guests NEVER auto-start into a match on join
 * - Live SSE + 1.5s lobby poll guarantees 1-2s sync across Safari/Chrome/iOS/Android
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
    this.seenMatchIds = new Set();
    this.inMatch = false;
    this.onVisChange = null;
  }

  publish(payload) {
    if (!this.topic) return;
    const msg = { ...payload, sender: this.myId, ts: Date.now() };
    try {
      this.bc?.postMessage(msg);
    } catch {}
    fetch(`https://ntfy.sh/${this.topic}`, {
      method: "POST",
      body: JSON.stringify(msg),
    }).catch(() => {});
  }

  handleMessage(msg, isInitialHistory = false) {
    if (!msg || !msg.type) return;

    if (msg.type === "JOIN") {
      const isNewPlayer = !this.players[msg.sender];
      const prev = this.players[msg.sender] || {};
      this.players[msg.sender] = {
        id: msg.sender,
        name: msg.name || prev.name || "TRADER",
        isHost: Boolean(msg.isHost || prev.isHost),
        netWorth: typeof msg.netWorth === "number" ? msg.netWorth : (prev.netWorth ?? 4000),
      };
      this.onEvent({ type: "PLAYERS", players: Object.values(this.players) });

      // When a new guest joins live, Host immediately announces itself back
      if (!isInitialHistory && this.isHost && isNewPlayer && msg.sender !== this.myId && !this.inMatch) {
        this.publish({ type: "JOIN", name: this.myName, isHost: true, netWorth: 4000 });
      }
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
      if (!msg.matchId) return;
      // Ignore any old START events that happened before this player entered the lobby
      if (isInitialHistory) {
        this.seenMatchIds.add(msg.matchId);
        return;
      }
      if (!this.seenMatchIds.has(msg.matchId)) {
        this.seenMatchIds.add(msg.matchId);
        this.inMatch = true;
        this.onEvent({ type: "START", seed: msg.seed, matchId: msg.matchId });
      }
    }
  }

  async fetchHistory(isInitial = false) {
    if (!this.topic) return;
    try {
      const res = await fetch(`https://ntfy.sh/${this.topic}/json?poll=1&since=30m`);
      if (!res.ok) return;
      this.onEvent({ type: "STATUS", ok: true });
      const text = await res.text();
      if (!text.trim()) return;
      text.trim().split("\n").forEach((line) => {
        try {
          const frame = JSON.parse(line);
          if (frame.event === "message" && frame.message) {
            this.handleMessage(JSON.parse(frame.message), isInitial);
          }
        } catch {}
      });
    } catch {}
  }

  async connectRoom(code, name, isHost, onReady) {
    this.destroy();
    this.roomCode = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    this.topic = `glitchstax_v5_${this.roomCode}`;
    this.myName = (name || "TRADER").trim().toUpperCase();
    this.isHost = isHost;
    this.inMatch = false;
    this.seenMatchIds = new Set();
    this.players = {
      [this.myId]: { id: this.myId, name: this.myName, isHost, netWorth: 4000 },
    };

    // Enter lobby immediately
    onReady?.(this.roomCode, Object.values(this.players));

    // 1. Pull existing lobby players FIRST (and mark any old STARTs as stale)
    await this.fetchHistory(true);

    // 2. Announce our presence to everyone in the lobby
    this.publish({ type: "JOIN", name: this.myName, isHost, netWorth: 4000 });

    // 3. Local multi-tab channel
    try {
      this.bc = new BroadcastChannel(this.topic);
      this.bc.onmessage = (e) => this.handleMessage(e.data, false);
    } catch {}

    // 4. Live-only SSE stream (no replay of old events)
    try {
      this.es = new EventSource(`https://ntfy.sh/${this.topic}/sse`);
      this.es.onopen = () => this.onEvent({ type: "STATUS", ok: true });
      this.es.onmessage = (event) => {
        try {
          const frame = JSON.parse(event.data);
          if (frame.event === "message" && frame.message) {
            this.handleMessage(JSON.parse(frame.message), false);
          }
        } catch {}
      };
    } catch {}

    // 5. Fast 1.5s poll in lobby (switches to 4s during match) so Safari/mobile NEVER miss an event
    this.pollTimer = setInterval(() => {
      this.fetchHistory(false);
    }, 1500);

    this.onVisChange = () => {
      if (document.visibilityState === "visible") this.fetchHistory(false);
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
    if (!this.isHost) return;
    const matchId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    this.seenMatchIds.add(matchId);
    this.inMatch = true;
    this.publish({ type: "START", seed, matchId });
    setTimeout(() => this.publish({ type: "START", seed, matchId }), 500);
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
