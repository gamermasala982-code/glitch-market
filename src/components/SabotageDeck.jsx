import React from "react";
import { Shield, Zap, Radio, AlertTriangle, RefreshCw } from "lucide-react";

export const SABOTAGE_ITEMS = [
  { id: "POPUP_FLOOD", label: "POPUP_FLOOD", cost: 1000, cd: 8000, icon: AlertTriangle, desc: "5 Malware Popups" },
  { id: "INVERT_UI", label: "INVERT_UI", cost: 1200, cd: 9000, icon: RefreshCw, desc: "Swap Buy/Sell 5s" },
  { id: "SIGNAL_JAM", label: "SIGNAL_JAM", cost: 1500, cd: 10000, icon: Radio, desc: "Blur & Hex Chart 4s" },
  { id: "FAKE_NEWS", label: "FAKE_NEWS", cost: 2000, cd: 12000, icon: Zap, desc: "Spoof Crash Alert" },
  { id: "FIREWALL", label: "FIREWALL", cost: 1000, cd: 10000, icon: Shield, desc: "Reflect Attack 6s", defense: true },
];

export default function SabotageDeck({ cash, cooldowns, onLaunch, firewallActive, isDark }) {
  const now = Date.now();
  return (
    <div className={`p-2.5 flex flex-col h-full ${isDark ? "bg-surface text-white" : "bg-white text-black"}`}>
      <div className="flex justify-between items-center border-b-2 border-current pb-1 mb-2 font-display font-extrabold text-xs">
        <span>CYBER_WARFARE // DECK</span>
        {firewallActive && <span className="bg-cyanx text-black px-1.5 py-0.5 text-[10px] animate-pulse">SHIELD UP</span>}
      </div>
      <div className="flex-1 flex flex-col gap-2 overflow-hidden">
        {SABOTAGE_ITEMS.map((item) => {
          const Icon = item.icon;
          const cdEnd = cooldowns[item.id] || 0;
          const remaining = Math.max(0, cdEnd - now);
          const pct = (remaining / item.cd) * 100;
          const disabled = cash < item.cost || remaining > 0;
          return (
            <button
              key={item.id}
              disabled={disabled}
              onClick={() => onLaunch(item)}
              className={`neo-btn relative w-full text-left px-2.5 py-1.5 border-2 font-bold overflow-hidden ${
                item.defense ? "border-cyanx bg-cyanx/15 text-cyanx" : "border-alert bg-alert/15 text-alert"
              } ${disabled ? "opacity-40 cursor-not-allowed" : "hover:bg-acid hover:text-black hover:border-black cursor-pointer"}`}
              style={{ boxShadow: disabled ? "none" : "4px 4px 0px currentColor" }}
            >
              {remaining > 0 && <div className="absolute inset-y-0 left-0 bg-current opacity-25 pointer-events-none" style={{ width: `${pct}%` }} />}
              <div className="relative flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-display font-extrabold">
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </span>
                <span className="font-mono text-[11px]">₵{item.cost.toLocaleString()}</span>
              </div>
              <div className="relative text-[10px] opacity-80 flex justify-between">
                <span>{item.desc}</span>
                {remaining > 0 && <span>{(remaining / 1000).toFixed(1)}s</span>}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
