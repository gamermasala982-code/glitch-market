export function generateGroupCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

/**
 * Instant HTTPS/WebSocket Group Room Sync (Port 443).
 * Works across any Wi-Fi, 5G, phone, or laptop on Vercel with zero API keys.
 */
export class GroupSync {
  constructor(onEvent) {
    this.onEvent = onEvent;
    this.ws = null;
    this.roomCode = "";
    this.topic = "";
    this.myId = `p_${Math.random().toString(36).slice(2, 9)}`;
    this.myName = "TRADER";
    this.isHost = false;
    this.players = {};
    this.joinTimeout = null;
    this.connected = false;
  }

  publish(payload) {
    if (!this.topic) return;
    fetch(`https://ntfy.sh/${this.topic}`, {
      method: "POST",
      body: JSON.stringify({ ...payload, sender: this.myId }),
    }).catch(() => {});
  }

  connectSocket(code, onOpen, onError) {
    this.roomCode = code.trim().toUpperCase();
    this.topic = `glitch_stax_v2_${this.roomCode}`;
    this.ws = new WebSocket(`wss://ntfy.sh/${this.topic}/ws`);

    this.ws.onmessage = (event) => {
      try {
        const frame = JSON.parse(event.data);
        if (frame.event === "open") {
          onOpen?.();
          return;
        }
        if (frame.event !== "message" || !frame.message) return;
        const msg = JSON.parse(frame.message);
        if (msg.sender === this.myId) return;
        this.handleMessage(msg);
      } catch {}
    };

    this.ws.onerror = () => onError?.("Network error. Check your internet.");
  }

  handleMessage(msg) {
    if (this.isHost) {
      if (msg.type === "JOIN") {
        this.players[msg.sender] = {
          id: msg.sender,
          name: msg.name,
          netWorth: 4000,
          isHost: false,
        };
        const list = Object.values(this.players);
        this.publish({ type: "PLAYERS", players: list });
        this.onEvent({ type: "PLAYERS", players: list });
      } else if (msg.type === "NET_WORTH") {
        if (!this.players[msg.sender]) {
          this.players[msg.sender] = { id: msg.sender, name: msg.name || "RIVAL", netWorth: msg.netWorth, isHost: false };
        } else {
          this.players[msg.sender].netWorth = msg.netWorth;
        }
        const list = Object.values(this.players);
        this.publish({ type: "PLAYERS", players: list });
        this.onEvent({ type: "PLAYERS", players: list });
      }
    } else {
      if (msg.type === "PLAYERS") {
        if (!this.connected) {
          this.connected = true;
          clearTimeout(this.joinTimeout);
          this.onEvent({ type: "JOINED_OK", code: this.roomCode });
        }
        this.onEvent({ type: "PLAYERS", players: msg.players });
      } else if (msg.type === "START") {
        this.onEvent({ type: "START", seed: msg.seed });
      }
    }
  }

  createRoom(name, onReady, onError) {
    this.isHost = true;
    this.myName = name || "HOST_01";
    const code = generateGroupCode();

    const openTimeout = setTimeout(() => {
      onError?.("Timed out creating room. Try again.");
    }, 6000);

    this.connectSocket(
      code,
      () => {
        clearTimeout(openTimeout);
        this.connected = true;
        this.players[this.myId] = {
          id: this.myId,
          name: this.myName,
          netWorth: 4000,
          isHost: true,
        };
        onReady(this.roomCode, Object.values(this.players));
      },
      (err) => {
        clearTimeout(openTimeout);
        onError?.(err);
      }
    );
  }

  joinRoom(code, name, onConnected, onError) {
    this.isHost = false;
    this.connected = false;
    this.myName = name || "TRADER";

    // Strict 6-second timeout so guest NEVER gets stuck
    this.joinTimeout = setTimeout(() => {
      if (!this.connected) {
        this.destroy();
        onError?.("Room not found or Host is offline. Double-check the 4-letter code.");
      }
    }, 6000);

    this.connectSocket(
      code,
      () => {
        // Send JOIN immediately and retry once at 1.5s if needed
        this.publish({ type: "JOIN", name: this.myName });
        setTimeout(() => {
          if (!this.connected) this.publish({ type: "JOIN", name: this.myName });
        }, 1500);
      },
      (err) => {
        clearTimeout(this.joinTimeout);
        onError?.(err);
      }
    );

    const origHandler = this.onEvent;
    this.onEvent = (ev) => {
      if (ev.type === "JOINED_OK") onConnected(ev.code);
      origHandler(ev);
    };
  }

  startMatch(seed) {
    if (!this.isHost) return;
    this.publish({ type: "START", seed });
    setTimeout(() => this.publish({ type: "START", seed }), 400);
  }

  sendNetWorth(netWorth) {
    if (this.isHost) {
      if (this.players[this.myId]) this.players[this.myId].netWorth = netWorth;
      const list = Object.values(this.players);
      this.publish({ type: "PLAYERS", players: list });
      this.onEvent({ type: "PLAYERS", players: list });
    } else {
      this.publish({ type: "NET_WORTH", name: this.myName, netWorth });
    }
  }

  destroy() {
    clearTimeout(this.joinTimeout);
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.onerror = null;
      this.ws.close();
      this.ws = null;
    }
  }
}
