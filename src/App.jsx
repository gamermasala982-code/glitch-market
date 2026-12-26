import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  Volume2, VolumeX, Sun, Moon, Play, Users, Building2,
  Landmark, TrendingUp, Zap, Trophy, PieChart, Copy, Check
} from "lucide-react";
import { MarketEngine, FAKE_NEWS_POOL } from "./engine/marketEngine";
import { audioEngine } from "./engine/audioEngine";
import { GroupSync } from "./engine/groupSync";
import CandlestickChart from "./components/CandlestickChart";
import SabotageDeck from "./components/SabotageDeck";
import MalwarePopups from "./components/MalwarePopups";

const INITIAL_CASH = 4000;
const TOTAL_YEARS = 10;
const SECONDS_PER_YEAR = 9; // 90s total match (fast, punchy)
const YEARLY_SALARY = 2500;

const REAL_ESTATE_LIST = [
  { id: "POD", name: "NEON MICRO-POD", price: 3000, rent: 450, desc: "Pays ₵450 rent every Cyber-Year" },
  { id: "BUNKER", name: "DATA SERVER BUNKER", price: 8000, rent: 1350, desc: "Pays ₵1,350 rent every Cyber-Year" },
  { id: "TOWER", name: "ORBITAL PENTHOUSE", price: 20000, rent: 3800, desc: "Pays ₵3,800 rent every Cyber-Year" },
];

export default function App() {
  const [screen, setScreen] = useState("BOOT"); // BOOT | GROUP_LOBBY | PLAYING | RESULT
  const [mode, setMode] = useState("SOLO"); // SOLO | GROUP
  const [isDark, setIsDark] = useState(true);
  const [muted, setMuted] = useState(false);
  const [activeTab, setActiveTab] = useState("STOCKS"); // VAULT | REAL_ESTATE | STOCKS | SABOTAGE

  // Group Multiplayer State (PeerJS)
  const [playerName, setPlayerName] = useState("CYBER_KID");
  const [roomCode, setRoomCode] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [roomStatus, setRoomStatus] = useState("");
  const [isHost, setIsHost] = useState(false);
  const [copied, setCopied] = useState(false);
  const [leaderboard, setLeaderboard] = useState([]);

  // Timeline State (Build Your Stax style)
  const [year, setYear] = useState(1);
  const [yearProgress, setYearProgress] = useState(0);
  const [salaryToast, setSalaryToast] = useState("");

  // Player Assets
  const [cash, setCash] = useState(INITIAL_CASH);
  const [vaultBalance, setVaultBalance] = useState(0);
  const [properties, setProperties] = useState({ POD: 0, BUNKER: 0, TOWER: 0 });
  const [holdings, setHoldings] = useState({ NEURO: 0, KRNOS: 0, VOID: 0 });
  const [avgEntry, setAvgEntry] = useState({ NEURO: 0, KRNOS: 0, VOID: 0 });

  // Market State
  const [selectedTicker, setSelectedTicker] = useState("VOID");
  const [stocks, setStocks] = useState(null);
  const [newsText, setNewsText] = useState("WELCOME TO GLITCH_STAX // GROW YOUR WEALTH OVER 10 CYBER-YEARS");

  // Sabotage State
  const [cooldowns, setCooldowns] = useState({});
  const [invertedUI, setInvertedUI] = useState(false);
  const [signalJammed, setSignalJammed] = useState(false);
  const [firewallActive, setFirewallActive] = useState(false);
  const [popups, setPopups] = useState([]);
  const [sabotageStamp, setSabotageStamp] = useState("");
  const [shaking, setShaking] = useState(false);

  const engineRef = useRef(null);
  const syncRef = useRef(null);
  const firewallRef = useRef(false);
  firewallRef.current = firewallActive;

  // Portfolio Math
  const stocksValue = stocks
    ? Object.keys(holdings).reduce((sum, t) => sum + holdings[t] * stocks[t].price, 0)
    : 0;
  const realEstateValue = REAL_ESTATE_LIST.reduce((sum, p) => sum + properties[p.id] * p.price, 0);
  const yearlyRent = REAL_ESTATE_LIST.reduce((sum, p) => sum + properties[p.id] * p.rent, 0);
  const netWorth = cash + vaultBalance + stocksValue + realEstateValue;

  const triggerStamp = (text) => {
    setSabotageStamp(text);
    setShaking(true);
    setTimeout(() => setShaking(false), 350);
    setTimeout(() => setSabotageStamp(""), 2000);
  };

  const receiveSabotage = useCallback((attackId, from = "RIVAL") => {
    if (firewallRef.current) {
      setFirewallActive(false);
      audioEngine.playProfit();
      triggerStamp(`// FIREWALL BLOCKED ${from} //`);
      return;
    }
    audioEngine.playSabotageHit();
    if (attackId === "INVERT_UI") {
      setInvertedUI(true);
      triggerStamp(`// ${from} INVERTED YOUR UI //`);
      setTimeout(() => setInvertedUI(false), 5000);
    } else if (attackId === "SIGNAL_JAM") {
      setSignalJammed(true);
      triggerStamp(`// ${from} JAMMED YOUR FEED //`);
      setTimeout(() => setSignalJammed(false), 4000);
    } else if (attackId === "POPUP_FLOOD") {
      triggerStamp(`// ${from} SENT MALWARE //`);
      const titles = ["SYSTEM BREACH", "TAX AUDIT BOT", "NEURAL ADWARE", "CREDIT LEAK", "KERNEL PANIC"];
      setPopups((prev) => [
        ...prev,
        ...titles.map((title, i) => ({
          id: `${Date.now()}_${i}`,
          title,
          body: "CLOSE THIS POPUP TO RESTORE YOUR TRADING TERMINAL.",
          x: 28 + Math.random() * 42,
          y: 25 + Math.random() * 45,
        })),
      ]);
    } else if (attackId === "FAKE_NEWS") {
      const fake = FAKE_NEWS_POOL[Math.floor(Math.random() * FAKE_NEWS_POOL.length)];
      setNewsText(fake);
      audioEngine.speakNews(fake);
      triggerStamp("// FAKE NEWS INJECTED //");
    }
  }, []);

  const startGame = useCallback((seed = Date.now(), gameMode = "SOLO") => {
    audioEngine.init();
    setMode(gameMode);
    engineRef.current = new MarketEngine(seed);
    setStocks({ ...engineRef.current.stocks });
    setCash(INITIAL_CASH);
    setVaultBalance(0);
    setProperties({ POD: 0, BUNKER: 0, TOWER: 0 });
    setHoldings({ NEURO: 0, KRNOS: 0, VOID: 0 });
    setAvgEntry({ NEURO: 0, KRNOS: 0, VOID: 0 });
    setYear(1);
    setYearProgress(0);
    setCooldowns({});
    setPopups([]);
    setInvertedUI(false);
    setSignalJammed(false);
    setFirewallActive(false);
    setActiveTab("STOCKS");

    if (gameMode === "SOLO") {
      setLeaderboard([
        { id: "YOU", name: playerName || "YOU", netWorth: INITIAL_CASH },
        { id: "BOT_1", name: "NEO_WHALE", netWorth: INITIAL_CASH },
        { id: "BOT_2", name: "CORP_BOT_V9", netWorth: INITIAL_CASH },
        { id: "BOT_3", name: "SECTOR_7_KID", netWorth: INITIAL_CASH },
      ]);
    }
    setScreen("PLAYING");
  }, [playerName]);

  // Main 100ms Market & Cyber-Year Loop
  useEffect(() => {
    if (screen !== "PLAYING") return;
    let ticksInYear = 0;
    const ticksPerYear = SECONDS_PER_YEAR * 10;

    const interval = setInterval(() => {
      const res = engineRef.current.step();
      setStocks({ ...res.stocks });

      if (res.triggeredWarning) {
        setNewsText(res.activeNews);
        audioEngine.speakNews(res.activeNews);
      }

      ticksInYear += 1;
      setYearProgress((ticksInYear / ticksPerYear) * 100);

      // End of Cyber-Year: Pay Salary + Vault Interest + Real Estate Rent!
      if (ticksInYear >= ticksPerYear) {
        ticksInYear = 0;
        setYear((prevYear) => {
          if (prevYear >= TOTAL_YEARS) {
            clearInterval(interval);
            setScreen("RESULT");
            return TOTAL_YEARS;
          }
          // Pay yearly cashflow
          setVaultBalance((v) => {
            const interest = v * 0.06;
            return v + interest;
          });
          setProperties((props) => {
            const rent = REAL_ESTATE_LIST.reduce((s, p) => s + props[p.id] * p.rent, 0);
            const totalDrop = YEARLY_SALARY + rent;
            setCash((c) => c + totalDrop);
            setSalaryToast(`+₵${YEARLY_SALARY.toLocaleString()} PAYDAY${rent > 0 ? ` + ₵${rent.toLocaleString()} RENT` : ""}`);
            audioEngine.playProfit();
            setTimeout(() => setSalaryToast(""), 2600);
            return props;
          });

          // Simulate Solo AI Rivals growing wealth
          if (mode === "SOLO") {
            setLeaderboard((lb) =>
              lb.map((p) => {
                if (p.id === "YOU") return p;
                const growth = 1.06 + Math.random() * 0.16;
                return { ...p, netWorth: p.netWorth * growth + YEARLY_SALARY };
              })
            );
          }
          return prevYear + 1;
        });
      }
    }, 100);

    return () => clearInterval(interval);
  }, [screen, mode]);

  // Sync Net Worth to Leaderboard / Group Room
  useEffect(() => {
    if (screen !== "PLAYING") return;
    if (mode === "SOLO") {
      setLeaderboard((lb) => lb.map((p) => (p.id === "YOU" ? { ...p, netWorth } : p)));
    } else if (syncRef.current) {
      syncRef.current.sendNetWorth(netWorth);
    }
  }, [Math.round(netWorth / 50), screen, mode]);

  // Group Room Handlers (PeerJS)
  const initSync = () => {
    if (syncRef.current) syncRef.current.destroy();
    syncRef.current = new GroupSync((ev) => {
      if (ev.type === "PLAYERS") setLeaderboard(ev.players);
      if (ev.type === "START") startGame(ev.seed, "GROUP");
      if (ev.type === "SABOTAGE") receiveSabotage(ev.attackId, ev.from);
    });
  };

  const handleCreateGroup = () => {
    initSync();
    setRoomStatus("GENERATING ROOM CODE...");
    setIsHost(true);
    syncRef.current.createRoom(
      playerName,
      (code, players) => {
        setRoomCode(code);
        setLeaderboard(players);
        setRoomStatus("ROOM LIVE! SHARE CODE WITH FRIENDS.");
      },
      (err) => setRoomStatus(`ERROR: ${err}`)
    );
  };

  const handleJoinGroup = () => {
    if (!joinCode.trim()) return;
    initSync();
    setRoomStatus("CONNECTING TO HOST...");
    setIsHost(false);
    syncRef.current.joinRoom(
      joinCode,
      playerName,
      (code) => {
        setRoomCode(code);
        setRoomStatus("CONNECTED! WAITING FOR HOST TO START...");
      },
      (err) => setRoomStatus(`ERROR: ${err}`)
    );
  };

  // Stock Trade Execution
  const executeTrade = (rawType, fraction) => {
    if (!stocks) return;
    const type = invertedUI ? (rawType === "BUY" ? "SELL" : "BUY") : rawType;
    const price = stocks[selectedTicker].price;

    if (type === "BUY") {
      const spend = cash * fraction;
      if (spend < 1) return;
      audioEngine.playClick();
      const shares = spend / price;
      const oldShares = holdings[selectedTicker];
      const newAvg = (oldShares * avgEntry[selectedTicker] + spend) / (oldShares + shares);
      setCash((c) => c - spend);
      setHoldings((h) => ({ ...h, [selectedTicker]: h[selectedTicker] + shares }));
      setAvgEntry((a) => ({ ...a, [selectedTicker]: newAvg }));
    } else {
      const sharesToSell = holdings[selectedTicker] * fraction;
      if (sharesToSell <= 0.0001) return;
      const proceeds = sharesToSell * price;
      const entry = avgEntry[selectedTicker] || price;
      if (price >= entry) audioEngine.playProfit();
      else audioEngine.playLoss();
      const rem = holdings[selectedTicker] - sharesToSell;
      setCash((c) => c + proceeds);
      setHoldings((h) => ({ ...h, [selectedTicker]: rem < 0.0001 ? 0 : rem }));
      if (rem < 0.0001) setAvgEntry((a) => ({ ...a, [selectedTicker]: 0 }));
    }
  };

  // Real Estate Buy/Sell
  const buyProperty = (prop) => {
    if (cash < prop.price) return;
    audioEngine.playProfit();
    setCash((c) => c - prop.price);
    setProperties((p) => ({ ...p, [prop.id]: p[prop.id] + 1 }));
  };

  const sellProperty = (prop) => {
    if (properties[prop.id] <= 0) return;
    audioEngine.playClick();
    setCash((c) => c + prop.price * 0.9); // 10% liquidation fee
    setProperties((p) => ({ ...p, [prop.id]: p[prop.id] - 1 }));
  };

  // Vault Deposit/Withdraw
  const depositVault = (amt) => {
    const val = Math.min(cash, amt);
    if (val <= 0) return;
    audioEngine.playClick();
    setCash((c) => c - val);
    setVaultBalance((v) => v + val);
  };

  const withdrawVault = (amt) => {
    const val = Math.min(vaultBalance, amt);
    if (val <= 0) return;
    audioEngine.playClick();
    setVaultBalance((v) => v - val);
    setCash((c) => c + val);
  };

  const handleLaunchSabotage = (item) => {
    if (cash < item.cost) return;
    audioEngine.playClick();
    setCash((c) => c - item.cost);
    setCooldowns((cd) => ({ ...cd, [item.id]: Date.now() + item.cd }));
    if (item.id === "FIREWALL") {
      setFirewallActive(true);
      setTimeout(() => setFirewallActive(false), 6000);
      return;
    }
    if (mode === "GROUP" && syncRef.current) {
      syncRef.current.sendSabotage(item.id);
      triggerStamp(`// SENT ${item.id} TO GROUP //`);
    } else {
      // Drain #1 bot slightly in solo mode
      setLeaderboard((lb) => lb.map((p) => (p.id !== "YOU" ? { ...p, netWorth: Math.max(1000, p.netWorth * 0.94) } : p)));
      triggerStamp(`// HACKED RIVALS: -6% //`);
    }
  };

  const sortedLB = [...leaderboard].sort((a, b) => b.netWorth - a.netWorth);
  const boxClass = isDark ? "neo-dark bg-surface text-white" : "neo-light bg-white text-black";
  const pageBg = isDark ? "bg-obsidian text-white" : "bg-concrete text-black";

  // 1. BOOT SCREEN (Build Your Stax simplicity × Cyberpunk style)
  if (screen === "BOOT") {
    return (
      <div className={`h-screen w-screen flex items-center justify-center p-6 relative ${pageBg}`}>
        <div className="crt-scanlines fixed inset-0 z-50" />
        <div className={`max-w-xl w-full p-8 text-center ${boxClass}`}>
          <div className="flex justify-between items-center mb-6">
            <span className="bg-acid text-black px-2 py-1 text-xs font-extrabold">CYBER-WEALTH SIMULATOR</span>
            <button onClick={() => setIsDark(!isDark)} className="neo-btn border-2 border-current px-2 py-1 text-xs font-bold flex items-center gap-1">
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />} [THEME]
            </button>
          </div>

          <h1 className="font-display text-6xl font-extrabold tracking-tighter uppercase chromatic mb-2">
            GLITCH_STAX
          </h1>
          <p className="text-sm font-bold opacity-80 mb-6">
            You've got <strong>10 Cyber-Years</strong> to grow your wealth.<br />
            Invest in <strong>Vaults, Real Estate & Stocks</strong>—or hack your friends.
          </p>

          <div className="mb-6 text-left">
            <label className="text-xs font-extrabold opacity-75 block mb-1">YOUR CALLSIGN:</label>
            <input
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value.toUpperCase())}
              maxLength={14}
              className="w-full bg-black text-acid border-3 border-current px-3 py-2.5 font-mono font-extrabold text-lg uppercase"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <button
              onClick={() => setScreen("GROUP_LOBBY")}
              className="neo-btn bg-cyanx text-black border-4 border-black py-4 font-display text-lg font-extrabold flex items-center justify-center gap-2"
              style={{ boxShadow: "6px 6px 0px #000" }}
            >
              <Users className="w-5 h-5" /> PLAY IN GROUP
            </button>
            <button
              onClick={() => startGame(Date.now(), "SOLO")}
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

  // 2. GROUP LOBBY (Vercel-Ready PeerJS)
  if (screen === "GROUP_LOBBY") {
    return (
      <div className={`h-screen w-screen flex items-center justify-center p-6 ${pageBg}`}>
        <div className={`max-w-lg w-full p-6 ${boxClass}`}>
          <h2 className="font-display text-3xl font-extrabold mb-1">PLAY_IN_GROUP // LIVE</h2>
          <p className="text-xs opacity-75 mb-5">Works directly on Vercel across any phone or laptop.</p>

          {!roomCode ? (
            <div className="space-y-4">
              <button
                onClick={handleCreateGroup}
                className="neo-btn w-full bg-acid text-black border-3 border-black py-3 font-display text-lg font-extrabold"
                style={{ boxShadow: "5px 5px 0px #000" }}
              >
                + CREATE GROUP ROOM
              </button>

              <div className="text-center text-xs font-bold opacity-60">— OR JOIN EXISTING —</div>

              <div className="flex gap-2">
                <input
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="4-CHAR CODE (E.G. X9K2)"
                  maxLength={4}
                  className="flex-1 bg-black text-white border-2 border-white px-3 py-2 font-mono font-extrabold uppercase"
                />
                <button onClick={handleJoinGroup} className="neo-btn bg-cyber text-black border-2 border-black px-5 font-extrabold">
                  JOIN
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-4 border-3 border-acid bg-black text-center">
                <div className="text-xs text-white/70">GROUP ROOM CODE:</div>
                <div className="flex items-center justify-center gap-3 my-1">
                  <span className="font-display text-5xl font-extrabold text-acid tracking-widest">{roomCode}</span>
                  <button
                    onClick={() => { navigator.clipboard.writeText(roomCode); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
                    className="bg-white/10 p-2 border border-white/30 hover:bg-acid hover:text-black"
                  >
                    {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <div className="border-2 border-current p-3">
                <div className="text-xs font-extrabold mb-2">PLAYERS IN LOBBY ({leaderboard.length}):</div>
                <div className="space-y-1 text-xs">
                  {leaderboard.map((p, i) => (
                    <div key={p.id || i} className="flex justify-between font-bold">
                      <span>&gt; {p.name} {p.isHost ? "(HOST)" : ""}</span>
                      <span className="text-cyber">READY</span>
                    </div>
                  ))}
                </div>
              </div>

              {isHost && (
                <button
                  onClick={() => {
                    const seed = Date.now();
                    syncRef.current.startMatch(seed);
                    startGame(seed, "GROUP");
                  }}
                  className="neo-btn w-full bg-cyber text-black border-3 border-black py-3 font-display text-xl font-extrabold"
                  style={{ boxShadow: "5px 5px 0px #000" }}
                >
                  START GROUP MATCH →
                </button>
              )}
            </div>
          )}

          {roomStatus && <div className="mt-3 text-xs font-bold text-cyanx">{roomStatus}</div>}
          <button onClick={() => { syncRef.current?.destroy(); setRoomCode(""); setScreen("BOOT"); }} className="mt-4 text-xs underline opacity-75 block">
            ← BACK TO MENU
          </button>
        </div>
      </div>
    );
  }

  // 3. MAIN GAMEPLAY WORKSPACE (Build Your Stax Left Sidebar + Cyberpunk Multi-Asset Desk)
  const activeStock = stocks[selectedTicker];

  return (
    <div className={`h-screen w-screen flex overflow-hidden relative ${pageBg} ${shaking ? "animate-shake" : ""}`}>
      <div className="crt-scanlines fixed inset-0 z-50" />
      <MalwarePopups popups={popups} onClose={(id) => setPopups((p) => p.filter((x) => x.id !== id))} />

      {sabotageStamp && (
        <div className="fixed inset-0 z-40 flex items-center justify-center pointer-events-none">
          <div className="bg-alert text-black border-4 border-black px-8 py-4 font-display text-3xl font-extrabold -rotate-2" style={{ boxShadow: "10px 10px 0px #000" }}>
            {sabotageStamp}
          </div>
        </div>
      )}

      {/* LEFT SIDEBAR (Build Your Stax Style HUD) */}
      <aside className={`w-72 border-r-4 border-current flex flex-col p-4 gap-4 shrink-0 ${isDark ? "bg-surface" : "bg-white"}`}>
        {/* Year Progress */}
        <div>
          <div className="flex justify-between items-baseline mb-1">
            <span className="font-display text-xl font-extrabold">YEAR {year} <span className="text-xs opacity-60">OF {TOTAL_YEARS}</span></span>
            <div className="flex gap-1">
              <button onClick={() => { setMuted(!muted); audioEngine.setMuted(!muted); }} className="border border-current p-1">
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
              <button onClick={() => setIsDark(!isDark)} className="border border-current px-1.5 text-[10px] font-bold">
                {isDark ? "LGT" : "DRK"}
              </button>
            </div>
          </div>
          <div className="h-3.5 w-full border-2 border-current bg-black overflow-hidden">
            <div className="h-full bg-acid transition-all duration-100" style={{ width: `${yearProgress}%` }} />
          </div>
          {salaryToast && (
            <div className="mt-1.5 bg-cyber text-black text-[11px] font-extrabold px-2 py-0.5 text-center animate-bounce">
              {salaryToast}
            </div>
          )}
        </div>

        {/* Pocket Cash & Overall Net Worth */}
        <div className="border-y-2 border-current py-3 space-y-2">
          <div>
            <div className="text-[11px] font-bold opacity-70">POCKET CASH (READY TO INVEST)</div>
            <div className="font-display text-3xl font-extrabold text-acid">₵{Math.round(cash).toLocaleString()}</div>
          </div>
          <div>
            <div className="text-[11px] font-bold opacity-70">OVERALL NET WORTH</div>
            <div className="font-display text-2xl font-extrabold text-cyber">₵{Math.round(netWorth).toLocaleString()}</div>
          </div>
          {yearlyRent > 0 && (
            <div className="text-[11px] font-bold text-cyanx">PASSIVE RENT: +₵{yearlyRent.toLocaleString()}/YR</div>
          )}
        </div>

        {/* Live Leaderboard */}
        <div className="flex-1 flex flex-col min-h-0">
          <div className="font-display text-xs font-extrabold flex items-center gap-1.5 mb-2">
            <Trophy className="w-4 h-4 text-acid" /> LIVE LEADERBOARD
          </div>
          <div className="space-y-1.5 overflow-y-auto text-xs">
            {sortedLB.map((p, idx) => (
              <div
                key={p.id || idx}
                className={`flex justify-between px-2 py-1.5 border-2 ${
                  p.name === playerName || p.id === "YOU" ? "border-acid bg-acid/15 font-extrabold" : "border-current/30"
                }`}
              >
                <span className="truncate">#{idx + 1} {p.name}</span>
                <span>₵{Math.round(p.netWorth).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Mini Portfolio Breakdown */}
        <div className="border-t-2 border-current pt-2 text-[11px] space-y-1">
          <div className="font-display font-extrabold flex items-center gap-1"><PieChart className="w-3.5 h-3.5" /> PORTFOLIO</div>
          <div className="flex justify-between"><span>VAULT (6%/YR)</span><span>₵{Math.round(vaultBalance).toLocaleString()}</span></div>
          <div className="flex justify-between"><span>REAL ESTATE</span><span>₵{Math.round(realEstateValue).toLocaleString()}</span></div>
          <div className="flex justify-between"><span>STOCKS</span><span>₵{Math.round(stocksValue).toLocaleString()}</span></div>
        </div>
      </aside>

      {/* RIGHT MAIN WORKSPACE */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Breaking News Ticker */}
        <div className="h-8 bg-acid text-black border-b-4 border-black overflow-hidden flex items-center shrink-0">
          <div className="bg-alert text-white font-display font-extrabold text-xs px-3 h-full flex items-center border-r-2 border-black">LIVE_NEWS</div>
          <div className="flex-1 overflow-hidden">
            <div className="animate-marquee font-mono text-xs font-extrabold uppercase whitespace-nowrap">
              <span className="mx-8">{newsText}</span>
              <span className="mx-8">{newsText}</span>
            </div>
          </div>
        </div>

        {/* Simple Asset Navigation Tabs */}
        <div className="grid grid-cols-4 border-b-4 border-current shrink-0">
          {[
            { id: "VAULT", label: "CYBER-VAULT", sub: "Safe 6% / yr", icon: Landmark },
            { id: "REAL_ESTATE", label: "REAL ESTATE", sub: "Passive Rent", icon: Building2 },
            { id: "STOCKS", label: "STOCK MARKET", sub: "High Growth", icon: TrendingUp },
            { id: "SABOTAGE", label: "HACK RIVALS", sub: "Cyber-Attacks", icon: Zap },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => { audioEngine.playClick(); setActiveTab(tab.id); }}
                className={`py-3 px-2 flex flex-col items-center justify-center border-r-2 border-current last:border-r-0 transition-colors ${
                  active ? "bg-acid text-black font-extrabold" : "hover:bg-white/10"
                }`}
              >
                <span className="font-display text-sm font-extrabold flex items-center gap-1.5">
                  <Icon className="w-4 h-4" /> {tab.label}
                </span>
                <span className="text-[10px] opacity-75">{tab.sub}</span>
              </button>
            );
          })}
        </div>

        {/* TAB CONTENT */}
        <div className="flex-1 p-4 min-h-0 overflow-y-auto">
          {/* TAB 1: CYBER-VAULT (Simple Savings Account like Build Your Stax) */}
          {activeTab === "VAULT" && (
            <div className={`max-w-lg mx-auto mt-8 p-8 text-center ${boxClass}`}>
              <Landmark className="w-12 h-12 mx-auto text-cyanx mb-2" />
              <h2 className="font-display text-3xl font-extrabold mb-1">CYBER-VAULT SAVINGS</h2>
              <p className="text-xs opacity-75 mb-6">Zero risk. Automatically earns <strong>+6% interest</strong> every Cyber-Year.</p>
              <div className="border-y-2 border-current py-4 mb-6">
                <div className="text-xs opacity-70">VAULT BALANCE</div>
                <div className="font-display text-4xl font-extrabold text-cyanx">₵{Math.round(vaultBalance).toLocaleString()}</div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button onClick={() => depositVault(1000)} className="neo-btn bg-cyber text-black border-3 border-black py-3 font-extrabold">DEPOSIT ₵1,000</button>
                <button onClick={() => depositVault(cash)} className="neo-btn bg-acid text-black border-3 border-black py-3 font-extrabold">DEPOSIT ALL</button>
                <button onClick={() => withdrawVault(1000)} className="neo-btn bg-white text-black border-3 border-black py-3 font-extrabold">WITHDRAW ₵1,000</button>
                <button onClick={() => withdrawVault(vaultBalance)} className="neo-btn bg-alert text-white border-3 border-black py-3 font-extrabold">WITHDRAW ALL</button>
              </div>
            </div>
          )}

          {/* TAB 2: REAL ESTATE */}
          {activeTab === "REAL_ESTATE" && (
            <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
              {REAL_ESTATE_LIST.map((prop) => (
                <div key={prop.id} className={`p-5 flex flex-col justify-between ${boxClass}`}>
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <Building2 className="w-6 h-6 text-acid" />
                      <span className="bg-cyanx text-black px-2 py-0.5 text-xs font-extrabold">OWNED: {properties[prop.id]}</span>
                    </div>
                    <h3 className="font-display text-xl font-extrabold">{prop.name}</h3>
                    <p className="text-xs opacity-75 mt-1 mb-4">{prop.desc}</p>
                    <div className="text-2xl font-extrabold text-acid mb-4">₵{prop.price.toLocaleString()}</div>
                  </div>
                  <div className="space-y-2">
                    <button
                      disabled={cash < prop.price}
                      onClick={() => buyProperty(prop)}
                      className="neo-btn w-full bg-cyber text-black border-2 border-black py-2.5 font-extrabold disabled:opacity-40"
                    >
                      BUY PROPERTY
                    </button>
                    {properties[prop.id] > 0 && (
                      <button
                        onClick={() => sellProperty(prop)}
                        className="neo-btn w-full bg-alert text-white border-2 border-black py-1.5 text-xs font-extrabold"
                      >
                        SELL (+₵{Math.round(prop.price * 0.9).toLocaleString()})
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 3: STOCK MARKET */}
          {activeTab === "STOCKS" && (
            <div className="h-full flex flex-col gap-3">
              <div className="grid grid-cols-3 gap-3 shrink-0">
                {Object.values(stocks).map((st) => {
                  const pct = ((st.price - st.openPrice) / st.openPrice) * 100;
                  const active = st.ticker === selectedTicker;
                  return (
                    <button
                      key={st.ticker}
                      onClick={() => { audioEngine.playClick(); setSelectedTicker(st.ticker); }}
                      className={`neo-btn p-2.5 text-left border-3 ${active ? "bg-acid text-black border-black" : isDark ? "bg-surface border-white" : "bg-white border-black"}`}
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-display font-extrabold">{st.ticker}</span>
                        <span className={`text-xs font-extrabold px-1 ${pct >= 0 ? "bg-cyber text-black" : "bg-alert text-white"}`}>
                          {pct >= 0 ? "+" : ""}{pct.toFixed(1)}%
                        </span>
                      </div>
                      <div className="text-lg font-extrabold">{signalJammed ? "0x4F#A" : `₵${st.price.toFixed(2)}`}</div>
                      <div className="text-[10px] opacity-75">HELD: {holdings[st.ticker].toFixed(1)} sh</div>
                    </button>
                  );
                })}
              </div>

              <div className={`flex-1 min-h-0 relative ${boxClass}`}>
                <CandlestickChart stock={activeStock} avgEntry={avgEntry[selectedTicker]} isDark={isDark} isJammed={signalJammed} />
              </div>

              <div className={`p-3 shrink-0 grid grid-cols-4 gap-2 ${boxClass} ${invertedUI ? "border-alert ring-4 ring-alert" : ""}`}>
                <button onClick={() => executeTrade("BUY", 0.25)} className={`neo-btn py-3 font-display font-extrabold text-sm border-2 border-black ${invertedUI ? "bg-alert text-white" : "bg-cyber text-black"}`}>{invertedUI ? "SELL 25%" : "BUY 25%"}</button>
                <button onClick={() => executeTrade("BUY", 1)} className={`neo-btn py-3 font-display font-extrabold text-sm border-2 border-black ${invertedUI ? "bg-alert text-white" : "bg-acid text-black"}`}>{invertedUI ? "SELL ALL" : "BUY ALL-IN"}</button>
                <button onClick={() => executeTrade("SELL", 0.5)} className={`neo-btn py-3 font-display font-extrabold text-sm border-2 border-black ${invertedUI ? "bg-cyber text-black" : "bg-alert text-white"}`}>{invertedUI ? "BUY 50%" : "SELL 50%"}</button>
                <button onClick={() => executeTrade("SELL", 1)} className={`neo-btn py-3 font-display font-extrabold text-sm border-2 border-black ${invertedUI ? "bg-acid text-black" : "bg-alert text-white"}`}>{invertedUI ? "BUY ALL" : "SELL ALL"}</button>
              </div>
            </div>
          )}

          {/* TAB 4: SABOTAGE DECK */}
          {activeTab === "SABOTAGE" && (
            <div className="max-w-md mx-auto h-full">
              <SabotageDeck cash={cash} cooldowns={cooldowns} onLaunch={handleLaunchSabotage} firewallActive={firewallActive} isDark={isDark} />
            </div>
          )}
        </div>
      </main>

      {/* 4. FINAL RESULTS MODAL */}
      {screen === "RESULT" && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
          <div className={`max-w-lg w-full p-6 text-center ${boxClass}`}>
            <div className="inline-block bg-acid text-black border-4 border-black px-6 py-2 font-display text-3xl font-extrabold mb-4 -rotate-1">
              10 YEARS COMPLETE!
            </div>
            <div className="text-xs opacity-75">YOUR FINAL NET WORTH</div>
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
              onClick={() => setScreen("BOOT")}
              className="neo-btn w-full bg-acid text-black border-3 border-black py-3 font-display text-xl font-extrabold"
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
