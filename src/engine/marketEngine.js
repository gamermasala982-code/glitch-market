export function createSeededRandom(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const STOCK_CONFIGS = {
  NEURO: { ticker: "NEURO", name: "NeuroLink Corp", sector: "NEURAL TECH", basePrice: 120, volatility: 0.011, meanReversion: 0.015, color: "#00F0FF" },
  KRNOS: { ticker: "KRNOS", name: "Kronos Bio-Arms", sector: "MIL-BIOTECH", basePrice: 450, volatility: 0.024, meanReversion: 0.012, color: "#CCFF00" },
  VOID: { ticker: "VOID", name: "VoidNet DarkCloud", sector: "BLACK-AI", basePrice: 85, volatility: 0.042, meanReversion: 0.009, color: "#FF2A4B" },
};

const CATALYST_POOL = [
  { ticker: "NEURO", headline: "LEAK: NEURO CORTEX-9 APPROVED BY MEGACITY SENATE — +24% SURGE!", impact: 0.24 },
  { ticker: "NEURO", headline: "BREAKING: NEURO BRAIN-CHIP FIRMWARE BRICKS 40K USERS — DUMPING!", impact: -0.22 },
  { ticker: "KRNOS", headline: "BREAKING: KRNOS MECH RECALL — STOCK PLUMMETING!", impact: -0.32 },
  { ticker: "KRNOS", headline: "FLASH: KRNOS WINS ORBITAL DEFENSE CONTRACT — +34% PUMP!", impact: 0.34 },
  { ticker: "VOID", headline: "LEAK: VOID AI BREAKTHROUGH — +42% PARABOLIC SURGE!", impact: 0.42 },
  { ticker: "VOID", headline: "ALERT: VOID DARKCLOUD HACKED BY ZERO-DAY SYNDICATE — -38% CRASH!", impact: -0.38 },
];

export const FAKE_NEWS_POOL = [
  "BREAKING: NEURO BANKRUPTCY CONFIRMED — TRADING HALT IMMINENT!",
  "FLASH: KRNOS CEO ARRESTED FOR BIO-TREASON — LIQUIDATE NOW!",
  "ALERT: VOID SERVERS SEIZED BY SEC-BOTS — DELISTING IN 10 SECONDS!",
];

export class MarketEngine {
  constructor(seed = Date.now()) {
    this.rand = createSeededRandom(seed);
    this.tickCount = 0;
    this.ticksPerCandle = 15;
    this.nextCatalystTick = 90 + Math.floor(this.rand() * 40);
    this.pendingCatalyst = null;
    this.activeNews = "SYSTEM ONLINE // HIGH-FREQUENCY TERMINAL ARMED // 60S TO LIQUIDATION";
    this.stocks = {};

    Object.values(STOCK_CONFIGS).forEach((cfg) => {
      const candles = [];
      let p = cfg.basePrice;
      for (let i = 0; i < 24; i++) {
        const open = p;
        let high = open;
        let low = open;
        for (let s = 0; s < 5; s++) {
          const shock = (this.rand() - 0.5) * 2 * cfg.volatility;
          p = Math.max(cfg.basePrice * 0.25, p * (1 + shock));
          if (p > high) high = p;
          if (p < low) low = p;
        }
        candles.push({ open, high, low, close: p, volume: 100 + Math.floor(this.rand() * 400), ts: Date.now() - (24 - i) * 1500 });
      }
      this.stocks[cfg.ticker] = {
        ...cfg,
        price: p,
        openPrice: p,
        momentum: 0,
        candles,
        currentCandle: { open: p, high: p, low: p, close: p, volume: 50, ts: Date.now() },
      };
    });
  }

  gaussian() {
    let u = 0, v = 0;
    while (u === 0) u = this.rand();
    while (v === 0) v = this.rand();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  }

  step() {
    this.tickCount += 1;
    let triggeredWarning = null;
    let triggeredImpact = null;

    if (this.tickCount === this.nextCatalystTick - 15) {
      const ev = CATALYST_POOL[Math.floor(this.rand() * CATALYST_POOL.length)];
      this.pendingCatalyst = { ...ev, executeTick: this.nextCatalystTick };
      this.activeNews = ev.headline;
      triggeredWarning = this.pendingCatalyst;
    }

    if (this.pendingCatalyst && this.tickCount === this.pendingCatalyst.executeTick) {
      const st = this.stocks[this.pendingCatalyst.ticker];
      st.momentum += this.pendingCatalyst.impact * 0.45;
      st.price = Math.max(5, st.price * (1 + this.pendingCatalyst.impact * 0.55));
      triggeredImpact = this.pendingCatalyst;
      this.pendingCatalyst = null;
      this.nextCatalystTick = this.tickCount + 100 + Math.floor(this.rand() * 40);
    }

    Object.values(this.stocks).forEach((st) => {
      const z = this.gaussian();
      const meanRev = ((st.basePrice - st.price) / st.basePrice) * st.meanReversion;
      const drift = st.momentum * 0.25 + meanRev;
      const pctChange = drift + st.volatility * z * 0.45;

      st.momentum = st.momentum * 0.78 + pctChange * 0.3;
      st.price = Math.max(4, st.price * (1 + pctChange));

      const c = st.currentCandle;
      c.close = st.price;
      if (st.price > c.high) c.high = st.price;
      if (st.price < c.low) c.low = st.price;
      c.volume += Math.floor(15 + Math.abs(pctChange) * 5000);

      if (this.tickCount % this.ticksPerCandle === 0) {
        st.candles.push({ ...c });
        if (st.candles.length > 42) st.candles.shift();
        st.currentCandle = { open: st.price, high: st.price, low: st.price, close: st.price, volume: 20, ts: Date.now() };
      }
    });

    return { stocks: this.stocks, activeNews: this.activeNews, triggeredWarning, triggeredImpact };
  }
}
