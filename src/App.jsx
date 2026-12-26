import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  Volume2, VolumeX, Sun, Moon, Play, Users, Landmark, Lock,
  TrendingUp, Cpu, Coins, Building2, Trophy, Award, PieChart,
  Check, AlertTriangle, Sparkles, Link2, Share2, Zap
} from "lucide-react";
import { audioEngine } from "./engine/audioEngine";
import { GroupSync } from "./engine/groupSync";

const VERSION = "v6.0";
const INITIAL_CASH = 4000;
const TOTAL_YEARS = 20;
const YEARLY_PAYCHECK = 2000;

function seededRand(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function safeAudio(fn) {
  try { fn(); } catch {}
}

const LIFE_EVENTS = [
  { title: "CYBER-DECK FRIED", desc: "Emergency hardware replacement required.", delta: -800 },
  { title: "HACKATHON BOUNTY", desc: "You won a midnight zero-day bug bounty!", delta: 1500 },
  { title: "NEURAL TAX AUDIT", desc: "Megacity drones auto-debited your account.", delta: -1200 },
  { title: "SIDE-HUSTLE PAYOUT", desc: "Your AI script went viral on the DarkNet.", delta: 2000 },
  { title: "IMPLANT OVERHEAT", desc: "Ripperdoc cooling repair fee.", delta: -600 },
  { title: "AIRDROP BONUS", desc: "Early adopter token airdrop claimed!", delta: 1000 },
];

const UNLOCK_SCHEDULE = [
  { year: 1, id: "VAULT", name: "CYBER-VAULT", sub: "Safe Savings • 3% APY" },
  { year: 3, id: "CD", name: "LOCK-BONDS (CD)", sub: "3-Yr Lock • 7% APY" },
  { year: 5, id: "INDEX", name: "MEGA-INDEX 500", sub: "Diversified ETF • ~11% Avg" },
  { year: 8, id: "STOCKS", name: "CORP STOCKS", sub: "NEURO / KRNOS / VOID" },
  { year: 11, id: "CRYPTO", name: "DARK-GOLD", sub: "Volatile Hedge Asset" },
  { year: 14, id: "REAL_ESTATE", name: "REAL ESTATE", sub: "Neon Pods • ₵1,200/yr Rent" },
];

export default function App() {
  const [screen, setScreen] = useState("BOOT"); // BOOT | GROUP_LOBBY | PLAYING | RESULT
  const [mode, setMode] = useState("SOLO");
  const [secPerYear, setSecPerYear] = useState(4); // Fast 4s/yr default (80s total)
  const [isDark, setIsDark] = useState(true);
  const [muted, setMuted] = useState(false);
  const [sidePanel, setSidePanel] = useState("LEADERBOARD");

  const [playerName, setPlayerName] = useState(() => `TRADER_${Math.floor(100 + Math.random() * 899)}`);
  const [roomCode, setRoomCode] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [isHost, setIsHost] = useState(false);
  const [liveCount, setLiveCount] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);
  const [nameSaved, setNameSaved] = useState(false);
  const [leaderboard, setLeaderboard] = useState([]);

  const [year, setYear] = useState(1);
  const [yearProgress, setYearProgress] = useState(0);
  const [banner, setBanner] = useState("YEAR 1 // CYBER-VAULT UNLOCKED. START GROWING YOUR STAX.");
  const [lifeEvent, setLifeEvent] = useState(null);

  const [cash, setCash] = useState(INITIAL_CASH);
  const [vault, setVault] = useState(0);
  const [cds, setCds] = useState([]);
  const [indexVal, setIndexVal] = useState(0);
  const [stockVal, setStockVal] = useState(0);
  const [cryptoVal, setCryptoVal] = useState(0);
  const [properties, setProperties] = useState(0);

  const [marketReturns, setMarketReturns] = useState({ INDEX: 0, STOCKS: 0, CRYPTO: 0 });
  const [achievements, setAchievements] = useState([]);

  const syncRef = useRef(null);
  const randRef = useRef(seededRand(Date.now()));
  const processedYearRef = useRef(1);
  const playerNameRef = useRef(playerName);
  playerNameRef.current = playerName;

  const cdTotal = cds.reduce((s, c) => s + c.amount, 0);
  const realEstateVal = properties * 8000;
  const netWorth = cash + vault + cdTotal + indexVal + stockVal + cryptoVal + realEstateVal;
  const netWorthRef = useRef(netWorth);
  netWorthRef.current = netWorth;

  const inviteUrl = roomCode ? `${window.location.origin}/?room=${roomCode}` : "";

  const unlockAchievement = useCallback((badge) => {
    setAchievements((prev) => (prev.includes(badge) ? prev : [...prev, badge]));
  }, []);

  useEffect(() => {
    if (screen !== "PLAYING") return;
    if (netWorth >= 10000) unlockAchievement("FIRST ₵10K STAX");
    if (netWorth >= 50000) unlockAchievement("CYBER WHALE (₵50K)");
    if (netWorth >= 100000) unlockAchievement("MEGACITY TYCOON (₵100K)");
    if (properties >= 1) unlockAchievement("NEON LANDLORD");
    const active = [vault, cdTotal, indexVal, stockVal, cryptoVal, realEstateVal].filter((v) => v > 0).length;
    if (active >= 4) unlockAchievement("MASTER DIVERSIFIER");
  }, [netWorth, properties, vault, cdTotal, indexVal, stockVal, cryptoVal, realEstateVal, screen, unlockAchievement]);

  const startGame = useCallback((gameMode = "SOLO", seed = Date.now(), speed = 4) => {
    safeAudio(() => audioEngine.init());
    randRef.current = seededRand(seed);
    processedYearRef.current = 1;
    setMode(gameMode);
    setSecPerYear(speed);
    setYear(1);
    setYearProgress(0);
    setCash(INITIAL_CASH);
    setVault(0);
    setCds([]);
    setIndexVal(0);
    setStockVal(0);
    setCryptoVal(0);
    setProperties(0);
    setAchievements([]);
    setLifeEvent(null);
    setMarketReturns({ INDEX: 0, STOCKS: 0, CRYPTO: 0 });
    setBanner("YEAR 1 // CYBER-VAULT UNLOCKED. DEPOSIT CASH TO EARN INTEREST.");

    if (gameMode === "SOLO") {
      setLeaderboard([
        { id: "YOU", name: playerNameRef.current || "YOU", netWorth: INITIAL_CASH },
        { id: "BOT_1", name: "INDEX_BOT", netWorth: INITIAL_CASH },
        { id: "BOT_2", name: "YOLO_TRADER", netWorth: INITIAL_CASH },
        { id: "BOT_3", name: "VAULT_SAVER", netWorth: INITIAL_CASH },
      ]);
    }
    setScreen("PLAYING");
  }, []);

  const initSync = useCallback(() => {
    if (syncRef.current) syncRef.current.destroy(true);
    setLiveCount(0);
    syncRef.current = new GroupSync((ev) => {
      if (ev.type === "STATUS") setLiveCount(ev.count);
      if (ev.type === "PLAYERS") setLeaderboard(ev.players);
      if (ev.type === "START") startGame("GROUP", ev.seed, ev.secPerYear || 4);
    });
  }, [startGame]);

  const joinRoomByCode = useCallback((rawCode) => {
    const clean = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (clean.length < 3) return;
    initSync();
    setIsHost(false);
    setScreen("GROUP_LOBBY");
    syncRef.current.joinRoom(clean, playerNameRef.current, (code, players) => {
      setRoomCode(code);
      setLeaderboard(players);
      window.history.replaceState({}, "", `/?room=${code}`);
    });
  }, [initSync]);

  // 1-Click Auto-Join from URL (?room=XXXX)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlRoom = params.get("room");
    if (urlRoom && urlRoom.trim().length >= 3) {
      joinRoomByCode(urlRoom.slice(0, 6));
    }
    return () => syncRef.current?.destroy(true);
  }, [joinRoomByCode]);

  const handleCreateGroup = () => {
    initSync();
    setIsHost(true);
    syncRef.current.createRoom(playerName, (code, players) => {
      setRoomCode(code);
      setLeaderboard(players);
      window.history.replaceState({}, "", `/?room=${code}`);
    });
  };

  // 1. Fast 100ms Year Progress Ticker
  useEffect(() => {
    if (screen !== "PLAYING") return;
    let ticks = 0;
    const ticksPerYear = secPerYear * 10;

    const timer = setInterval(() => {
      ticks += 1;
      setYearProgress((ticks / ticksPerYear) * 100);
      if (ticks >= ticksPerYear) {
        ticks = 0;
        setYear((y) => y + 1);
      }
    }, 100);

    return () => clearInterval(timer);
  }, [screen, secPerYear]);

  // 2. Yearly Compounding & Events
  useEffect(() => {
    if (screen !== "PLAYING") return;
    if (year <= processedYearRef.current) return;
    processedYearRef.current = year;

    if (year > TOTAL_YEARS) {
      setScreen("RESULT");
      return;
    }

    const r = randRef.current;
    const idxRet = 0.08 + (r() - 0.35) * 0.24;
    const stkRet = (r() - 0.42) * 0.65;
    const cryRet = (r() - 0.44) * 0.95;
    setMarketReturns({ INDEX: idxRet * 100, STOCKS: stkRet * 100, CRYPTO: cryRet * 100 });

    setVault((v) => v * 1.03);
    setIndexVal((v) => Math.max(0, v * (1 + idxRet)));
    setStockVal((v) => Math.max(0, v * (1 + stkRet)));
    setCryptoVal((v) => Math.max(0, v * (1 + cryRet)));

    let cashDelta = YEARLY_PAYCHECK + properties * 1200;

    setCds((list) => {
      let matured = 0;
      const remaining = [];
      list.forEach((cd) => {
        const grown = cd.amount * 1.07;
        if (year >= cd.unlockYear) matured += grown;
        else remaining.push({ ...cd, amount: grown });
      });
      if (matured > 0) setCash((c) => c + matured);
      return remaining;
    });

    if (year % 3 === 0) {
      const ev = LIFE_EVENTS[Math.floor(r() * LIFE_EVENTS.length)];
      setLifeEvent(ev);
      cashDelta += ev.delta;
      safeAudio(() => (ev.delta < 0 ? audioEngine.playLoss() : audioEngine.playProfit()));
      setTimeout(() => setLifeEvent(null), 2600);
    }

    setCash((c) => Math.max(0, c + cashDelta));

    const unlocked = UNLOCK_SCHEDULE.find((u) => u.year === year);
    if (unlocked) {
      safeAudio(() => audioEngine.playProfit());
      setBanner(`YEAR ${year} UNLOCKED: ${unlocked.name} (${unlocked.sub})!`);
    } else {
      safeAudio(() => audioEngine.playClick());
      setBanner(`YEAR ${year} PAYDAY: +₵${YEARLY_PAYCHECK.toLocaleString()}${properties > 0 ? ` + ₵${(properties * 1200).toLocaleString()} RENT` : ""}`);
    }

    if (mode === "SOLO") {
      setLeaderboard((lb) =>
        lb.map((p) => {
          if (p.id === "YOU") return p;
          if (p.id === "BOT_1") return { ...p, netWorth: p.netWorth * (1 + idxRet) + YEARLY_PAYCHECK };
          if (p.id === "BOT_2") return { ...p, netWorth: Math.max(1000, p.netWorth * (1 + stkRet * 0.7) + YEARLY_PAYCHECK) };
          return { ...p, netWorth: p.netWorth * 1.03 + YEARLY_PAYCHECK };
        })
      );
    }
  }, [year, screen, mode, properties]);

  // 3. Real-Time Leaderboard Sync
  useEffect(() => {
    if (screen !== "PLAYING" && screen !== "RESULT") return;
    if (mode === "SOLO") {
      setLeaderboard((lb) => lb.map((p) => (p.id === "YOU" ? { ...p, netWorth } : p)));
    }
  }, [netWorth, screen, mode]);

  useEffect(() => {
    if (mode !== "GROUP" || (screen !== "PLAYING" && screen !== "RESULT")) return;
    const t = setTimeout(() => {
      syncRef.current?.sendNetWorth(netWorthRef.current);
    }, 200);
    return () => clearTimeout(t);
  }, [year, screen, mode]);

  const moveCash = (setter, delta) => {
    if (delta > 0) {
      const amt = Math.min(cash, delta);
      if (amt <= 0) return;
      safeAudio(() => audioEngine.playClick());
      setCash((c) => c - amt);
      setter((v) => v + amt);
    } else {
      safeAudio(() => audioEngine.playClick());
      setter((v) => {
        const amt = Math.min(v, Math.abs(delta));
        setCash((c) => c + amt);
        return v - amt;
      });
    }
  };

  const buyCD = (amount) => {
    const amt = Math.min(cash, amount);
    if (amt < 500) return;
    safeAudio(() => audioEngine.playClick());
    setCash((c) => c - amt);
    setCds((prev) => [...prev, { amount: amt, unlockYear: year + 3 }]);
  };

  const buyProperty = () => {
    if (cash < 8000) return;
    safeAudio(() => audioEngine.playProfit());
    setCash((c) => c - 8000);
    setProperties((p) => p + 1);
  };

  const sellProperty = () => {
    if (properties <= 0) return;
    safeAudio(() => audioEngine.playClick());
    setProperties((p) => p - 1);
    setCash((c) => c + 7200);
  };

  const sortedLB = [...leaderboard].sort((a, b) => b.netWorth - a.netWorth);
  const boxClass = isDark ? "neo-dark bg-surface text-white" : "neo-light bg-white text-black";
  const pageBg = isDark ? "bg-obsidian text-white" : "bg-concrete text-black";
  const displayYear = Math.min(year, TOTAL_YEARS);

  // 1. BOOT SCREEN
  if (screen === "BOOT") {
    return (
      <div className={`min-h-screen w-screen flex items-center justify-center p-4 relative ${pageBg}`}>
        <div className="crt-scanlines fixed inset-0 z-50" />
        <div className={`max-w-xl w-full p-6 sm:p-8 text-center ${boxClass}`}>
          <div className="flex justify-between items-center mb-6">
            <span className="bg-acid text-black px-2 py-1 text-[11px] font-extrabold">
              20-YEAR CYBER WEALTH SIM • {VERSION}
            </span>
            <button onClick={() => setIsDark(!isDark)} className="neo-btn border-2 border-current px-2 py-1 text-xs font-bold flex items-center gap-1">
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />} [THEME]
            </button>
          </div>

          <h1 className="font-display text-5xl sm:text-6xl font-extrabold tracking-tighter uppercase chromatic mb-2">
            GLITCH_STAX
          </h1>
          <p className="text-xs sm:text-sm font-bold opacity-80 mb-6">
            <strong>20 Cyber-Years</strong> in <strong>80 Seconds</strong>.<br />
            Unlock Vaults, Bonds, Index Funds, Stocks, Dark-Gold & Real Estate.
          </p>

          <div className="mb-6 text-left">
            <label className="text-xs font-extrabold opacity-75 block mb-1">YOUR CALLSIGN:</label>
            <input
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value.toUpperCase())}
              maxLength={14}
              className="w-full bg-black text-acid border-2 border-current px-3 py-2.5 font-mono font-extrabold text-lg uppercase"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={() => setScreen("GROUP_LOBBY")}
              className="neo-btn bg-cyanx text-black border-4 border-black py-4 font-display text-lg font-extrabold flex items-center justify-center gap-2"
              style={{ boxShadow: "6px 6px 0px #000" }}
            >
              <Users className="w-5 h-5" /> PLAY IN GROUP
            </button>
            <button
              onClick={() => startGame("SOLO", Date.now(), secPerYear)}
              className="neo-btn bg-acid text-black border-4 border-black py-4 font-display text-lg font-extrabold flex items-center justify-center gap-2"
              style={{ boxShadow: "6px 6px 0px #000" }}
            >
              <Play className="w-5 h-5 fill-black" /> PLAY ALONE
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. GROUP LOBBY
  if (screen === "GROUP_LOBBY") {
    return (
      <div className={`min-h-screen w-screen flex items-center justify-center p-4 ${pageBg}`}>
        <div className={`max-w-lg w-full p-5 sm:p-6 ${boxClass}`}>
          <div className="flex justify-between items-center mb-1">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold">PLAY_IN_GROUP</h2>
            <span className={`text-[10px] font-extrabold px-2 py-0.5 ${roomCode ? (liveCount > 0 ? "bg-cyber text-black" : "bg-acid text-black animate-pulse") : "bg-white/15"}`}>
              {roomCode ? (liveCount > 0 ? `● LIVE (${liveCount}/3) • ${VERSION}` : `CONNECTING...`) : VERSION}
            </span>
          </div>
          <p className="text-xs opacity-75 mb-5">Instant global multiplayer across any phone or laptop.</p>

          {!roomCode ? (
            <div className="space-y-4">
              <button
                onClick={handleCreateGroup}
                className="neo-btn w-full bg-acid text-black border-4 border-black py-3.5 font-display text-lg font-extrabold"
                style={{ boxShadow: "5px 5px 0px #000" }}
              >
                + CREATE GROUP ROOM
              </button>

              <div className="text-center text-xs font-bold opacity-60">— OR JOIN WITH ROOM ID —</div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  onKeyDown={(e) => e.key === "Enter" && joinRoomByCode(joinCode)}
                  placeholder="ENTER 4-CHAR ID (E.G. XKDQ)"
                  maxLength={6}
                  className="w-full min-w-0 flex-1 bg-black text-white border-2 border-white px-3 py-2.5 font-mono font-extrabold uppercase"
                />
                <button
                  onClick={() => joinRoomByCode(joinCode)}
                  className="neo-btn shrink-0 bg-cyber text-black border-2 border-black px-6 py-2.5 font-display font-extrabold"
                >
                  JOIN ROOM
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-4 border-2 border-acid bg-black text-center">
                <div className="text-[11px] text-white/70">GLOBAL ROOM ID:</div>
                <div className="font-display text-5xl font-extrabold text-acid tracking-widest my-1">
                  {roomCode}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3">
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(inviteUrl);
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 1800);
                    }}
                    className="neo-btn bg-acid text-black border-2 border-black py-2 px-3 text-xs font-extrabold flex items-center justify-center gap-1.5"
                  >
                    {copiedLink ? <Check className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
                    {copiedLink ? "LINK COPIED!" : "COPY 1-CLICK LINK"}
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(`Join my GLITCH_STAX room (${roomCode}) in 1 click: ${inviteUrl}`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="neo-btn bg-cyber text-black border-2 border-black py-2 px-3 text-xs font-extrabold flex items-center justify-center gap-1.5"
                  >
                    <Share2 className="w-4 h-4" /> SHARE ON WHATSAPP
                  </a>
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value.toUpperCase())}
                  maxLength={14}
                  className="min-w-0 flex-1 bg-black text-acid border-2 border-current px-2.5 py-1.5 text-xs font-mono font-extrabold uppercase"
                />
                <button
                  onClick={() => {
                    syncRef.current?.updateName(playerName);
                    setNameSaved(true);
                    setTimeout(() => setNameSaved(false), 1200);
                  }}
                  className="shrink-0 border-2 border-current px-3 py-1.5 text-xs font-extrabold hover:bg-acid hover:text-black"
                >
                  {nameSaved ? "SAVED!" : "SET NAME"}
                </button>
              </div>

              <div className="border-2 border-current p-3">
                <div className="flex justify-between items-center text-xs font-extrabold mb-2">
                  <span>PLAYERS IN LOBBY ({leaderboard.length}):</span>
                  {isHost && (
                    <button
                      onClick={() => setSecPerYear((s) => (s === 4 ? 6 : 4))}
                      className="bg-acid text-black px-2 py-0.5 text-[10px] font-extrabold flex items-center gap-1"
                    >
                      <Zap className="w-3 h-3" /> {secPerYear === 4 ? "FAST (4s/YR)" : "CLASSIC (6s/YR)"}
                    </button>
                  )}
                </div>
                <div className="space-y-1">
                  {leaderboard.map((p, i) => (
                    <div key={p.id || i} className="flex justify-between text-xs font-bold">
                      <span>&gt; {p.name} {p.isHost ? "(HOST)" : ""}</span>
                      <span className="text-cyber">READY</span>
                    </div>
                  ))}
                </div>
              </div>

              {isHost ? (
                <button
                  onClick={() => {
                    const seed = Date.now();
                    syncRef.current.startMatch(seed, secPerYear);
                    startGame("GROUP", seed, secPerYear);
                  }}
                  className="neo-btn w-full bg-cyber text-black border-4 border-black py-3 font-display text-lg font-extrabold"
                  style={{ boxShadow: "5px 5px 0px #000" }}
                >
                  START 20-YEAR MATCH FOR ALL →
                </button>
              ) : (
                <div className="w-full bg-black text-acid border-2 border-acid py-3 px-4 text-center font-display text-sm font-extrabold animate-pulse">
                  IN LOBBY — WAITING FOR HOST TO START...
                </div>
              )}
            </div>
          )}

          <button
            onClick={() => {
              syncRef.current?.destroy(true);
              setRoomCode("");
              window.history.replaceState({}, "", "/");
              setScreen("BOOT");
            }}
            className="mt-4 text-xs underline opacity-75 block"
          >
            ← BACK TO MENU
          </button>
        </div>
      </div>
    );
  }

  // 3. MAIN GAMEPLAY WORKSPACE
  const unlockedAssets = UNLOCK_SCHEDULE.filter((u) => displayYear >= u.year);
  const nextUnlock = UNLOCK_SCHEDULE.find((u) => u.year > displayYear);

  return (
    <div className={`min-h-screen lg:h-screen w-screen flex flex-col lg:flex-row lg:overflow-hidden relative ${pageBg}`}>
      <div className="crt-scanlines fixed inset-0 z-50" />

      {lifeEvent && (
        <div className="fixed top-12 right-4 z-40 w-72 sm:w-80 bg-black border-4 border-acid p-4 text-white" style={{ boxShadow: "8px 8px 0px #000" }}>
          <div className="flex items-center gap-2 font-display font-extrabold text-sm text-acid mb-1">
            {lifeEvent.delta < 0 ? <AlertTriangle className="w-4 h-4 text-alert" /> : <Sparkles className="w-4 h-4 text-cyber" />}
            {lifeEvent.title}
          </div>
          <p className="text-xs opacity-80 mb-2">{lifeEvent.desc}</p>
          <div className={`font-display text-xl font-extrabold ${lifeEvent.delta < 0 ? "text-alert" : "text-cyber"}`}>
            {lifeEvent.delta >= 0 ? "+" : ""}₵{lifeEvent.delta.toLocaleString()}
          </div>
        </div>
      )}

      {/* SIDEBAR / MOBILE HUD */}
      <aside className={`w-full lg:w-72 border-b-4 lg:border-b-0 lg:border-r-4 border-current flex flex-col p-3 sm:p-4 gap-3 shrink-0 ${isDark ? "bg-surface" : "bg-white"}`}>
        <div>
          <div className="flex justify-between items-center mb-1.5">
            <span className="font-display text-lg sm:text-xl font-extrabold">
              YEAR {displayYear} <span className="text-xs opacity-60">OF {TOTAL_YEARS}</span>
            </span>
            <div className="flex gap-1 items-center">
              {roomCode && <span className="text-[10px] bg-cyanx text-black px-1.5 py-0.5 font-extrabold">#{roomCode}</span>}
              <button onClick={() => { setMuted(!muted); safeAudio(() => audioEngine.setMuted(!muted)); }} className="border border-current p-1">
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
              <button onClick={() => setIsDark(!isDark)} className="border border-current px-1.5 text-[10px] font-bold">
                {isDark ? "LGT" : "DRK"}
              </button>
            </div>
          </div>
          <div
            className="grid gap-0.5 h-3 bg-black border-2 border-current p-0.5"
            style={{ gridTemplateColumns: "repeat(20, minmax(0, 1fr))" }}
          >
            {Array.from({ length: TOTAL_YEARS }).map((_, idx) => (
              <div
                key={idx}
                className={`h-full ${idx + 1 < displayYear ? "bg-cyber" : idx + 1 === displayYear ? "bg-acid animate-pulse" : "bg-white/10"}`}
              />
            ))}
          </div>
          <div className="h-1 w-full bg-white/10 mt-1 overflow-hidden">
            <div className="h-full bg-cyanx transition-all duration-100" style={{ width: `${yearProgress}%` }} />
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-1 gap-2 border-y-2 border-current py-2.5">
          <div>
            <div className="text-[10px] font-bold opacity-70">POCKET CASH</div>
            <div className="font-display text-2xl sm:text-3xl font-extrabold text-acid">₵{Math.round(cash).toLocaleString()}</div>
          </div>
          <div>
            <div className="text-[10px] font-bold opacity-70">OVERALL NET WORTH</div>
            <div className="font-display text-xl sm:text-2xl font-extrabold text-cyber">₵{Math.round(netWorth).toLocaleString()}</div>
          </div>
        </div>

        <div className="grid grid-cols-3 lg:grid-cols-1 gap-1.5">
          {[
            { id: "LEADERBOARD", label: "RANKS", icon: Trophy },
            { id: "ACHIEVEMENTS", label: `BADGES (${achievements.length})`, icon: Award },
            { id: "PORTFOLIO", label: "STAX", icon: PieChart },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setSidePanel(item.id)}
                className={`flex items-center justify-between px-2 py-1.5 border-2 text-[11px] font-display font-extrabold ${
                  sidePanel === item.id ? "bg-acid text-black border-black" : "border-current/40 hover:border-current"
                }`}
              >
                <span className="truncate">▸ {item.label}</span>
                <Icon className="w-3.5 h-3.5 shrink-0" />
              </button>
            );
          })}
        </div>

        <div className="max-h-28 lg:max-h-none lg:flex-1 overflow-y-auto text-xs space-y-1 pt-1">
          {sidePanel === "LEADERBOARD" &&
            sortedLB.map((p, idx) => (
              <div
                key={p.id || idx}
                className={`flex justify-between px-2 py-1 border ${
                  p.name === playerName || p.id === "YOU" ? "border-acid bg-acid/15 font-extrabold" : "border-current/25"
                }`}
              >
                <span className="truncate">#{idx + 1} {p.name}</span>
                <span>₵{Math.round(p.netWorth).toLocaleString()}</span>
              </div>
            ))}

          {sidePanel === "ACHIEVEMENTS" && (
            achievements.length === 0 ? (
              <div className="opacity-60 text-[11px]">Grow your Stax to unlock badges.</div>
            ) : (
              achievements.map((b) => (
                <div key={b} className="bg-cyber/15 border border-cyber text-cyber px-2 py-1 font-bold">★ {b}</div>
              ))
            )
          )}

          {sidePanel === "PORTFOLIO" && (
            <div className="space-y-1 text-[11px]">
              <div className="flex justify-between"><span>POCKET CASH</span><span>₵{Math.round(cash).toLocaleString()}</span></div>
              <div className="flex justify-between"><span>CYBER-VAULT</span><span>₵{Math.round(vault).toLocaleString()}</span></div>
              <div className="flex justify-between"><span>LOCK-BONDS</span><span>₵{Math.round(cdTotal).toLocaleString()}</span></div>
              <div className="flex justify-between"><span>MEGA-INDEX</span><span>₵{Math.round(indexVal).toLocaleString()}</span></div>
              <div className="flex justify-between"><span>CORP STOCKS</span><span>₵{Math.round(stockVal).toLocaleString()}</span></div>
              <div className="flex justify-between"><span>DARK-GOLD</span><span>₵{Math.round(cryptoVal).toLocaleString()}</span></div>
              <div className="flex justify-between"><span>REAL ESTATE</span><span>₵{Math.round(realEstateVal).toLocaleString()}</span></div>
            </div>
          )}
        </div>
      </aside>

      {/* MAIN ASSET DESK */}
      <main className="flex-1 flex flex-col min-w-0">
        <div className="min-h-10 bg-acid text-black border-b-4 border-black px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold shrink-0">
          <span className="truncate">&gt; {banner}</span>
          {nextUnlock && (
            <span className="bg-black text-acid px-2 py-0.5 shrink-0">
              NEXT: {nextUnlock.name} (YR {nextUnlock.year})
            </span>
          )}
        </div>

        <div className="flex-1 p-4 sm:p-5 overflow-y-auto">
          <div className={`grid gap-4 sm:gap-5 ${unlockedAssets.length === 1 ? "max-w-lg mx-auto mt-4 sm:mt-10 grid-cols-1" : "grid-cols-1 md:grid-cols-2 xl:grid-cols-3"}`}>
            {/* 1. CYBER-VAULT */}
            <div className={`p-4 sm:p-5 flex flex-col justify-between ${boxClass}`}>
              <div>
                <div className="flex justify-between items-center mb-1">
                  <span className="font-display text-lg font-extrabold text-cyanx flex items-center gap-1.5"><Landmark className="w-5 h-5" /> CYBER-VAULT</span>
                  <span className="text-[10px] bg-cyanx text-black px-1.5 py-0.5 font-extrabold">+3% / YR</span>
                </div>
                <p className="text-[11px] opacity-70 mb-3">Safe savings account. Zero risk.</p>
                <div className="border-y-2 border-current py-2 mb-3 flex justify-between items-baseline">
                  <span className="text-xs opacity-70">BALANCE</span>
                  <span className="font-display text-2xl font-extrabold">₵{Math.round(vault).toLocaleString()}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button onClick={() => moveCash(setVault, 1000)} className="neo-btn bg-cyber text-black border-2 border-black py-2 font-extrabold">+₵1,000</button>
                <button onClick={() => moveCash(setVault, cash)} className="neo-btn bg-acid text-black border-2 border-black py-2 font-extrabold">ALL IN</button>
                <button onClick={() => moveCash(setVault, -1000)} className="neo-btn bg-white text-black border-2 border-black py-2 font-extrabold">-₵1,000</button>
                <button onClick={() => moveCash(setVault, -vault)} className="neo-btn bg-alert text-white border-2 border-black py-2 font-extrabold">WITHDRAW ALL</button>
              </div>
            </div>

            {/* 2. LOCK-BONDS (Year 3) */}
            {displayYear >= 3 && (
              <div className={`p-4 sm:p-5 flex flex-col justify-between ${boxClass}`}>
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-display text-lg font-extrabold text-acid flex items-center gap-1.5"><Lock className="w-5 h-5" /> LOCK-BONDS</span>
                    <span className="text-[10px] bg-acid text-black px-1.5 py-0.5 font-extrabold">+7% / YR</span>
                  </div>
                  <p className="text-[11px] opacity-70 mb-3">Locks cash for 3 years. Auto-pays on maturity.</p>
                  <div className="border-y-2 border-current py-2 mb-3 flex justify-between items-baseline">
                    <span className="text-xs opacity-70">LOCKED ({cds.length})</span>
                    <span className="font-display text-2xl font-extrabold">₵{Math.round(cdTotal).toLocaleString()}</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button disabled={cash < 1000} onClick={() => buyCD(1000)} className="neo-btn bg-acid text-black border-2 border-black py-2.5 font-extrabold disabled:opacity-40">LOCK ₵1,000</button>
                  <button disabled={cash < 3000} onClick={() => buyCD(3000)} className="neo-btn bg-cyber text-black border-2 border-black py-2.5 font-extrabold disabled:opacity-40">LOCK ₵3,000</button>
                </div>
              </div>
            )}

            {/* 3. MEGA-INDEX 500 (Year 5) */}
            {displayYear >= 5 && (
              <div className={`p-4 sm:p-5 flex flex-col justify-between ${boxClass}`}>
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-display text-lg font-extrabold text-cyber flex items-center gap-1.5"><TrendingUp className="w-5 h-5" /> MEGA-INDEX</span>
                    <span className={`text-[10px] px-1.5 py-0.5 font-extrabold ${marketReturns.INDEX >= 0 ? "bg-cyber text-black" : "bg-alert text-white"}`}>{marketReturns.INDEX >= 0 ? "+" : ""}{marketReturns.INDEX.toFixed(1)}%</span>
                  </div>
                  <p className="text-[11px] opacity-70 mb-3">Top 500 Megacorps. Strong long-term growth.</p>
                  <div className="border-y-2 border-current py-2 mb-3 flex justify-between items-baseline">
                    <span className="text-xs opacity-70">VALUE</span>
                    <span className="font-display text-2xl font-extrabold">₵{Math.round(indexVal).toLocaleString()}</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button onClick={() => moveCash(setIndexVal, 1500)} className="neo-btn bg-cyber text-black border-2 border-black py-2 font-extrabold">BUY ₵1,500</button>
                  <button onClick={() => moveCash(setIndexVal, cash)} className="neo-btn bg-acid text-black border-2 border-black py-2 font-extrabold">BUY ALL</button>
                  <button onClick={() => moveCash(setIndexVal, -indexVal * 0.5)} className="neo-btn bg-white text-black border-2 border-black py-2 font-extrabold">SELL 50%</button>
                  <button onClick={() => moveCash(setIndexVal, -indexVal)} className="neo-btn bg-alert text-white border-2 border-black py-2 font-extrabold">SELL ALL</button>
                </div>
              </div>
            )}

            {/* 4. CORP STOCKS (Year 8) */}
            {displayYear >= 8 && (
              <div className={`p-4 sm:p-5 flex flex-col justify-between ${boxClass}`}>
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-display text-lg font-extrabold text-alert flex items-center gap-1.5"><Cpu className="w-5 h-5" /> CORP STOCKS</span>
                    <span className={`text-[10px] px-1.5 py-0.5 font-extrabold ${marketReturns.STOCKS >= 0 ? "bg-cyber text-black" : "bg-alert text-white"}`}>{marketReturns.STOCKS >= 0 ? "+" : ""}{marketReturns.STOCKS.toFixed(1)}%</span>
                  </div>
                  <p className="text-[11px] opacity-70 mb-3">High-risk NEURO, KRNOS & VOID shares.</p>
                  <div className="border-y-2 border-current py-2 mb-3 flex justify-between items-baseline">
                    <span className="text-xs opacity-70">VALUE</span>
                    <span className="font-display text-2xl font-extrabold">₵{Math.round(stockVal).toLocaleString()}</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button onClick={() => moveCash(setStockVal, 2000)} className="neo-btn bg-cyber text-black border-2 border-black py-2 font-extrabold">BUY ₵2,000</button>
                  <button onClick={() => moveCash(setStockVal, cash)} className="neo-btn bg-acid text-black border-2 border-black py-2 font-extrabold">BUY ALL</button>
                  <button onClick={() => moveCash(setStockVal, -stockVal * 0.5)} className="neo-btn bg-white text-black border-2 border-black py-2 font-extrabold">SELL 50%</button>
                  <button onClick={() => moveCash(setStockVal, -stockVal)} className="neo-btn bg-alert text-white border-2 border-black py-2 font-extrabold">SELL ALL</button>
                </div>
              </div>
            )}

            {/* 5. DARK-GOLD (Year 11) */}
            {displayYear >= 11 && (
              <div className={`p-4 sm:p-5 flex flex-col justify-between ${boxClass}`}>
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-display text-lg font-extrabold text-acid flex items-center gap-1.5"><Coins className="w-5 h-5" /> DARK-GOLD</span>
                    <span className={`text-[10px] px-1.5 py-0.5 font-extrabold ${marketReturns.CRYPTO >= 0 ? "bg-cyber text-black" : "bg-alert text-white"}`}>{marketReturns.CRYPTO >= 0 ? "+" : ""}{marketReturns.CRYPTO.toFixed(1)}%</span>
                  </div>
                  <p className="text-[11px] opacity-70 mb-3">Extreme swings. Moonshots or crashes.</p>
                  <div className="border-y-2 border-current py-2 mb-3 flex justify-between items-baseline">
                    <span className="text-xs opacity-70">VALUE</span>
                    <span className="font-display text-2xl font-extrabold">₵{Math.round(cryptoVal).toLocaleString()}</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button onClick={() => moveCash(setCryptoVal, 2000)} className="neo-btn bg-cyber text-black border-2 border-black py-2 font-extrabold">BUY ₵2,000</button>
                  <button onClick={() => moveCash(setCryptoVal, cash)} className="neo-btn bg-acid text-black border-2 border-black py-2 font-extrabold">BUY ALL</button>
                  <button onClick={() => moveCash(setCryptoVal, -cryptoVal * 0.5)} className="neo-btn bg-white text-black border-2 border-black py-2 font-extrabold">SELL 50%</button>
                  <button onClick={() => moveCash(setCryptoVal, -cryptoVal)} className="neo-btn bg-alert text-white border-2 border-black py-2 font-extrabold">SELL ALL</button>
                </div>
              </div>
            )}

            {/* 6. REAL ESTATE (Year 14) */}
            {displayYear >= 14 && (
              <div className={`p-4 sm:p-5 flex flex-col justify-between ${boxClass}`}>
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-display text-lg font-extrabold text-cyanx flex items-center gap-1.5"><Building2 className="w-5 h-5" /> REAL ESTATE</span>
                    <span className="text-[10px] bg-cyanx text-black px-1.5 py-0.5 font-extrabold">OWNED: {properties}</span>
                  </div>
                  <p className="text-[11px] opacity-70 mb-3">₵8,000 per Neon Pod. Pays +₵1,200/yr rent.</p>
                  <div className="border-y-2 border-current py-2 mb-3 flex justify-between items-baseline">
                    <span className="text-xs opacity-70">EQUITY</span>
                    <span className="font-display text-2xl font-extrabold">₵{realEstateVal.toLocaleString()}</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button disabled={cash < 8000} onClick={buyProperty} className="neo-btn bg-cyber text-black border-2 border-black py-2.5 font-extrabold disabled:opacity-40">BUY POD (₵8K)</button>
                  <button disabled={properties <= 0} onClick={sellProperty} className="neo-btn bg-alert text-white border-2 border-black py-2.5 font-extrabold disabled:opacity-40">SELL (+₵7.2K)</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* FINAL RESULTS */}
      {screen === "RESULT" && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
          <div className={`max-w-lg w-full p-6 text-center ${boxClass}`}>
            <div className="inline-block bg-acid text-black border-4 border-black px-6 py-2 font-display text-2xl sm:text-3xl font-extrabold mb-4 -rotate-1">
              20 YEARS COMPLETE!
            </div>
            <div className="text-xs opacity-75">FINAL NET WORTH</div>
            <div className="font-display text-5xl font-extrabold text-cyber mb-4">₵{Math.round(netWorth).toLocaleString()}</div>
            <div className="border-2 border-current p-3 mb-5 text-left text-xs space-y-1.5">
              <div className="font-display font-extrabold text-sm mb-1">FINAL STANDINGS:</div>
              {sortedLB.map((p, i) => (
                <div key={p.id || i} className="flex justify-between font-bold">
                  <span>#{i + 1} {p.name}</span>
                  <span className="text-acid">₵{Math.round(p.netWorth).toLocaleString()}</span>
                </div>
              ))}
            </div>
            <button
              onClick={() => {
                window.history.replaceState({}, "", "/");
                setRoomCode("");
                setScreen("BOOT");
              }}
              className="neo-btn w-full bg-acid text-black border-4 border-black py-3 font-display text-xl font-extrabold"
              style={{ boxShadow: "5px 5px 0px #000" }}
            >
              [ PLAY AGAIN ]
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
