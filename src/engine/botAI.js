const BOT_SABOTAGES = [
  { id: "POPUP_FLOOD", cost: 1000 },
  { id: "INVERT_UI", cost: 1200 },
  { id: "SIGNAL_JAM", cost: 1500 },
  { id: "FAKE_NEWS", cost: 2000 },
];

export class CorpBotAI {
  constructor() {
    this.cash = 10000;
    this.holdings = { NEURO: 0, KRNOS: 0, VOID: 0 };
    this.avgEntry = { NEURO: 0, KRNOS: 0, VOID: 0 };
    this.lastActionTick = 0;
    this.lastSabotageTick = 0;
    this.queuedReaction = null;
  }

  getNetWorth(stocks) {
    let equity = 0;
    Object.keys(this.holdings).forEach((t) => {
      equity += this.holdings[t] * stocks[t].price;
    });
    return this.cash + equity;
  }

  reactToNews(warning, currentTick) {
    if (!warning) return;
    this.queuedReaction = {
      ticker: warning.ticker,
      action: warning.impact > 0 ? "BUY" : "SELL",
      executeTick: currentTick + 7 + Math.floor(Math.random() * 5),
    };
  }

  step(stocks, tickCount, onSabotagePlayer, onLog) {
    if (this.queuedReaction && tickCount >= this.queuedReaction.executeTick) {
      const { ticker, action } = this.queuedReaction;
      this.queuedReaction = null;
      const price = stocks[ticker].price;
      if (action === "BUY" && this.cash > 800) {
        const spend = this.cash * 0.65;
        const shares = spend / price;
        this.avgEntry[ticker] = (this.holdings[ticker] * this.avgEntry[ticker] + spend) / (this.holdings[ticker] + shares);
        this.holdings[ticker] += shares;
        this.cash -= spend;
        onLog(`CORP_BOT bought ₵${Math.round(spend).toLocaleString()} of ${ticker}`);
        return;
      } else if (action === "SELL" && this.holdings[ticker] > 0) {
        const proceeds = this.holdings[ticker] * price;
        this.cash += proceeds;
        this.holdings[ticker] = 0;
        this.avgEntry[ticker] = 0;
        onLog(`CORP_BOT dumped ${ticker} for ₵${Math.round(proceeds).toLocaleString()}`);
        return;
      }
    }

    if (tickCount - this.lastActionTick > 18 + Math.random() * 14) {
      this.lastActionTick = tickCount;
      const tickers = Object.keys(stocks);
      const pick = tickers[Math.floor(Math.random() * tickers.length)];
      const st = stocks[pick];

      if (this.holdings[pick] > 0) {
        const pnlPct = (st.price - this.avgEntry[pick]) / this.avgEntry[pick];
        if (pnlPct > 0.08 || pnlPct < -0.09 || st.momentum < -0.025) {
          const proceeds = this.holdings[pick] * st.price;
          this.cash += proceeds;
          this.holdings[pick] = 0;
          this.avgEntry[pick] = 0;
          onLog(`CORP_BOT sold ${pick} (${pnlPct >= 0 ? "+" : ""}${(pnlPct * 100).toFixed(1)}%)`);
          return;
        }
      }

      if (this.cash > 1200 && (st.momentum > 0.012 || st.price < st.basePrice * 0.92)) {
        const spend = Math.min(this.cash * 0.45, this.cash - 500);
        if (spend > 300) {
          const shares = spend / st.price;
          this.avgEntry[pick] = (this.holdings[pick] * this.avgEntry[pick] + spend) / (this.holdings[pick] + shares);
          this.holdings[pick] += shares;
          this.cash -= spend;
          onLog(`CORP_BOT bought ₵${Math.round(spend).toLocaleString()} of ${pick}`);
        }
      }
    }

    if (tickCount - this.lastSabotageTick > 110 && this.cash > 3200) {
      const affordable = BOT_SABOTAGES.filter((s) => s.cost <= this.cash - 1500);
      if (affordable.length > 0 && Math.random() < 0.35) {
        const atk = affordable[Math.floor(Math.random() * affordable.length)];
        this.cash -= atk.cost;
        this.lastSabotageTick = tickCount;
        onSabotagePlayer(atk.id);
        onLog(`CORP_BOT fired ${atk.id}!`);
      }
    }
  }
}
