import { initializeApp } from "firebase/app";
import { getDatabase, ref, set, onValue, push, update, off } from "firebase/database";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
};

let db = null;
if (firebaseConfig.apiKey && firebaseConfig.databaseURL) {
  try {
    db = getDatabase(initializeApp(firebaseConfig));
  } catch {
    db = null;
  }
}

export function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const r = () => chars[Math.floor(Math.random() * chars.length)];
  return `${r()}${r()}-${r()}${r()}`;
}

export class RoomSync {
  constructor(roomCode, playerId, onEvent) {
    this.roomCode = roomCode;
    this.playerId = playerId;
    this.onEvent = onEvent;
    this.channel = null;
    this.dbRefs = [];

    if (db) {
      this.mode = "FIREBASE";
    } else {
      this.mode = "LOCAL_CHANNEL";
      this.channel = new BroadcastChannel(`glitch_market_${roomCode}`);
      this.channel.onmessage = (e) => {
        if (e.data.sender !== this.playerId) this.onEvent(e.data);
      };
    }
  }

  async createRoom(seed) {
    if (this.mode === "FIREBASE") {
      await set(ref(db, `rooms/${this.roomCode}`), { seed, status: "WAITING", hostNetWorth: 10000, guestNetWorth: 10000 });
      this.subscribeFirebase();
    } else {
      this.channel.postMessage({ type: "ROOM_CREATED", seed, sender: this.playerId });
    }
  }

  async joinRoom() {
    if (this.mode === "FIREBASE") {
      await update(ref(db, `rooms/${this.roomCode}`), { status: "STARTED" });
      this.subscribeFirebase();
    } else {
      this.channel.postMessage({ type: "PLAYER_JOINED", sender: this.playerId });
    }
  }

  subscribeFirebase() {
    const roomRef = ref(db, `rooms/${this.roomCode}`);
    onValue(roomRef, (snap) => {
      const val = snap.val();
      if (val) this.onEvent({ type: "ROOM_STATE", data: val });
    });
    const atkRef = ref(db, `rooms/${this.roomCode}/attacks`);
    onValue(atkRef, (snap) => {
      const val = snap.val();
      if (!val) return;
      const list = Object.values(val);
      const latest = list[list.length - 1];
      if (latest && latest.sender !== this.playerId) this.onEvent({ type: "SABOTAGE", attackId: latest.attackId });
    });
    this.dbRefs.push(roomRef, atkRef);
  }

  sendNetWorth(netWorth, isHost) {
    if (this.mode === "FIREBASE") {
      update(ref(db, `rooms/${this.roomCode}`), { [isHost ? "hostNetWorth" : "guestNetWorth"]: netWorth });
    } else {
      this.channel.postMessage({ type: "NET_WORTH", netWorth, sender: this.playerId });
    }
  }

  sendSabotage(attackId) {
    if (this.mode === "FIREBASE") {
      push(ref(db, `rooms/${this.roomCode}/attacks`), { attackId, sender: this.playerId, ts: Date.now() });
    } else {
      this.channel.postMessage({ type: "SABOTAGE", attackId, sender: this.playerId });
    }
  }

  destroy() {
    if (this.channel) this.channel.close();
    this.dbRefs.forEach((r) => off(r));
  }
}
