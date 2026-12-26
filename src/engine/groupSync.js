export function generateGroupCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

// 3 global public MQTT-over-WSS brokers (includes port 443 for strict firewalls/mobile)
const BROKERS = [
  "wss://broker.emqx.io:8084/mqtt",
  "wss://broker.hivemq.com:8884/mqtt",
  "wss://mqtt.eclipseprojects.io:443/mqtt",
];

const enc = new TextEncoder();
const dec = new TextDecoder();

function encodeVarLen(len) {
  const out = [];
  do {
    let b = len % 128;
    len = Math.floor(len / 128);
    if (len > 0) b |= 0x80;
    out.push(b);
  } while (len > 0);
  return out;
}

function decodeVarLen(buf, offset) {
  let mult = 1;
  let val = 0;
  let idx = offset;
  let b;
  do {
    if (idx >= buf.length) return null;
    b = buf[idx++];
    val += (b & 127) * mult;
    mult *= 128;
    if (mult > 268435456) return null;
  } while ((b & 128) !== 0);
  return { value: val, nextOffset: idx };
}

function encodeStr(str) {
  const bytes = enc.encode(str);
  const out = new Uint8Array(2 + bytes.length);
  out[0] = (bytes.length >> 8) & 0xff;
  out[1] = bytes.length & 0xff;
  out.set(bytes, 2);
  return out;
}

function buildConnect(clientId) {
  const cid = encodeStr(clientId);
  const vh = new Uint8Array([0x00, 0x04, 0x4d, 0x51, 0x54, 0x54, 0x04, 0x02, 0x00, 0x3c]);
  const remLen = encodeVarLen(vh.length + cid.length);
  const pkt = new Uint8Array(1 + remLen.length + vh.length + cid.length);
  let o = 0;
  pkt[o++] = 0x10;
  pkt.set(remLen, o); o += remLen.length;
  pkt.set(vh, o); o += vh.length;
  pkt.set(cid, o);
  return pkt;
}

function buildSubscribe(packetId, topicFilter) {
  const tf = encodeStr(topicFilter);
  const remLen = encodeVarLen(2 + tf.length + 1);
  const pkt = new Uint8Array(1 + remLen.length + 2 + tf.length + 1);
  let o = 0;
  pkt[o++] = 0x82;
  pkt.set(remLen, o); o += remLen.length;
  pkt[o++] = (packetId >> 8) & 0xff;
  pkt[o++] = packetId & 0xff;
  pkt.set(tf, o); o += tf.length;
  pkt[o++] = 0x00;
  return pkt;
}

function buildPublish(topic, payloadStr, retain = false) {
  const tBytes = encodeStr(topic);
  const pBytes = enc.encode(payloadStr);
  const remLen = encodeVarLen(tBytes.length + pBytes.length);
  const pkt = new Uint8Array(1 + remLen.length + tBytes.length + pBytes.length);
  let o = 0;
  pkt[o++] = retain ? 0x31 : 0x30;
  pkt.set(remLen, o); o += remLen.length;
  pkt.set(tBytes, o); o += tBytes.length;
  pkt.set(pBytes, o);
  return pkt;
}

const PINGREQ = new Uint8Array([0xc0, 0x00]);

function parsePackets(data, onConnAck, onPublish) {
  const buf = new Uint8Array(data);
  let offset = 0;
  while (offset < buf.length) {
    const header = buf[offset];
    const type = header >> 4;
    const lenInfo = decodeVarLen(buf, offset + 1);
    if (!lenInfo) break;
    const pktEnd = lenInfo.nextOffset + lenInfo.value;
    if (pktEnd > buf.length) break;

    if (type === 2) {
      onConnAck();
    } else if (type === 3) {
      let p = lenInfo.nextOffset;
      const tLen = (buf[p] << 8) | buf[p + 1];
      p += 2;
      const topic = dec.decode(buf.subarray(p, p + tLen));
      p += tLen;
      const qos = (header >> 1) & 0x03;
      if (qos > 0) p += 2;
      const payload = dec.decode(buf.subarray(p, pktEnd));
      onPublish(topic, payload);
    }
    offset = pktEnd;
  }
}

class MiniMqttClient {
  constructor(url, onReady, onMessage, onClose) {
    this.url = url;
    this.ready = false;
    this.closed = false;
    this.pingTimer = null;
    this.clientId = `gs_${Math.random().toString(36).slice(2, 10)}`;

    try {
      this.ws = new WebSocket(url, "mqtt");
      this.ws.binaryType = "arraybuffer";
    } catch {
      onClose?.();
      return;
    }

    this.ws.onopen = () => {
      if (this.closed) return;
      try {
        this.ws.send(buildConnect(this.clientId));
      } catch {}
    };

    this.ws.onmessage = (ev) => {
      if (this.closed || !(ev.data instanceof ArrayBuffer)) return;
      parsePackets(
        ev.data,
        () => {
          this.ready = true;
          this.pingTimer = setInterval(() => {
            if (this.ws?.readyState === 1) this.ws.send(PINGREQ);
          }, 25000);
          onReady(this);
        },
        (topic, payload) => onMessage(topic, payload)
      );
    };

    this.ws.onerror = () => {};
    this.ws.onclose = () => {
      this.ready = false;
      clearInterval(this.pingTimer);
      if (!this.closed) onClose?.();
    };
  }

  subscribe(topicFilter) {
    if (this.ready && this.ws?.readyState === 1) {
      this.ws.send(buildSubscribe(1, topicFilter));
    }
  }

  publish(topic, payloadStr, retain = false) {
    if (this.ready && this.ws?.readyState === 1) {
      this.ws.send(buildPublish(topic, payloadStr, retain));
    }
  }

  close() {
    this.closed = true;
    this.ready = false;
    clearInterval(this.pingTimer);
    try {
      this.ws?.close();
    } catch {}
  }
}

/**
 * Multi-Broker Native MQTT-over-WSS Group Sync (v6.0)
 * - Sub-200ms lobby & leaderboard sync globally
 * - Retained per-player presence so Host & Guests ALWAYS see each other immediately
 * - Auto-reconnects on mobile tab switch (WhatsApp)
 */
export class GroupSync {
  constructor(onEvent) {
    this.onEvent = onEvent;
    this.clients = new Map();
    this.bc = null;
    this.roomCode = "";
    this.prefix = "";
    this.myId = `p_${Math.random().toString(36).slice(2, 9)}`;
    this.myName = "TRADER";
    this.myNetWorth = 4000;
    this.isHost = false;
    this.players = {};
    this.seenMatchIds = new Set();
    this.onVisChange = null;
  }

  emitStatus() {
    let active = 0;
    this.clients.forEach((c) => { if (c.ready) active++; });
    this.onEvent({ type: "STATUS", count: active, total: BROKERS.length });
  }

  emitPlayers() {
    this.onEvent({ type: "PLAYERS", players: Object.values(this.players) });
  }

  myStatePayload() {
    return JSON.stringify({
      id: this.myId,
      name: this.myName,
      isHost: this.isHost,
      netWorth: this.myNetWorth,
      ts: Date.now(),
    });
  }

  publishAll(subTopic, payloadStr, retain = false) {
    if (!this.prefix) return;
    const fullTopic = `${this.prefix}/${subTopic}`;
    try {
      this.bc?.postMessage({ topic: fullTopic, payload: payloadStr });
    } catch {}
    this.clients.forEach((c) => c.publish(fullTopic, payloadStr, retain));
  }

  handleIncoming(topic, payload) {
    if (!topic.startsWith(this.prefix + "/")) return;
    const sub = topic.slice(this.prefix.length + 1);

    if (sub.startsWith("p/")) {
      const pid = sub.slice(2);
      if (!payload) {
        if (this.players[pid]) {
          delete this.players[pid];
          this.emitPlayers();
        }
        return;
      }
      try {
        const data = JSON.parse(payload);
        // Ignore stale retained players older than 30 mins
        if (data.ts && Date.now() - data.ts > 30 * 60 * 1000) return;
        const prev = this.players[pid];
        if (prev && prev.ts && data.ts && data.ts < prev.ts) return;
        this.players[pid] = {
          id: pid,
          name: data.name || "TRADER",
          isHost: Boolean(data.isHost),
          netWorth: typeof data.netWorth === "number" ? data.netWorth : 4000,
          ts: data.ts || Date.now(),
        };
        this.emitPlayers();
      } catch {}
    } else if (sub === "start") {
      try {
        const msg = JSON.parse(payload);
        if (!msg.matchId || this.seenMatchIds.has(msg.matchId)) return;
        if (msg.ts && Date.now() - msg.ts > 30000) return;
        this.seenMatchIds.add(msg.matchId);
        this.onEvent({ type: "START", seed: msg.seed, secPerYear: msg.secPerYear || 4 });
      } catch {}
    }
  }

  openBroker(url) {
    if (!this.prefix) return;
    const existing = this.clients.get(url);
    if (existing) existing.close();

    const client = new MiniMqttClient(
      url,
      (c) => {
        c.subscribe(`${this.prefix}/#`);
        c.publish(`${this.prefix}/p/${this.myId}`, this.myStatePayload(), true);
        this.emitStatus();
      },
      (topic, payload) => this.handleIncoming(topic, payload),
      () => {
        this.emitStatus();
        // Auto-reconnect after 2s if room is still open
        setTimeout(() => {
          if (this.prefix && this.clients.get(url) === client) {
            this.openBroker(url);
          }
        }, 2000);
      }
    );
    this.clients.set(url, client);
  }

  connectRoom(code, name, isHost, onReady) {
    this.destroy(false);
    this.roomCode = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    this.prefix = `glitchstax/v6/${this.roomCode}`;
    this.myName = (name || "TRADER").trim().toUpperCase();
    this.myNetWorth = 4000;
    this.isHost = isHost;
    this.seenMatchIds = new Set();
    this.players = {
      [this.myId]: { id: this.myId, name: this.myName, isHost, netWorth: 4000, ts: Date.now() },
    };

    onReady?.(this.roomCode, Object.values(this.players));

    try {
      this.bc = new BroadcastChannel(this.prefix);
      this.bc.onmessage = (e) => {
        if (e.data?.topic) this.handleIncoming(e.data.topic, e.data.payload);
      };
    } catch {}

    BROKERS.forEach((url) => this.openBroker(url));

    this.onVisChange = () => {
      if (document.visibilityState === "visible" && this.prefix) {
        BROKERS.forEach((url) => {
          const c = this.clients.get(url);
          if (!c || !c.ready) this.openBroker(url);
          else c.publish(`${this.prefix}/p/${this.myId}`, this.myStatePayload(), true);
        });
      }
    };
    document.addEventListener("visibilitychange", this.onVisChange);
  }

  createRoom(name, onReady) {
    this.connectRoom(generateGroupCode(), name, true, onReady);
  }

  joinRoom(code, name, onReady) {
    this.connectRoom(code, name, false, onReady);
  }

  updateName(newName) {
    const clean = (newName || "TRADER").trim().toUpperCase();
    if (!clean) return;
    this.myName = clean;
    this.players[this.myId] = {
      id: this.myId,
      name: clean,
      isHost: this.isHost,
      netWorth: this.myNetWorth,
      ts: Date.now(),
    };
    this.emitPlayers();
    this.publishAll(`p/${this.myId}`, this.myStatePayload(), true);
  }

  startMatch(seed, secPerYear = 4) {
    if (!this.isHost) return;
    const matchId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    this.seenMatchIds.add(matchId);
    const payload = JSON.stringify({ seed, secPerYear, matchId, ts: Date.now() });
    this.publishAll("start", payload, false);
    setTimeout(() => this.publishAll("start", payload, false), 350);
    setTimeout(() => this.publishAll("start", payload, false), 850);
  }

  sendNetWorth(netWorth) {
    this.myNetWorth = Math.round(netWorth);
    if (this.players[this.myId]) {
      this.players[this.myId].netWorth = this.myNetWorth;
      this.players[this.myId].ts = Date.now();
      this.emitPlayers();
    }
    this.publishAll(`p/${this.myId}`, this.myStatePayload(), true);
  }

  destroy(clearPresence = true) {
    if (clearPresence && this.prefix) {
      this.publishAll(`p/${this.myId}`, "", true);
    }
    this.prefix = "";
    if (this.onVisChange) {
      document.removeEventListener("visibilitychange", this.onVisChange);
      this.onVisChange = null;
    }
    if (this.bc) {
      this.bc.close();
      this.bc = null;
    }
    this.clients.forEach((c) => c.close());
    this.clients.clear();
  }
}
