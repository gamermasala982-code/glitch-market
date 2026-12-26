import React, { useEffect, useState } from "react";

export default function OrderBook({ stock, isDark, isJammed }) {
  const [levels, setLevels] = useState({ asks: [], bids: [] });

  useEffect(() => {
    const updateBook = () => {
      if (!stock) return;
      const p = stock.price;
      const mom = stock.momentum || 0;
      const asks = [];
      const bids = [];
      for (let i = 5; i >= 1; i--) {
        asks.push({ price: p + i * (p * 0.0022), vol: Math.floor((20 + Math.random() * 80) * (mom < 0 ? 1.4 : 0.85)) });
      }
      for (let i = 1; i <= 5; i++) {
        bids.push({ price: Math.max(1, p - i * (p * 0.0022)), vol: Math.floor((20 + Math.random() * 80) * (mom > 0 ? 1.4 : 0.85)) });
      }
      setLevels({ asks, bids });
    };
    updateBook();
    const id = setInterval(updateBook, 250);
    return () => clearInterval(id);
  }, [stock?.ticker, Math.round((stock?.price || 0) * 10)]);

  const scramble = (val) => (isJammed ? `0x${Math.floor(Math.random() * 9999).toString(16).toUpperCase()}` : val);

  return (
    <div className={`p-2.5 flex flex-col h-full text-xs ${isDark ? "bg-surface text-white" : "bg-white text-black"}`}>
      <div className="flex justify-between items-center border-b-2 border-current pb-1 mb-1.5 font-display font-extrabold tracking-tight">
        <span>ORDER_BOOK // DOM</span>
        <span className="text-[10px] px-1.5 py-0.5 bg-acid text-black">{stock?.ticker}</span>
      </div>
      <div className="flex-1 flex flex-col justify-end gap-0.5">
        {levels.asks.map((row, idx) => (
          <div key={idx} className="relative flex justify-between px-1 py-0.5 overflow-hidden">
            <div className="absolute right-0 top-0 bottom-0 bg-alert/25" style={{ width: `${Math.min(100, row.vol)}%` }} />
            <span className="relative text-alert font-bold">{scramble(`₵${row.price.toFixed(2)}`)}</span>
            <span className="relative opacity-80">{scramble(row.vol)}</span>
          </div>
        ))}
      </div>
      <div className="my-1 py-1 text-center font-extrabold border-y-2 border-current bg-acid text-black">
        {scramble(`₵${stock?.price.toFixed(2)}`)}
      </div>
      <div className="flex-1 flex flex-col gap-0.5">
        {levels.bids.map((row, idx) => (
          <div key={idx} className="relative flex justify-between px-1 py-0.5 overflow-hidden">
            <div className="absolute right-0 top-0 bottom-0 bg-cyber/25" style={{ width: `${Math.min(100, row.vol)}%` }} />
            <span className="relative text-cyber font-bold">{scramble(`₵${row.price.toFixed(2)}`)}</span>
            <span className="relative opacity-80">{scramble(row.vol)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
