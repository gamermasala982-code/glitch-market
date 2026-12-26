import React, { useEffect, useRef } from "react";

export default function CandlestickChart({ stock, avgEntry, isDark, isJammed }) {
  const canvasRef = useRef(null);
  const stockRef = useRef(stock);
  const entryRef = useRef(avgEntry);
  stockRef.current = stock;
  entryRef.current = avgEntry;

  useEffect(() => {
    let rafId;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    const render = () => {
      const st = stockRef.current;
      if (!st || !canvas) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (canvas.width !== rect.width * dpr || canvas.height !== rect.height * dpr) {
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      const W = rect.width;
      const H = rect.height;
      const padRight = 72, padTop = 18, padBottom = 26;
      const chartW = W - padRight;
      const chartH = H - padTop - padBottom;

      ctx.fillStyle = isDark ? "#0B0B0D" : "#F4F4F0";
      ctx.fillRect(0, 0, W, H);

      const allCandles = [...st.candles, st.currentCandle];
      let minP = Infinity, maxP = -Infinity;
      allCandles.forEach((c) => {
        if (c.low < minP) minP = c.low;
        if (c.high > maxP) maxP = c.high;
      });
      if (entryRef.current > 0) {
        minP = Math.min(minP, entryRef.current);
        maxP = Math.max(maxP, entryRef.current);
      }
      const range = Math.max(maxP - minP, st.price * 0.04);
      minP -= range * 0.1;
      maxP += range * 0.1;

      const yOf = (p) => padTop + chartH - ((p - minP) / (maxP - minP)) * chartH;

      ctx.strokeStyle = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.1)";
      ctx.lineWidth = 1;
      ctx.font = "700 11px 'JetBrains Mono'";
      ctx.fillStyle = isDark ? "#999" : "#333";

      for (let i = 0; i <= 5; i++) {
        const y = padTop + (chartH / 5) * i;
        const priceVal = maxP - ((maxP - minP) / 5) * i;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(chartW, y);
        ctx.stroke();
        ctx.fillText(`₵${priceVal.toFixed(1)}`, chartW + 8, y + 4);
      }

      const stepX = chartW / Math.max(allCandles.length, 1);
      ctx.beginPath();
      allCandles.forEach((c, idx) => {
        const x = idx * stepX + stepX * 0.5;
        const y = yOf(c.close);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.lineTo((allCandles.length - 1) * stepX + stepX * 0.5, padTop + chartH);
      ctx.lineTo(stepX * 0.5, padTop + chartH);
      ctx.closePath();
      ctx.fillStyle = isDark ? "rgba(204,255,0,0.06)" : "rgba(0,0,0,0.05)";
      ctx.fill();

      const candleW = Math.max(4, stepX * 0.62);
      allCandles.forEach((c, idx) => {
        const x = idx * stepX + stepX * 0.5;
        const isUp = c.close >= c.open;
        const color = isUp ? "#00FF66" : "#FF2A4B";

        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, yOf(c.high));
        ctx.lineTo(x, yOf(c.low));
        ctx.stroke();

        const yOpen = yOf(c.open);
        const yClose = yOf(c.close);
        const top = Math.min(yOpen, yClose);
        const bodyH = Math.max(2, Math.abs(yClose - yOpen));
        ctx.fillStyle = color;
        ctx.fillRect(x - candleW / 2, top, candleW, bodyH);
        ctx.strokeStyle = "#000";
        ctx.lineWidth = 1;
        ctx.strokeRect(x - candleW / 2, top, candleW, bodyH);
      });

      if (entryRef.current > 0) {
        const ey = yOf(entryRef.current);
        ctx.save();
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = "#00F0FF";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, ey);
        ctx.lineTo(chartW, ey);
        ctx.stroke();
        ctx.fillStyle = "#00F0FF";
        ctx.fillRect(chartW + 2, ey - 9, padRight - 4, 18);
        ctx.fillStyle = "#000";
        ctx.fillText(`AVG ${entryRef.current.toFixed(0)}`, chartW + 5, ey + 4);
        ctx.restore();
      }

      const py = yOf(st.price);
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = "#CCFF00";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(chartW, py);
      ctx.stroke();
      ctx.fillStyle = "#CCFF00";
      ctx.fillRect(chartW + 2, py - 10, padRight - 4, 20);
      ctx.fillStyle = "#000";
      ctx.font = "800 11px 'JetBrains Mono'";
      ctx.fillText(`₵${st.price.toFixed(1)}`, chartW + 6, py + 4);
      ctx.restore();

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [isDark]);

  return (
    <div className="relative w-full h-full overflow-hidden">
      <canvas ref={canvasRef} className={`w-full h-full block transition-all duration-100 ${isJammed ? "blur-md contrast-200 scale-105" : ""}`} />
      {isJammed && (
        <div className="absolute inset-0 bg-alert/25 flex flex-col items-center justify-center pointer-events-none">
          <div className="bg-black text-alert border-4 border-alert px-6 py-3 font-display text-2xl font-extrabold tracking-tighter animate-pulse">
            0x4F#A // SIGNAL_JAMMED // 0xDEAD
          </div>
        </div>
      )}
    </div>
  );
}
