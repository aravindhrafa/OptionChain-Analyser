import { useState, useEffect } from "react";

// ─── DATA ──────────────────────────────────────────────────────────────────────
const STOCKS = [
  'ADANIENT','ADANIPORTS','APOLLOHOSP','ASIANPAINT','AXISBANK',
  'BAJAJ-AUTO','BAJFINANCE','BAJAJFINSV','BPCL','BHARTIARTL',
  'BRITANNIA','CIPLA','COALINDIA','DIVISLAB','DRREDDY',
  'EICHERMOT','ETERNAL','GRASIM','HCLTECH','HDFCBANK',
  'HDFCLIFE','HEROMOTOCO','HINDALCO','HINDUNILVR','ICICIBANK',
  'ITC','INDUSINDBK','INFY','JSWSTEEL','KOTAKBANK',
  'LT','M&M','MARUTI','NTPC','NESTLEIND',
  'ONGC','POWERGRID','RELIANCE','SBILIFE','SHRIRAMFIN',
  'SBIN','SUNPHARMA','TCS','TATACONSUM','TATAMOTORS',
  'TATASTEEL','TECHM','TITAN','TRENT','ULTRACEMCO','WIPRO'
];

const SECTORS = {
  ADANIENT:'Conglomerate',ADANIPORTS:'Infra',APOLLOHOSP:'Healthcare',
  ASIANPAINT:'Paints',AXISBANK:'Banking','BAJAJ-AUTO':'Auto',
  BAJFINANCE:'NBFC',BAJAJFINSV:'Finance',BPCL:'Oil & Gas',
  BHARTIARTL:'Telecom',BRITANNIA:'FMCG',CIPLA:'Pharma',
  COALINDIA:'Mining',DIVISLAB:'Pharma',DRREDDY:'Pharma',
  EICHERMOT:'Auto',ETERNAL:'Consumer',GRASIM:'Cement',
  HCLTECH:'IT',HDFCBANK:'Banking',HDFCLIFE:'Insurance',
  HEROMOTOCO:'Auto',HINDALCO:'Metals',HINDUNILVR:'FMCG',
  ICICIBANK:'Banking',ITC:'FMCG',INDUSINDBK:'Banking',
  INFY:'IT',JSWSTEEL:'Steel',KOTAKBANK:'Banking',
  LT:'Infra','M&M':'Auto',MARUTI:'Auto',NTPC:'Power',
  NESTLEIND:'FMCG',ONGC:'Oil & Gas',POWERGRID:'Power',
  RELIANCE:'Conglomerate',SBILIFE:'Insurance',SHRIRAMFIN:'NBFC',
  SBIN:'Banking',SUNPHARMA:'Pharma',TCS:'IT',
  TATACONSUM:'FMCG',TATAMOTORS:'Auto',TATASTEEL:'Steel',
  TECHM:'IT',TITAN:'Consumer',TRENT:'Retail',
  ULTRACEMCO:'Cement',WIPRO:'IT'
};

const LOT_SIZES = {
  RELIANCE:250,TCS:150,HDFCBANK:550,INFY:300,ICICIBANK:700,
  SBIN:1500,AXISBANK:625,KOTAKBANK:400,HCLTECH:350,WIPRO:1500,
  BAJFINANCE:125,MARUTI:100,LT:225,ASIANPAINT:200,HINDUNILVR:300,
  SUNPHARMA:700,BHARTIARTL:475,TITAN:375,NTPC:4500,ONGC:1925,
  DEFAULT:500
};

// ─── HELPERS ───────────────────────────────────────────────────────────────────
const sentColor = s => {
  if (!s) return '#3d5275';
  const u = s.toUpperCase();
  if (u === 'BULLISH' || u === 'POSITIVE') return '#00e87a';
  if (u === 'BEARISH' || u === 'NEGATIVE') return '#ff2d55';
  return '#ffb800';
};

const fmtNum = n => n >= 0 ? `+${n.toFixed(0)}` : n.toFixed(0);

function calcSignal(newsScore, pcr, ceOI, peOI) {
  let optScore = 0;
  const p = parseFloat(pcr), c = parseFloat(ceOI), pe = parseFloat(peOI);
  if (!isNaN(p)) {
    if (p > 1.3) optScore += 35;
    else if (p > 1.0) optScore += 15;
    else if (p < 0.7) optScore -= 35;
    else if (p < 1.0) optScore -= 15;
  }
  if (!isNaN(c) && !isNaN(pe) && c > 0) {
    const r = pe / c;
    if (r > 1.25) optScore += 25;
    else if (r > 1.05) optScore += 10;
    else if (r < 0.75) optScore -= 25;
    else if (r < 0.95) optScore -= 10;
  }
  const combined = Math.round((newsScore || 0) * 0.60 + optScore * 0.40);
  return { combined: Math.max(-100, Math.min(100, combined)), optScore };
}

function getSetup(combined, iv) {
  const ivHigh = parseFloat(iv) > 60;
  const ivLow  = parseFloat(iv) < 30;
  if (combined > 45) return {
    label: ivHigh ? 'Bull Put Spread' : 'Long Call / Bull Call Spread',
    dir: 'BULLISH', color: '#00e87a', risk: ivHigh ? 'Defined Risk' : 'Medium',
    steps: ivHigh
      ? ['Sell 1 OTM Put (1-2 strikes below ATM)', 'Buy 1 further OTM Put (hedge)', 'Target: Full premium received', 'SL: Debit > 2× premium collected']
      : ['Buy ATM Call (nearest expiry)', 'Target: 1:2.5 Risk:Reward ratio', 'SL: Below nearest support level', 'Book 50% profit at 1:1, trail rest'],
    note: ivHigh ? 'High IV: Sell premium. Collect credit while staying bullish directionally.' : ivLow ? 'Low IV: Options cheap — ideal time to buy calls.' : 'Strong bullish confluence. Directional call buying.'
  };
  if (combined < -45) return {
    label: ivHigh ? 'Bear Call Spread' : 'Long Put / Bear Put Spread',
    dir: 'BEARISH', color: '#ff2d55', risk: ivHigh ? 'Defined Risk' : 'Medium',
    steps: ivHigh
      ? ['Sell 1 OTM Call (1-2 strikes above ATM)', 'Buy 1 further OTM Call (hedge)', 'Target: Full premium received', 'SL: Debit > 2× premium collected']
      : ['Buy ATM Put (nearest expiry)', 'Target: 1:2.5 Risk:Reward ratio', 'SL: Above nearest resistance level', 'Book 50% profit at 1:1, trail rest'],
    note: ivHigh ? 'High IV: Sell credit spread. Decay + direction aligned.' : 'Strong bearish. Put buying with strict stop-loss.'
  };
  if (Math.abs(combined) < 25 && ivHigh) return {
    label: 'Iron Condor / Short Straddle',
    dir: 'NEUTRAL', color: '#ffb800', risk: 'Defined / High',
    steps: ['Sell ATM Call + ATM Put (straddle)', 'OR: Buy wings for Iron Condor (safer)', 'Target: 30-50% of premium collected', 'SL: If price breaks breakeven points'],
    note: 'Neutral + High IV = premium selling opportunity. Monitor delta daily.'
  };
  return {
    label: '⚠ WAIT — No Clear Edge',
    dir: 'NEUTRAL', color: '#ffb800', risk: 'No Trade',
    steps: ['Insufficient signal strength', 'Wait for news or price confirmation', 'Review options OI buildup at key strikes', 'Re-analyze post major market events'],
    note: 'Conflicting signals. Preserve capital — no trade is a valid position.'
  };
}

// ─── MAIN COMPONENT ────────────────────────────────────────────────────────────
export default function App() {
  const [stock, setStock]       = useState('RELIANCE');
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState(null);
  const [opts, setOpts]         = useState({ pcr:'', maxPain:'', ceOI:'', peOI:'', iv:'', dte:'' });
  const [trades, setTrades]     = useState([]);
  const [btNotes, setBtNotes]   = useState([]);
  const [tab, setTab]           = useState('signal');
  const [now, setNow]           = useState(new Date());
  const [noteText, setNoteText] = useState('');
  const [tradeForm, setTradeForm] = useState({
    date: new Date().toISOString().split('T')[0],
    type:'CE', strike:'', expiry:'', buy:'', sell:'', lots:'1', status:'OPEN', sentiment:'BULLISH'
  });

  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);

  // ── ANALYZE ──────────────────────────────────────────────────────────────────
  async function analyze() {
    setLoading(true); setError(null); setAnalysis(null);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          tools: [{ type: "web_search_20250305", name: "web_search" }],
          system: `You are a senior equity analyst for Indian stock markets (NSE/BSE). When given a stock symbol, search for the latest news, earnings, analyst ratings, FII/DII activity, regulatory developments, and corporate actions.

Return ONLY a valid JSON object — no markdown, no backticks, no explanations before or after. Use this exact format:
{
  "sentiment": "BULLISH",
  "score": 72,
  "news": [
    {"headline": "...", "source": "ET Markets", "impact": "POSITIVE", "summary": "One concise sentence.", "date": "Apr 19, 2026"}
  ],
  "keyDrivers": ["Strong Q4 PAT growth", "FII net buyers for 3rd day"],
  "riskFactors": ["Global headwinds", "Rising input costs"],
  "shortTermOutlook": "1-2 sentence view for next 5-10 trading sessions.",
  "technicalNote": "Key support at X, resistance at Y based on news-implied levels.",
  "analystConsensus": "BUY / HOLD / SELL"
}

Score: -100 (extreme bearish) to +100 (extreme bullish). Include 4-6 news items. Impact must be POSITIVE, NEGATIVE, or NEUTRAL. Be concise and factual.`,
          messages: [{
            role: "user",
            content: `Search and analyze the latest news, earnings reports, analyst upgrades/downgrades, FII/DII flows, regulatory news, and corporate announcements for ${stock} (NSE India listed). Today is ${now.toLocaleDateString('en-IN')}. Return JSON analysis only.`
          }]
        })
      });
      if (!res.ok) throw new Error(`API error ${res.status}`);
      const d = await res.json();
      const text = d.content.filter(b => b.type === 'text').map(b => b.text).join('');
      const match = text.match(/\{[\s\S]*\}/);
      if (!match) throw new Error('Could not parse AI response');
      const parsed = JSON.parse(match[0]);
      setAnalysis({ ...parsed, stock, ts: now.toLocaleTimeString('en-IN') });
    } catch(e) { setError(e.message); }
    setLoading(false);
  }

  // ── TRADE LOG ─────────────────────────────────────────────────────────────────
  function addTrade() {
    if (!tradeForm.strike || !tradeForm.buy) return;
    const b = parseFloat(tradeForm.buy), s = parseFloat(tradeForm.sell);
    const l = parseInt(tradeForm.lots) || 1;
    const ls = LOT_SIZES[stock] || LOT_SIZES.DEFAULT;
    const pnl = tradeForm.status === 'CLOSED' && !isNaN(b) && !isNaN(s) ? (s - b) * l * ls : null;
    const pnlPct = (!isNaN(b) && !isNaN(s) && b > 0) ? ((s - b) / b * 100).toFixed(1) : null;
    setTrades(prev => [{ ...tradeForm, stock, id: Date.now(), pnl, pnlPct, lotSize: ls }, ...prev]);
    setTradeForm(f => ({ ...f, strike:'', buy:'', sell:'', expiry:'', status:'OPEN' }));
  }

  function closeTrade(id) {
    const sellStr = prompt('Enter sell price:');
    if (!sellStr) return;
    const sellP = parseFloat(sellStr);
    setTrades(prev => prev.map(t => {
      if (t.id !== id) return t;
      const b = parseFloat(t.buy), l = parseInt(t.lots) || 1;
      const pnl = (sellP - b) * l * t.lotSize;
      return { ...t, sell: sellStr, status: 'CLOSED', pnl, pnlPct: ((sellP - b) / b * 100).toFixed(1) };
    }));
  }

  function addNote() {
    if (!noteText.trim()) return;
    setBtNotes(prev => [{ id: Date.now(), date: now.toLocaleDateString('en-IN'), stock, text: noteText, sentiment: analysis?.sentiment || 'N/A', score: analysis?.score || 0 }, ...prev]);
    setNoteText('');
  }

  // ── DERIVED ───────────────────────────────────────────────────────────────────
  const { combined, optScore } = calcSignal(analysis?.score, opts.pcr, opts.ceOI, opts.peOI);
  const setup = getSetup(combined, opts.iv);
  const totalPnL = trades.reduce((s, t) => s + (t.pnl || 0), 0);
  const closedTrades = trades.filter(t => t.status === 'CLOSED');
  const winTrades = closedTrades.filter(t => t.pnl > 0).length;
  const winRate = closedTrades.length ? ((winTrades / closedTrades.length) * 100).toFixed(0) : null;

  // ── DESIGN TOKENS ─────────────────────────────────────────────────────────────
  const C = {
    bg:'#060a12', card:'#0b1120', card2:'#0e1528',
    border:'#172030', border2:'#1e2d45',
    green:'#00e87a', red:'#ff2d55', amber:'#ffb800', blue:'#3d8bff', purple:'#a855f7',
    text:'#b8cce0', muted:'#3d5270', dim:'#28384f',
    mono:"'IBM Plex Mono', 'Courier New', monospace",
    cond:"'Barlow Condensed', 'Arial Narrow', sans-serif",
  };

  const card = { background: C.card, border: `1px solid ${C.border}`, borderRadius: '8px', padding: '16px' };
  const inp = { background: C.bg, border: `1px solid ${C.border2}`, borderRadius: '5px', color: C.text, fontFamily: C.mono, fontSize: '12px', padding: '8px 10px', width: '100%', outline: 'none', boxSizing: 'border-box' };
  const lbl = { fontSize: '10px', letterSpacing: '2px', color: C.muted, textTransform: 'uppercase', marginBottom: '5px', display: 'block' };
  const Btn = ({ onClick, children, color = C.blue, disabled, full }) => (
    <button onClick={onClick} disabled={disabled} style={{ background: color, border: 'none', borderRadius: '5px', color: '#000', fontFamily: C.cond, fontSize: '14px', fontWeight: 800, letterSpacing: '1px', padding: '9px 18px', cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.5 : 1, width: full ? '100%' : 'auto', transition: 'opacity 0.15s' }}>
      {children}
    </button>
  );

  // ── PCR/OI SIGNALS ────────────────────────────────────────────────────────────
  const pcrNum = parseFloat(opts.pcr);
  const pcrSignal = !isNaN(pcrNum) ? (pcrNum > 1.3 ? { t:'STRONG BULLISH', c: C.green } : pcrNum > 1.0 ? { t:'MILD BULLISH', c: C.green } : pcrNum < 0.7 ? { t:'STRONG BEARISH', c: C.red } : pcrNum < 1.0 ? { t:'MILD BEARISH', c: C.red } : { t:'NEUTRAL', c: C.amber }) : null;
  const oiRatio = !isNaN(parseFloat(opts.ceOI)) && !isNaN(parseFloat(opts.peOI)) && parseFloat(opts.ceOI) > 0 ? (parseFloat(opts.peOI) / parseFloat(opts.ceOI)) : null;
  const ivNum = parseFloat(opts.iv);
  const ivSignal = !isNaN(ivNum) ? (ivNum > 65 ? { t:'HIGH — Sell premium', c: C.red } : ivNum < 30 ? { t:'LOW — Buy options', c: C.green } : { t:'NORMAL', c: C.amber }) : null;

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <div style={{ minHeight:'100vh', background: C.bg, color: C.text, fontFamily: C.mono, padding:'14px', fontSize:'12px' }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&family=Barlow+Condensed:wght@400;500;600;700;900&display=swap');
        * { box-sizing: border-box; }
        select option { background: #0b1120; color: #b8cce0; }
        ::-webkit-scrollbar { width:4px; height:4px; }
        ::-webkit-scrollbar-track { background:#060a12; }
        ::-webkit-scrollbar-thumb { background:#172030; border-radius:2px; }
        input:focus, select:focus { border-color:#3d8bff !important; outline:none; }
        .tab-btn { background:none; border:none; cursor:pointer; font-family:'IBM Plex Mono',monospace; font-size:11px; letter-spacing:1px; padding:8px 16px; border-bottom:2px solid transparent; transition:all 0.15s; }
        .tab-btn.active { border-bottom-color:#3d8bff; color:#3d8bff; }
        .tab-btn:not(.active) { color:#3d5270; }
        .tab-btn:hover:not(.active) { color:#b8cce0; }
        .flash { animation: flashIn 0.4s ease; }
        @keyframes flashIn { from { opacity:0; transform:translateY(4px); } to { opacity:1; transform:translateY(0); } }
      `}</style>

      {/* ── HEADER ─────────────────────────────────────────────────────────── */}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', borderBottom:`1px solid ${C.border}`, paddingBottom:'12px', marginBottom:'14px', flexWrap:'wrap', gap:'8px' }}>
        <div>
          <div style={{ fontFamily: C.cond, fontSize:'30px', fontWeight:900, letterSpacing:'6px', color: C.green, lineHeight:1, textShadow:`0 0 30px ${C.green}44` }}>
            NIFTY 50 SENTINEL
          </div>
          <div style={{ fontSize:'10px', color: C.muted, letterSpacing:'2px', marginTop:'3px' }}>
            NEWS SENTIMENT ×️ OPTIONS CHAIN × SMART MONEY TRACKER
          </div>
        </div>
        <div style={{ textAlign:'right' }}>
          <div style={{ color: C.green, fontWeight:600 }}>{now.toLocaleTimeString('en-IN')} IST</div>
          <div style={{ fontSize:'10px', color: C.muted }}>{now.toLocaleDateString('en-IN', { weekday:'short', day:'2-digit', month:'short', year:'numeric' })}</div>
          <div style={{ fontSize:'10px', color: C.amber, marginTop:'2px' }}>⬤ NSE F&O Tracker — Educational Use Only</div>
        </div>
      </div>

      {/* ── STOCK SELECTOR BAR ─────────────────────────────────────────────── */}
      <div style={{ display:'flex', gap:'8px', marginBottom:'14px', alignItems:'center', flexWrap:'wrap' }}>
        <div style={{ flex:'0 0 auto' }}>
          <span style={{ ...lbl, marginBottom:'3px' }}>Select Stock</span>
          <select value={stock} onChange={e => setStock(e.target.value)} style={{ ...inp, width:'180px' }}>
            {STOCKS.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div style={{ flex:'0 0 auto', marginTop:'16px' }}>
          <div style={{ background:'#172030', border:`1px solid ${C.border2}`, borderRadius:'5px', padding:'7px 12px', fontSize:'11px', color: C.blue }}>
            {SECTORS[stock] || '—'}
          </div>
        </div>
        <div style={{ flex:'0 0 auto', marginTop:'16px' }}>
          <div style={{ background:'#172030', border:`1px solid ${C.border2}`, borderRadius:'5px', padding:'7px 12px', fontSize:'11px', color: C.muted }}>
            Lot: {LOT_SIZES[stock] || LOT_SIZES.DEFAULT}
          </div>
        </div>
        <div style={{ flex:'0 0 auto', marginTop:'16px' }}>
          <Btn onClick={analyze} disabled={loading} color={C.green}>
            {loading ? '● SCANNING...' : '▶ ANALYZE NEWS'}
          </Btn>
        </div>
        {analysis && <div style={{ marginTop:'16px', fontSize:'10px', color: C.muted }}>Last updated: {analysis.ts}</div>}
        {error && <div style={{ marginTop:'16px', fontSize:'11px', color: C.red, maxWidth:'300px' }}>⚠ {error}</div>}
      </div>

      {/* ── MAIN GRID ──────────────────────────────────────────────────────── */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:'12px', marginBottom:'12px' }}>

        {/* ── PANEL 1: NEWS SENTIMENT ──────────────────────────────────────── */}
        <div style={card}>
          <div style={{ fontSize:'11px', letterSpacing:'2px', color: sentColor(analysis?.sentiment), marginBottom:'12px', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
            <span>▲ NEWS SENTIMENT</span>
            {analysis && <span style={{ fontSize:'10px', color: C.muted }}>{analysis.stock}</span>}
          </div>

          {!analysis && !loading && (
            <div style={{ color: C.muted, textAlign:'center', padding:'40px 0', lineHeight:2 }}>
              Select a stock above<br />and click ▶ ANALYZE NEWS<br />to fetch live sentiment
            </div>
          )}

          {loading && (
            <div style={{ textAlign:'center', padding:'40px 0' }}>
              <div style={{ fontFamily: C.cond, fontSize:'18px', letterSpacing:'3px', color: C.amber }}>SCANNING MARKETS...</div>
              <div style={{ color: C.muted, marginTop:'8px', fontSize:'11px', lineHeight:1.8 }}>
                ET Markets · Moneycontrol · NSE Filings<br />Searching analyst reports & FII data...
              </div>
            </div>
          )}

          {analysis && !loading && (
            <div className="flash">
              {/* Score row */}
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'10px' }}>
                <div style={{ fontFamily: C.cond, fontSize:'26px', fontWeight:900, color: sentColor(analysis.sentiment), letterSpacing:'2px' }}>
                  {analysis.sentiment}
                </div>
                <div style={{ textAlign:'right' }}>
                  <div style={{ fontSize:'24px', fontWeight:600, color: sentColor(analysis.sentiment) }}>
                    {analysis.score > 0 ? '+' : ''}{analysis.score}
                  </div>
                  <div style={{ fontSize:'9px', color: C.muted }}>SCORE /100</div>
                </div>
              </div>

              {/* Score bar */}
              <div style={{ background:'#060a12', borderRadius:'3px', height:'6px', marginBottom:'12px', overflow:'hidden' }}>
                <div style={{
                  height:'100%', borderRadius:'3px', transition:'width 0.6s ease',
                  background: sentColor(analysis.sentiment),
                  width: `${Math.abs(analysis.score)}%`,
                  marginLeft: analysis.score < 0 ? `${100 - Math.abs(analysis.score)}%` : '0'
                }} />
              </div>

              {/* Analyst consensus */}
              {analysis.analystConsensus && (
                <div style={{ marginBottom:'10px', display:'flex', gap:'8px', alignItems:'center' }}>
                  <span style={{ fontSize:'10px', color: C.muted, letterSpacing:'1px' }}>ANALYST CONSENSUS:</span>
                  <span style={{ fontFamily: C.cond, fontWeight:700, fontSize:'14px', color: analysis.analystConsensus === 'BUY' ? C.green : analysis.analystConsensus === 'SELL' ? C.red : C.amber }}>
                    {analysis.analystConsensus}
                  </span>
                </div>
              )}

              {/* News items */}
              <div style={{ display:'flex', flexDirection:'column', gap:'7px', maxHeight:'260px', overflowY:'auto', marginBottom:'12px' }}>
                {(analysis.news || []).map((n, i) => (
                  <div key={i} style={{ background: C.card2, borderRadius:'5px', padding:'8px 10px', borderLeft:`2px solid ${sentColor(n.impact)}` }}>
                    <div style={{ fontSize:'11px', color: C.text, marginBottom:'3px', lineHeight:1.4 }}>{n.headline}</div>
                    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                      <span style={{ fontSize:'10px', color: C.muted }}>{n.source} · {n.date}</span>
                      <span style={{ fontSize:'9px', color: sentColor(n.impact), letterSpacing:'1px' }}>{n.impact}</span>
                    </div>
                    {n.summary && <div style={{ fontSize:'10px', color: C.muted, marginTop:'3px', lineHeight:1.4 }}>{n.summary}</div>}
                  </div>
                ))}
              </div>

              {/* Key drivers + risks */}
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'8px', marginBottom:'10px' }}>
                {analysis.keyDrivers?.length > 0 && (
                  <div>
                    <span style={{ ...lbl, color: C.green }}>CATALYSTS</span>
                    {analysis.keyDrivers.map((d, i) => <div key={i} style={{ fontSize:'10px', color: C.green, marginBottom:'2px' }}>↑ {d}</div>)}
                  </div>
                )}
                {analysis.riskFactors?.length > 0 && (
                  <div>
                    <span style={{ ...lbl, color: C.red }}>RISKS</span>
                    {analysis.riskFactors.map((r, i) => <div key={i} style={{ fontSize:'10px', color: C.red, marginBottom:'2px' }}>↓ {r}</div>)}
                  </div>
                )}
              </div>

              {analysis.shortTermOutlook && (
                <div style={{ background: C.card2, padding:'8px 10px', borderRadius:'5px', borderLeft:`2px solid ${C.blue}`, marginBottom:'8px' }}>
                  <span style={{ ...lbl, color: C.blue }}>SHORT-TERM OUTLOOK (5-10 SESSIONS)</span>
                  <div style={{ fontSize:'11px', color: C.text, lineHeight:1.5 }}>{analysis.shortTermOutlook}</div>
                </div>
              )}
              {analysis.technicalNote && (
                <div style={{ fontSize:'10px', color: C.muted, borderTop:`1px solid ${C.border}`, paddingTop:'8px' }}>
                  📊 {analysis.technicalNote}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── PANEL 2: OPTIONS CHAIN INPUT ─────────────────────────────────── */}
        <div style={card}>
          <div style={{ fontSize:'11px', letterSpacing:'2px', color: C.blue, marginBottom:'4px' }}>◆ OPTIONS CHAIN DATA</div>
          <div style={{ fontSize:'10px', color: C.muted, marginBottom:'14px' }}>
            Source: NSE India → F&O → Option Chain → {stock}
          </div>

          <div style={{ display:'flex', flexDirection:'column', gap:'12px' }}>
            {[
              { key:'pcr',     label:'Put-Call Ratio (PCR)',         hint:'e.g. 1.25  ·  >1.2 Bullish  /  <0.8 Bearish' },
              { key:'maxPain', label:'Max Pain Strike (₹)',          hint:'Price stock gravitates to on expiry' },
              { key:'ceOI',    label:'Total CE Open Interest (Lacs)', hint:'Sum of all call strikes OI' },
              { key:'peOI',    label:'Total PE Open Interest (Lacs)', hint:'Sum of all put strikes OI' },
              { key:'iv',      label:'IV Percentile (%)',             hint:'<30 Buy options  ·  >65 Sell premium' },
              { key:'dte',     label:'Days to Expiry (DTE)',          hint:'Remaining days in current series' },
            ].map(f => (
              <div key={f.key}>
                <span style={lbl}>{f.label}</span>
                <input
                  type="number" step="any"
                  placeholder={f.hint}
                  value={opts[f.key]}
                  onChange={e => setOpts(o => ({ ...o, [f.key]: e.target.value }))}
                  style={inp}
                />
              </div>
            ))}
          </div>

          {/* Signal Interpretation */}
          <div style={{ marginTop:'14px', background: C.card2, borderRadius:'6px', padding:'12px' }}>
            <span style={{ ...lbl, color: C.amber }}>SMART MONEY READING</span>

            {pcrSignal && (
              <div style={{ marginBottom:'6px' }}>
                <span style={{ color: C.muted, fontSize:'10px' }}>PCR {opts.pcr}: </span>
                <span style={{ color: pcrSignal.c, fontSize:'11px', fontWeight:600 }}>{pcrSignal.t}</span>
                <div style={{ fontSize:'10px', color: C.muted, marginTop:'2px' }}>
                  {parseFloat(opts.pcr) > 1.1 ? 'Heavy put writing → Market makers see support' : parseFloat(opts.pcr) < 0.9 ? 'Heavy call writing → Resistance overhead' : 'Balanced positioning'}
                </div>
              </div>
            )}

            {oiRatio !== null && (
              <div style={{ marginBottom:'6px' }}>
                <span style={{ color: C.muted, fontSize:'10px' }}>PE/CE OI Ratio: </span>
                <span style={{ color: oiRatio > 1.1 ? C.green : oiRatio < 0.9 ? C.red : C.amber, fontSize:'11px', fontWeight:600 }}>
                  {oiRatio.toFixed(2)} — {oiRatio > 1.25 ? 'Put buildup = Strong SUPPORT' : oiRatio > 1.05 ? 'Mild support' : oiRatio < 0.75 ? 'Call buildup = Strong RESISTANCE' : oiRatio < 0.95 ? 'Mild resistance' : 'Balanced OI'}
                </span>
              </div>
            )}

            {ivSignal && (
              <div style={{ marginBottom:'6px' }}>
                <span style={{ color: C.muted, fontSize:'10px' }}>IV%ile {opts.iv}%: </span>
                <span style={{ color: ivSignal.c, fontSize:'11px', fontWeight:600 }}>{ivSignal.t}</span>
              </div>
            )}

            {opts.maxPain && (
              <div style={{ marginBottom:'6px', fontSize:'10px', color: C.muted }}>
                Max Pain ₹{opts.maxPain} — institutional pinning target on expiry
              </div>
            )}

            {opts.dte && (
              <div style={{ fontSize:'10px', color: parseInt(opts.dte) < 5 ? C.red : parseInt(opts.dte) < 10 ? C.amber : C.muted }}>
                DTE: {opts.dte} days {parseInt(opts.dte) < 5 ? '⚠ Near expiry — use spreads' : parseInt(opts.dte) < 10 ? '· Accelerated decay' : '· Normal decay zone'}
              </div>
            )}

            {!pcrSignal && !oiRatio && !ivSignal && (
              <div style={{ fontSize:'11px', color: C.muted }}>Enter options data above to decode smart money positioning</div>
            )}
          </div>

          {/* Options chain legend */}
          <div style={{ marginTop:'10px', borderTop:`1px solid ${C.border}`, paddingTop:'10px' }}>
            <span style={{ ...lbl }}>QUICK REFERENCE</span>
            {[
              ['PCR > 1.2', 'Bullish (put writing dominance)'],
              ['PCR < 0.8', 'Bearish (call writing dominance)'],
              ['High CE OI at strike', 'Resistance level for the stock'],
              ['High PE OI at strike', 'Support level for the stock'],
              ['IV > 65%ile', 'Elevated fear → sell premium'],
              ['IV < 30%ile', 'Complacent → buy cheap options'],
            ].map(([k, v]) => (
              <div key={k} style={{ display:'flex', gap:'8px', fontSize:'10px', marginBottom:'3px' }}>
                <span style={{ color: C.blue, minWidth:'120px' }}>{k}</span>
                <span style={{ color: C.muted }}>{v}</span>
              </div>
            ))}
          </div>
        </div>

        {/* ── PANEL 3: SIGNAL + SETUP ──────────────────────────────────────── */}
        <div style={card}>
          <div style={{ fontSize:'11px', letterSpacing:'2px', color: setup.color, marginBottom:'14px' }}>◉ COMBINED SIGNAL & TRADE SETUP</div>

          {/* Combined score meter */}
          <div style={{ marginBottom:'16px' }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'8px' }}>
              <span style={{ fontSize:'10px', color: C.red }}>BEARISH −100</span>
              <div style={{ textAlign:'center' }}>
                <div style={{ fontFamily: C.cond, fontSize:'32px', fontWeight:900, color: setup.color, lineHeight:1 }}>
                  {combined > 0 ? '+' : ''}{combined}
                </div>
                <div style={{ fontSize:'10px', color: C.muted }}>COMBINED SCORE</div>
              </div>
              <span style={{ fontSize:'10px', color: C.green }}>+100 BULLISH</span>
            </div>
            {/* Gradient bar */}
            <div style={{ position:'relative', height:'10px', background:`linear-gradient(to right, ${C.red}88, #172030, ${C.green}88)`, borderRadius:'5px' }}>
              <div style={{
                position:'absolute', top:'-4px',
                left:`${Math.max(3, Math.min(97, 50 + combined / 2))}%`,
                transform:'translateX(-50%)',
                width:'18px', height:'18px',
                background: setup.color,
                borderRadius:'50%',
                border:`3px solid ${C.bg}`,
                boxShadow:`0 0 10px ${setup.color}88`,
                transition:'left 0.5s ease'
              }} />
            </div>
            {/* Sub-scores */}
            <div style={{ display:'flex', justifyContent:'space-between', marginTop:'8px', fontSize:'10px' }}>
              <div style={{ color: C.muted }}>News Score: <span style={{ color: sentColor(analysis?.sentiment) }}>{analysis?.score !== undefined ? fmtNum(analysis.score) : 'N/A'}</span> (60%)</div>
              <div style={{ color: C.muted }}>Options: <span style={{ color: C.blue }}>{optScore !== 0 || opts.pcr || opts.ceOI ? fmtNum(optScore) : 'N/A'}</span> (40%)</div>
            </div>
          </div>

          {/* Trade Setup Card */}
          <div style={{ background: C.card2, borderRadius:'6px', padding:'12px', border:`1px solid ${setup.color}33`, marginBottom:'12px' }}>
            <span style={{ ...lbl, color: setup.color }}>RECOMMENDED SETUP</span>
            <div style={{ fontFamily: C.cond, fontSize:'20px', fontWeight:800, color: setup.color, letterSpacing:'1px', marginBottom:'4px' }}>
              {setup.label}
            </div>
            <div style={{ fontSize:'10px', color: C.muted, marginBottom:'10px' }}>
              Direction: <strong style={{ color: setup.color }}>{setup.dir}</strong> · Risk Profile: <strong style={{ color: C.amber }}>{setup.risk}</strong>
            </div>
            <div style={{ fontSize:'10px', color: C.text, lineHeight:1.6, marginBottom:'10px', borderLeft:`2px solid ${setup.color}66`, paddingLeft:'8px' }}>
              {setup.note}
            </div>
            {/* Steps */}
            <span style={{ ...lbl }}>EXECUTION STEPS</span>
            {setup.steps.map((s, i) => (
              <div key={i} style={{ fontSize:'10px', color: C.muted, marginBottom:'3px' }}>
                <span style={{ color: setup.color }}>{i+1}.</span> {s}
              </div>
            ))}
          </div>

          {/* Risk Management */}
          <div style={{ marginBottom:'14px' }}>
            <span style={{ ...lbl, color: C.amber }}>RISK MANAGEMENT RULES</span>
            {[
              '1-2% max capital per trade',
              'Book 50% at 1:1 RR, trail the rest',
              'SL = premium paid (never hold 0)',
              'Avoid trading 30 min before events',
              'No averaging losing options — ever',
              'Close all before expiry if in profit',
              'Max 3 concurrent open positions',
            ].map((r, i) => (
              <div key={i} style={{ fontSize:'10px', color: C.muted, marginBottom:'3px' }}>→ {r}</div>
            ))}
          </div>

          {/* Quick Log Trade */}
          <div style={{ borderTop:`1px solid ${C.border}`, paddingTop:'12px' }}>
            <span style={{ ...lbl, color: C.blue }}>QUICK LOG TRADE — {stock}</span>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:'6px', marginBottom:'6px' }}>
              <div>
                <span style={lbl}>Type</span>
                <select value={tradeForm.type} onChange={e => setTradeForm(f => ({ ...f, type: e.target.value }))} style={inp}>
                  <option>CE</option><option>PE</option>
                </select>
              </div>
              <div>
                <span style={lbl}>Strike ₹</span>
                <input type="text" placeholder="e.g. 2800" value={tradeForm.strike} onChange={e => setTradeForm(f => ({ ...f, strike: e.target.value }))} style={inp} />
              </div>
              <div>
                <span style={lbl}>Lots</span>
                <input type="number" min="1" value={tradeForm.lots} onChange={e => setTradeForm(f => ({ ...f, lots: e.target.value }))} style={inp} />
              </div>
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:'6px', marginBottom:'6px' }}>
              <div>
                <span style={lbl}>Buy Price ₹</span>
                <input type="number" step="0.05" placeholder="Premium" value={tradeForm.buy} onChange={e => setTradeForm(f => ({ ...f, buy: e.target.value }))} style={inp} />
              </div>
              <div>
                <span style={lbl}>Expiry</span>
                <input type="text" placeholder="24Apr25" value={tradeForm.expiry} onChange={e => setTradeForm(f => ({ ...f, expiry: e.target.value }))} style={inp} />
              </div>
              <div>
                <span style={lbl}>Status</span>
                <select value={tradeForm.status} onChange={e => setTradeForm(f => ({ ...f, status: e.target.value }))} style={inp}>
                  <option value="OPEN">OPEN</option>
                  <option value="CLOSED">CLOSED</option>
                </select>
              </div>
            </div>
            {tradeForm.status === 'CLOSED' && (
              <div style={{ marginBottom:'6px' }}>
                <span style={lbl}>Sell Price ₹</span>
                <input type="number" step="0.05" placeholder="Exit premium" value={tradeForm.sell} onChange={e => setTradeForm(f => ({ ...f, sell: e.target.value }))} style={inp} />
              </div>
            )}
            <Btn onClick={addTrade} color={C.blue} full>+ LOG TRADE FOR {stock}</Btn>
          </div>
        </div>
      </div>

      {/* ── BOTTOM SECTION ─────────────────────────────────────────────────── */}
      <div style={card}>
        {/* Summary stats */}
        <div style={{ display:'flex', gap:'16px', marginBottom:'14px', flexWrap:'wrap' }}>
          {[
            { label:'TOTAL P&L', value:`₹${totalPnL >= 0 ? '+' : ''}${totalPnL.toFixed(0)}`, color: totalPnL >= 0 ? C.green : C.red },
            { label:'TOTAL TRADES', value: trades.length, color: C.text },
            { label:'OPEN', value: trades.filter(t => t.status === 'OPEN').length, color: C.amber },
            { label:'CLOSED', value: closedTrades.length, color: C.text },
            { label:'WIN RATE', value: winRate ? `${winRate}%` : '—', color: winRate >= 50 ? C.green : C.red },
            { label:'WINS / LOSSES', value: `${winTrades} / ${closedTrades.length - winTrades}`, color: C.text },
          ].map(s => (
            <div key={s.label} style={{ background: C.card2, border:`1px solid ${C.border}`, borderRadius:'6px', padding:'8px 14px', minWidth:'100px' }}>
              <div style={{ fontSize:'9px', color: C.muted, letterSpacing:'1px', marginBottom:'3px' }}>{s.label}</div>
              <div style={{ fontFamily: C.cond, fontSize:'20px', fontWeight:700, color: s.color }}>{s.value}</div>
            </div>
          ))}
          <div style={{ marginLeft:'auto', display:'flex', gap:'8px', alignItems:'flex-end' }}>
            <button className={`tab-btn ${tab === 'signal' ? 'active' : ''}`} onClick={() => setTab('signal')}>TRADE LOG</button>
            <button className={`tab-btn ${tab === 'backtest' ? 'active' : ''}`} onClick={() => setTab('backtest')}>BACKTEST NOTES</button>
          </div>
        </div>

        {/* TRADE LOG TAB */}
        {tab === 'signal' && (
          <>
            {trades.length === 0 ? (
              <div style={{ textAlign:'center', color: C.muted, padding:'24px', fontSize:'11px' }}>
                No trades logged yet. Use the Quick Log in Panel 3 to record your trades.
              </div>
            ) : (
              <div style={{ overflowX:'auto' }}>
                <table style={{ width:'100%', borderCollapse:'collapse', fontSize:'11px' }}>
                  <thead>
                    <tr style={{ borderBottom:`1px solid ${C.border}` }}>
                      {['Date','Stock','Type','Strike','Expiry','Buy ₹','Sell ₹','Lots','P&L ₹','P&L %','Status','Action'].map(h => (
                        <th key={h} style={{ textAlign:'left', padding:'6px 8px', color: C.muted, fontWeight:400, fontSize:'10px', letterSpacing:'1px', whiteSpace:'nowrap' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {trades.map(t => (
                      <tr key={t.id} style={{ borderBottom:`1px solid ${C.dim}` }}>
                        <td style={{ padding:'8px 8px', color: C.muted }}>{t.date}</td>
                        <td style={{ padding:'8px 8px', color: C.blue, fontWeight:600 }}>{t.stock}</td>
                        <td style={{ padding:'8px 8px', color: t.type === 'CE' ? C.green : C.red, fontWeight:600 }}>{t.type}</td>
                        <td style={{ padding:'8px 8px' }}>{t.strike}</td>
                        <td style={{ padding:'8px 8px', color: C.muted }}>{t.expiry || '—'}</td>
                        <td style={{ padding:'8px 8px' }}>{t.buy}</td>
                        <td style={{ padding:'8px 8px' }}>{t.sell || '—'}</td>
                        <td style={{ padding:'8px 8px', color: C.muted }}>{t.lots}</td>
                        <td style={{ padding:'8px 8px', fontWeight:600, color: t.pnl === null ? C.muted : t.pnl >= 0 ? C.green : C.red }}>
                          {t.pnl === null ? '—' : `₹${t.pnl >= 0 ? '+' : ''}${t.pnl.toFixed(0)}`}
                        </td>
                        <td style={{ padding:'8px 8px', color: t.pnlPct === null ? C.muted : parseFloat(t.pnlPct) >= 0 ? C.green : C.red }}>
                          {t.pnlPct === null ? '—' : `${parseFloat(t.pnlPct) >= 0 ? '+' : ''}${t.pnlPct}%`}
                        </td>
                        <td style={{ padding:'8px 8px' }}>
                          <span style={{ fontSize:'10px', color: t.status === 'OPEN' ? C.amber : t.pnl >= 0 ? C.green : C.red, letterSpacing:'1px' }}>
                            ⬤ {t.status}
                          </span>
                        </td>
                        <td style={{ padding:'8px 8px' }}>
                          {t.status === 'OPEN' && (
                            <button onClick={() => closeTrade(t.id)} style={{ background:'none', border:`1px solid ${C.border2}`, borderRadius:'4px', color: C.muted, fontSize:'10px', padding:'3px 8px', cursor:'pointer' }}>
                              Close
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* BACKTEST NOTES TAB */}
        {tab === 'backtest' && (
          <div>
            <div style={{ marginBottom:'12px', display:'flex', gap:'8px' }}>
              <textarea
                value={noteText}
                onChange={e => setNoteText(e.target.value)}
                placeholder={`Daily observation for ${stock}... e.g. "PCR 1.35, FII bought ₹800Cr. Entered 2800CE @ ₹42. Setup: Bull Call Spread. Signal: +68"`}
                style={{ ...inp, height:'70px', resize:'vertical', fontFamily: C.mono }}
              />
              <Btn onClick={addNote} color={C.amber}>+ ADD NOTE</Btn>
            </div>
            {btNotes.length === 0 ? (
              <div style={{ textAlign:'center', color: C.muted, padding:'20px', fontSize:'11px' }}>
                No backtest notes yet. Add daily observations to build your trading journal.
              </div>
            ) : (
              <div style={{ display:'flex', flexDirection:'column', gap:'8px', maxHeight:'300px', overflowY:'auto' }}>
                {btNotes.map(n => (
                  <div key={n.id} style={{ background: C.card2, borderRadius:'5px', padding:'10px 12px', borderLeft:`2px solid ${sentColor(n.sentiment)}` }}>
                    <div style={{ display:'flex', justifyContent:'space-between', marginBottom:'4px' }}>
                      <span style={{ color: C.blue, fontSize:'11px', fontWeight:600 }}>{n.stock}</span>
                      <span style={{ color: C.muted, fontSize:'10px' }}>{n.date}</span>
                      <span style={{ color: sentColor(n.sentiment), fontSize:'10px' }}>{n.sentiment} ({n.score > 0 ? '+' : ''}{n.score})</span>
                    </div>
                    <div style={{ fontSize:'11px', color: C.text, lineHeight:1.5 }}>{n.text}</div>
                  </div>
                ))}
              </div>
            )}
            {btNotes.length > 0 && (
              <div style={{ marginTop:'12px', fontSize:'10px', color: C.muted, borderTop:`1px solid ${C.border}`, paddingTop:'10px' }}>
                💡 Export tip: Copy your backtest notes to an Excel sheet with columns: Date | Stock | Sentiment | Score | Setup | Entry | Exit | P&L | Notes — for systematic backtesting analysis.
              </div>
            )}
          </div>
        )}
      </div>

      {/* DISCLAIMER */}
      <div style={{ marginTop:'12px', textAlign:'center', fontSize:'9px', color: C.dim, lineHeight:1.6 }}>
        ⚠ DISCLAIMER: This tool is for educational purposes only. News analysis is AI-generated and may be incomplete or delayed.
        Options trading involves substantial risk of loss. Always consult a SEBI-registered advisor. Past signals do not guarantee future results.
      </div>
    </div>
  );
}
