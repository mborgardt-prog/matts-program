// power-overlay.js — Dynamic Power & Mechanical Excursion Overlay Module

export class TransducerPowerEngine {
  constructor(driverParams, enclosureParams) {
    this.RHO = 1.204;
    this.C = 343.2;
    this.RHO_C2 = this.RHO * this.C * this.C;
    this.driver = { ...driverParams };
    this.enclosure = { ...enclosureParams };
  }

  static cAdd(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  static cDiv(a, b) {
    const d = b[0] * b[0] + b[1] * b[1] || 1e-24;
    return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
  }
  static cInv(a) {
    const d = a[0] * a[0] + a[1] * a[1] || 1e-24;
    return [a[0] / d, -a[1] / d];
  }
  static cAbs(a) { return Math.hypot(a[0], a[1]); }

  hpfMagnitude(f) {
    const order = this.enclosure.hpfOrder || 0;
    const fc = this.enclosure.hpfFreq || 25;
    if (order <= 0 || fc <= 0) return 1.0;
    const r = f / fc;
    const rN = Math.pow(r, order);
    return rN / Math.sqrt(1 + rN * rN);
  }

  evaluate(f, P_amp = 450) {
    const d = this.driver;
    const e = this.enclosure;
    const w = 2 * Math.PI * f;

    const Sd = d.Sd * 1e-4;
    const Sd2 = Sd * Sd;
    const Cms = d.Cms ? d.Cms * 1e-6 : (d.Vas * 1e-3) / (this.RHO_C2 * Sd2);
    const Mms = d.Mms ? d.Mms * 1e-3 : 1 / (Math.pow(2 * Math.PI * d.fs, 2) * Cms);
    const Le = (d.Le || 1.0) * 1e-3;
    const Rms = (2 * Math.PI * d.fs * Mms) / d.Qms;
    const BL = d.BL || Math.sqrt((2 * Math.PI * d.fs * Mms * d.Re) / d.Qes);

    const Zmd = [Rms, w * Mms - 1 / (w * Cms)];

    let Zmbox = [0, 0];
    if (e.mode === 'sealed') {
      const Vb_eff = (e.Vb * 1e-3) * (e.fill ? 1.15 : 1.0);
      const Cmb = Vb_eff / (this.RHO_C2 * Sd2);
      const alpha = (d.Vas * 1e-3) / Vb_eff;
      const wc = 2 * Math.PI * d.fs * Math.sqrt(1 + alpha);
      const Rmb = 1 / (10.0 * wc * Cmb);
      Zmbox = [Rmb, -1 / (w * Cmb)];
    } else if (e.mode === 'ported') {
      const Vb_m3 = e.Vb * 1e-3;
      const Cmb = Vb_m3 / (this.RHO_C2 * Sd2);
      const wb = 2 * Math.PI * e.Fb;
      const Rml = 7.0 / (wb * Cmb);
      const Mmp = 1 / (wb * wb * Cmb);
      const Rmp = (wb * Mmp) / 15.0;

      const Ybox = [1 / Rml, w * Cmb];
      const Yport = TransducerPowerEngine.cInv([Rmp, w * Mmp]);
      Zmbox = TransducerPowerEngine.cInv(TransducerPowerEngine.cAdd(Ybox, Yport));
    }

    const Zmtot = TransducerPowerEngine.cAdd(Zmd, Zmbox);
    const Zmot = TransducerPowerEngine.cDiv([BL * BL, 0], Zmtot);
    const Zin = TransducerPowerEngine.cAdd([d.Re, w * Le], Zmot);
    const Z_mag = TransducerPowerEngine.cAbs(Zin);

    const H_hpf = this.hpfMagnitude(f);
    const V_rms = Math.sqrt(Math.max(P_amp, 1e-6) * d.Re) * H_hpf;
    const I_c = TransducerPowerEngine.cDiv([V_rms, 0], Zin);
    const u_c = TransducerPowerEngine.cDiv([BL * I_c[0], BL * I_c[1]], Zmtot);
    const u_mag = TransducerPowerEngine.cAbs(u_c);

    const X_peak_mm = (Math.SQRT2 * u_mag / w) * 1000;
    const P_mech = Math.max(P_amp, 1e-6) * Math.pow(d.Xmax / Math.max(X_peak_mm, 1e-9), 2);
    const P_eff = Math.min(d.Pmax, P_mech);
    const X_per_sqrtW = X_peak_mm / Math.sqrt(Math.max(P_amp, 1e-6));

    return { f, Z_mag, X_peak_mm, X_per_sqrtW, P_mech, P_eff };
  }
}

export function normalizeDriverForPower(d) {
  const RHO_C2 = 1.204 * 343.2 * 343.2;
  const Sd_m2 = (d.sd_cm2 || d.Sd || 400) * 1e-4;
  const Vas_m3 = (d.vas_l || d.Vas || 50) * 1e-3;
  const fs = d.fs || d.Fs || 30;
  const Qms = d.qms || d.Qms || 4.5;
  const Qes = d.qes || d.Qes || 0.4;
  const Re = d.re || d.Re || 4.0;
  const Cms = d.Cms || (Vas_m3 / (RHO_C2 * Sd_m2 * Sd_m2)) * 1e6;
  const Mms = d.Mms || (1 / (Math.pow(2 * Math.PI * fs, 2) * (Cms * 1e-6))) * 1000;
  const BL = d.bl || d.BL || Math.sqrt((2 * Math.PI * fs * (Mms * 1e-3) * Re) / Qes);
  const Pmax = d.pe || d.Pmax || 400;
  return {
    name: d.brand ? `${d.brand} ${d.model}` : (d.name || 'Custom Driver'),
    fs, Qms, Qes,
    Vas: d.vas_l || d.Vas || 50,
    Cms: Number(Cms.toFixed(2)),
    Mms: Number(Mms.toFixed(2)),
    Re,
    Le: d.le_mh || d.Le || 1.0,
    BL: Number(BL.toFixed(3)),
    Sd: d.sd_cm2 || d.Sd || 400,
    Xmax: d.xmax_mm || d.Xmax || 12,
    Pmax,
    Pdyn: d.Pdyn || Math.round(Pmax * 1.4),
    SPLo: d.SPLo || 87.0
  };
}

const SCOPED_STYLES = `
.tl-pwr-root {
  --pwr-bg: #070b14;
  --pwr-panel: #0b1120;
  --pwr-panel-alt: #10182b;
  --pwr-input: #060a12;
  --pwr-border: #1e293b;
  --pwr-border-hi: #334155;
  --pwr-text: #e2e8f0;
  --pwr-muted: #94a3b8;
  --pwr-dim: #64748b;
  --pwr-green: #22c55e;
  --pwr-lime: #4ade80;
  --pwr-red: #ef4444;
  --pwr-cyan: #00e5ff;
  --pwr-amber: #ff9f1c;
  --pwr-mono: 'JetBrains Mono', 'Fira Code', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;

  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 12px;
  background: var(--pwr-bg);
  color: var(--pwr-text);
  font-family: var(--pwr-mono);
  padding: 12px;
  border: 1px solid var(--pwr-border);
  border-radius: 10px;
}
.tl-pwr-root *, .tl-pwr-root *::before, .tl-pwr-root *::after { box-sizing: border-box; }
@media (max-width: 1024px) { .tl-pwr-root { grid-template-columns: 1fr; } }
.tl-pwr-stage { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.tl-pwr-toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
.tl-pwr-group { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.tl-pwr-btn {
  background: #141e33; color: var(--pwr-text); border: 1px solid var(--pwr-border-hi);
  border-radius: 6px; padding: 5px 10px; font-family: var(--pwr-mono); font-size: 0.72rem; cursor: pointer;
}
.tl-pwr-btn:hover { border-color: var(--pwr-cyan); color: #fff; }
.tl-pwr-btn.active { background: rgba(0, 229, 255, 0.15); border-color: var(--pwr-cyan); color: var(--pwr-cyan); font-weight: 700; }
.tl-pwr-legend {
  display: flex; flex-wrap: wrap; align-items: center; gap: 12px;
  background: var(--pwr-panel); border: 1px solid var(--pwr-border); border-radius: 8px;
  padding: 7px 12px; font-size: 0.68rem; color: #cbd5e1;
}
.tl-pwr-leg-item { display: flex; align-items: center; gap: 6px; white-space: nowrap; }
.tl-pwr-line { width: 18px; height: 0; display: inline-block; }
.tl-pwr-canvas-wrap {
  position: relative; height: 420px; min-height: 340px;
  background: #04070d; border: 1px solid var(--pwr-border); border-radius: 10px; overflow: hidden;
}
.tl-pwr-canvas-wrap canvas, .tl-pwr-mini-wrap canvas { display: block; width: 100%; height: 100%; }
.tl-pwr-tele { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; }
.tl-pwr-tele-card {
  background: var(--pwr-panel); border: 1px solid var(--pwr-border); border-radius: 8px;
  padding: 6px 9px; display: flex; flex-direction: column; gap: 2px;
}
.tl-pwr-tele-lbl { font-size: 0.6rem; color: var(--pwr-dim); text-transform: uppercase; }
.tl-pwr-tele-val { font-size: 0.84rem; font-weight: 700; color: #f8fafc; }
.tl-pwr-mini {
  background: var(--pwr-panel); border: 1px solid var(--pwr-border); border-radius: 10px;
  padding: 9px 11px; display: flex; flex-direction: column; gap: 7px;
}
.tl-pwr-mini-hdr { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px; font-size: 0.68rem; }
.tl-pwr-mini-wrap {
  position: relative; height: 175px; background: #050912;
  border: 1px solid var(--pwr-border); border-radius: 7px; overflow: hidden;
}
.tl-pwr-side { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.tl-pwr-card {
  background: var(--pwr-panel-alt); border: 1px solid var(--pwr-border); border-radius: 9px;
  padding: 10px; display: flex; flex-direction: column; gap: 8px;
}
.tl-pwr-card.highlight { border-color: rgba(255, 159, 28, 0.4); }
.tl-pwr-card-hdr {
  display: flex; align-items: center; justify-content: space-between;
  border-bottom: 1px solid var(--pwr-border); padding-bottom: 5px;
  font-size: 0.69rem; font-weight: 700; color: var(--pwr-cyan);
}
.tl-pwr-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; }
.tl-pwr-field { display: flex; flex-direction: column; gap: 3px; }
.tl-pwr-field label { font-size: 0.63rem; color: var(--pwr-muted); }
.tl-pwr-root input[type="number"], .tl-pwr-root select {
  background: var(--pwr-input); color: #f1f5f9; border: 1px solid var(--pwr-border);
  border-radius: 5px; padding: 4px 6px; font-family: var(--pwr-mono); font-size: 0.72rem; width: 100%;
}
.tl-pwr-root input[type="range"] { accent-color: var(--pwr-cyan); width: 100%; cursor: pointer; }
`;

export function mountPowerOverlay(target, initialConfig = {}) {
  const host = typeof target === 'string' ? document.querySelector(target) : target;
  if (!host) throw new Error(`mountPowerOverlay: container "${target}" not found`);

  if (!document.getElementById('tl-pwr-styles')) {
    const styleEl = document.createElement('style');
    styleEl.id = 'tl-pwr-styles';
    styleEl.textContent = SCOPED_STYLES;
    document.head.appendChild(styleEl);
  }

  const MM_TO_IN = 0.0393701;
  const L_TO_FT3 = 0.0353147;
  const MATRIX_CHARS = 'アイウエオカキクケコサシスセソタチツテト0123456789ABCDEF';

  const state = {
    driver: normalizeDriverForPower(initialConfig.driver || {}),
    enclosure: {
      mode: 'ported', Vb: 85, Fb: 34, fill: false, hpfOrder: 0, hpfFreq: 25,
      ...(initialConfig.enclosure || {})
    },
    fMin: 10,
    fMax: 200,
    yScale: 'log',
    driveWatts: initialConfig.driveWatts || 450,
    curves: [],
    maxPmechInView: 2000,
    maxExcInView: 30,
    limitExceeded: false,
    lockedFreq: null,
    mouse: { active: false, x: 0, y: 0 },
    destroyed: false
  };

  host.innerHTML = `
    <div class="tl-pwr-root">
      <div class="tl-pwr-stage">
        <div class="tl-pwr-toolbar">
          <div class="tl-pwr-group">
            <button class="tl-pwr-btn active" data-act="ylog">Log Power (10W–10kW)</button>
            <button class="tl-pwr-btn" data-act="ylin">Linear Power (Auto-Fit)</button>
          </div>
          <div class="tl-pwr-group">
            <button class="tl-pwr-btn active" data-act="f200">10–200 Hz</button>
            <button class="tl-pwr-btn" data-act="f500">10–500 Hz</button>
            <button class="tl-pwr-btn" data-act="unlock" style="display:none;border-color:#ff9f1c;color:#ff9f1c;">Unlock Freq</button>
          </div>
        </div>

        <div class="tl-pwr-legend">
          <div class="tl-pwr-leg-item"><span class="tl-pwr-line" style="border-top:2.5px dashed #00e5ff;"></span><strong>P_mech(f) @ Xmax</strong></div>
          <div class="tl-pwr-leg-item"><span class="tl-pwr-line" style="border-top:2.5px solid #ff9f1c;"></span><strong>X(f) Excursion</strong></div>
          <div class="tl-pwr-leg-item"><span class="tl-pwr-line" style="border-top:2.5px solid #4ade80;"></span><strong>Safe Envelope</strong></div>
          <div class="tl-pwr-leg-item"><span class="tl-pwr-line" style="border-top:2px dashed #22c55e;"></span>Pmax (<span data-el="legPmax">500 W</span>)</div>
          <div class="tl-pwr-leg-item"><span class="tl-pwr-line" style="border-top:2px dashed #ef4444;"></span>Pdyn (<span data-el="legPdyn">700 W</span>)</div>
          <div class="tl-pwr-leg-item"><span class="tl-pwr-line" style="border-top:2px solid #f8fafc;"></span>Amp Drive</div>
        </div>

        <div class="tl-pwr-canvas-wrap" data-el="mainWrap">
          <canvas data-el="mainCanvas" style="cursor:crosshair;touch-action:none;"></canvas>
        </div>

        <div class="tl-pwr-tele">
          <div class="tl-pwr-tele-card"><span class="tl-pwr-tele-lbl">Inspect Freq</span><span class="tl-pwr-tele-val" data-el="teleFreq">34.0 Hz</span></div>
          <div class="tl-pwr-tele-card"><span class="tl-pwr-tele-lbl">P_mech @ Xmax</span><span class="tl-pwr-tele-val" style="color:#00e5ff;" data-el="telePmech">-- W</span></div>
          <div class="tl-pwr-tele-card"><span class="tl-pwr-tele-lbl">Effective Safe</span><span class="tl-pwr-tele-val" style="color:#4ade80;" data-el="telePeff">-- W</span></div>
          <div class="tl-pwr-tele-card"><span class="tl-pwr-tele-lbl">Excursion X(f)</span><span class="tl-pwr-tele-val" style="color:#ff9f1c;" data-el="teleExc">-- mm</span></div>
          <div class="tl-pwr-tele-card"><span class="tl-pwr-tele-lbl">% of Xmax</span><span class="tl-pwr-tele-val" data-el="telePct">--%</span></div>
          <div class="tl-pwr-tele-card"><span class="tl-pwr-tele-lbl">Impedance |Z|</span><span class="tl-pwr-tele-val" data-el="teleZ">-- Ω</span></div>
          <div class="tl-pwr-tele-card"><span class="tl-pwr-tele-lbl">Status</span><span class="tl-pwr-tele-val" data-el="teleStatus">SAFE</span></div>
        </div>

        <div class="tl-pwr-mini">
          <div class="tl-pwr-mini-hdr">
            <span style="color:#ff9f1c;font-weight:700;" data-el="miniTitle">POWER vs. CONE EXCURSION</span>
            <span style="color:#94a3b8;" data-el="miniSub"></span>
          </div>
          <div class="tl-pwr-mini-wrap" data-el="miniWrap">
            <canvas data-el="miniCanvas"></canvas>
          </div>
        </div>
      </div>

      <aside class="tl-pwr-side">
        <div class="tl-pwr-card highlight">
          <div class="tl-pwr-card-hdr">
            <span style="color:#ff9f1c;">AMP DRIVE POWER</span>
            <span style="font-size:1rem;color:#4ade80;" data-el="driveReadout">450 W</span>
          </div>
          <input type="range" data-el="driveSlider" min="10" max="2000" step="10" value="${state.driveWatts}" />
          <div style="display:flex;justify-content:space-between;font-size:0.64rem;color:#64748b;">
            <span>10 W</span>
            <span style="color:#cbd5e1;" data-el="vrmsReadout">Vrms: 19.1 V</span>
            <span data-el="sliderMax">2000 W</span>
          </div>
        </div>

        <div class="tl-pwr-card">
          <div class="tl-pwr-card-hdr"><span>ENCLOSURE &amp; SUBSONIC HPF</span></div>
          <div class="tl-pwr-grid2">
            <div class="tl-pwr-field">
              <label>Alignment</label>
              <select data-el="inMode">
                <option value="ported">Ported</option>
                <option value="sealed">Sealed</option>
                <option value="ib">Free Air / IB</option>
              </select>
            </div>
            <div class="tl-pwr-field" data-el="wrapVb">
              <label>Vb (L) — <span data-el="vbFt3">3.00 ft³</span></label>
              <input type="number" data-el="inVb" step="0.1" min="1" max="1000" />
            </div>
            <div class="tl-pwr-field" data-el="wrapFb">
              <label>Port Fb (Hz)</label>
              <input type="number" data-el="inFb" step="0.1" min="15" max="100" />
            </div>
            <div class="tl-pwr-field">
              <label>Subsonic HPF</label>
              <select data-el="inHpfOrder">
                <option value="0">Off</option>
                <option value="2">12 dB/oct</option>
                <option value="4">24 dB/oct</option>
              </select>
            </div>
            <div class="tl-pwr-field">
              <label>HPF Cutoff (Hz)</label>
              <input type="number" data-el="inHpfFreq" step="1" min="10" max="80" />
            </div>
          </div>
        </div>

        <div class="tl-pwr-card">
          <div class="tl-pwr-card-hdr">
            <span>ACTIVE DRIVER T/S</span>
            <span style="font-size:0.62rem;color:#94a3b8;" data-el="driverBadge"></span>
          </div>
          <div class="tl-pwr-grid2" data-el="tsGrid"></div>
        </div>
      </aside>
    </div>
  `;

  const q = (sel) => host.querySelector(sel);
  const el = (name) => host.querySelector(`[data-el="${name}"]`);

  const TS_KEYS = ['fs', 'Qms', 'Qes', 'Vas', 'Cms', 'Mms', 'Re', 'Le', 'BL', 'Sd', 'Xmax', 'Pmax', 'Pdyn'];
  el('tsGrid').innerHTML = TS_KEYS.map(k => `
    <div class="tl-pwr-field">
      <label>${k}</label>
      <input type="number" data-ts="${k}" step="any" />
    </div>
  `).join('');

  const mainCanvas = el('mainCanvas');
  const ctx = mainCanvas.getContext('2d');
  const miniCanvas = el('miniCanvas');
  const mctx = miniCanvas.getContext('2d');

  const MARGIN = { top: 28, right: 108, bottom: 40, left: 64 };
  let viewW = 760, viewH = 420, plotX = 64, plotY = 28, plotW = 588, plotH = 352;
  let miniW = 700, miniH = 175;
  let rainColumns = [];
  let animTime = 0;
  let lastTime = performance.now();
  let engine = new TransducerPowerEngine(state.driver, state.enclosure);

  const fmtDualMm = (mm) => `${mm.toFixed(1)} mm (${(mm * MM_TO_IN).toFixed(1)} in)`;
  const fmtWatts = (w) => w >= 1000 ? `${(w / 1000).toFixed(w >= 10000 ? 1 : 2)}k W` : `${Math.round(w)} W`;

  function initMatrixRain() {
    rainColumns = [];
    const spacing = 16;
    const count = Math.ceil(plotW / spacing);
    for (let i = 0; i < count; i++) {
      rainColumns.push({
        x: plotX + i * spacing + 6,
        y: plotY + Math.random() * plotH,
        speed: 45 + Math.random() * 80,
        len: 8 + Math.floor(Math.random() * 9),
        chars: Array.from({ length: 18 }, () => MATRIX_CHARS[Math.floor(Math.random() * MATRIX_CHARS.length)])
      });
    }
  }

  function syncUI() {
    const d = state.driver;
    const e = state.enclosure;
    el('driverBadge').textContent = (d.name || 'Custom').slice(0, 22);
    el('legPmax').textContent = `${d.Pmax} W`;
    el('legPdyn').textContent = `${d.Pdyn} W`;
    el('inMode').value = e.mode;
    el('inVb').value = Number(e.Vb).toFixed(1);
    el('vbFt3').textContent = `${(e.Vb * L_TO_FT3).toFixed(2)} ft³`;
    el('inFb').value = Number(e.Fb).toFixed(1);
    el('inHpfOrder').value = e.hpfOrder;
    el('inHpfFreq').value = e.hpfFreq;
    el('wrapVb').style.display = e.mode === 'ib' ? 'none' : 'flex';
    el('wrapFb').style.display = e.mode === 'ported' ? 'flex' : 'none';

    TS_KEYS.forEach(k => {
      const inp = host.querySelector(`[data-ts="${k}"]`);
      if (inp && d[k] !== undefined) inp.value = d[k];
    });
  }

  function recalculate() {
    engine = new TransducerPowerEngine(state.driver, state.enclosure);
    const samples = 240;
    const logMin = Math.log10(state.fMin);
    const logMax = Math.log10(state.fMax);
    const pts = [];
    let maxP = Math.max(state.driver.Pdyn * 1.25, state.driveWatts * 1.15);
    let maxX = Math.max(30.0, state.driver.Xmax * 1.65);
    let exceeded = false;

    for (let i = 0; i <= samples; i++) {
      const f = Math.pow(10, logMin + (i / samples) * (logMax - logMin));
      const res = engine.evaluate(f, state.driveWatts);
      pts.push(res);
      if (res.P_mech < 25000 && res.P_mech > maxP) maxP = res.P_mech;
      if (res.X_peak_mm * 1.15 > maxX) maxX = res.X_peak_mm * 1.15;
      if (f >= 20 && f <= state.fMax && (state.driveWatts > state.driver.Pmax || res.X_peak_mm > state.driver.Xmax)) {
        exceeded = true;
      }
    }

    state.curves = pts;
    state.maxPmechInView = Math.min(Math.ceil(maxP / 200) * 200, 12000);
    state.maxExcInView = Math.ceil(maxX / 5) * 5;
    state.limitExceeded = exceeded;

    const r = el('driveReadout');
    r.textContent = `${state.driveWatts} W`;
    r.style.color = state.driveWatts > state.driver.Pdyn ? '#ef4444' : state.driveWatts > state.driver.Pmax ? '#ff9f1c' : '#4ade80';
    el('vrmsReadout').textContent = `Vrms: ${Math.sqrt(state.driveWatts * state.driver.Re).toFixed(1)} V`;

    const targetMax = Math.max(1200, Math.ceil((state.driver.Pdyn * 1.4) / 100) * 100);
    el('driveSlider').max = targetMax;
    el('driveSlider').value = state.driveWatts;
    el('sliderMax').textContent = `${targetMax} W`;
  }

  const freqToX = (f) => plotX + ((Math.log10(Math.max(f, state.fMin)) - Math.log10(state.fMin)) / (Math.log10(state.fMax) - Math.log10(state.fMin))) * plotW;
  const xToFreq = (x) => Math.pow(10, Math.log10(state.fMin) + Math.max(0, Math.min(1, (x - plotX) / plotW)) * (Math.log10(state.fMax) - Math.log10(state.fMin)));
  const wattsToY = (w) => {
    if (state.yScale === 'log') {
      const c = Math.max(10, Math.min(10000, w));
      return plotY + plotH - ((Math.log10(c) - 1) / 3) * plotH;
    }
    return plotY + plotH - (Math.max(0, Math.min(state.maxPmechInView, w)) / state.maxPmechInView) * plotH;
  };
  const excToY = (mm) => plotY + plotH - (Math.max(0, Math.min(state.maxExcInView, mm)) / state.maxExcInView) * plotH;

  function resize() {
    if (state.destroyed) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r1 = el('mainWrap').getBoundingClientRect();
    if (!r1.width || !r1.height) return;
    viewW = Math.max(320, r1.width);
    viewH = Math.max(320, r1.height);
    mainCanvas.width = Math.floor(viewW * dpr);
    mainCanvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    plotX = MARGIN.left;
    plotY = MARGIN.top;
    plotW = Math.max(120, viewW - MARGIN.left - MARGIN.right);
    plotH = Math.max(120, viewH - MARGIN.top - MARGIN.bottom);
    initMatrixRain();

    const r2 = el('miniWrap').getBoundingClientRect();
    miniW = Math.max(280, r2.width || viewW);
    miniH = Math.max(140, r2.height || 175);
    miniCanvas.width = Math.floor(miniW * dpr);
    miniCanvas.height = Math.floor(miniH * dpr);
    mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function render(now) {
    if (state.destroyed) return;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    animTime += dt;

    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.beginPath();
    ctx.rect(plotX, plotY, plotW, plotH);
    ctx.clip();

    const bgGrad = ctx.createLinearGradient(0, plotY, 0, plotY + plotH);
    bgGrad.addColorStop(0, '#041436');
    bgGrad.addColorStop(0.55, '#020a1d');
    bgGrad.addColorStop(1, '#000000');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(plotX, plotY, plotW, plotH);

    const pts = state.curves;
    const yPdyn = wattsToY(state.driver.Pdyn);
    ctx.fillStyle = 'rgba(2, 4, 10, 0.58)';
    ctx.fillRect(plotX, plotY, plotW, Math.max(0, yPdyn - plotY));

    if (pts.length) {
      ctx.beginPath();
      pts.forEach((p, i) => {
        const x = freqToX(p.f), y = Math.min(yPdyn, wattsToY(p.P_eff));
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(freqToX(pts[i].f), wattsToY(pts[i].P_eff));
      ctx.closePath();
      ctx.fillStyle = 'rgba(220, 38, 38, 0.22)';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(freqToX(pts[0].f), plotY + plotH);
      pts.forEach(p => ctx.lineTo(freqToX(p.f), wattsToY(p.P_eff)));
      ctx.lineTo(freqToX(pts[pts.length - 1].f), plotY + plotH);
      ctx.closePath();
      ctx.fillStyle = 'rgba(34, 197, 94, 0.16)';
      ctx.fill();
    }

    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (const col of rainColumns) {
      col.y += col.speed * dt;
      if (col.y - col.len * 13 > plotY + plotH) col.y = plotY - Math.random() * 50;
      const yEff = wattsToY(engine.evaluate(xToFreq(col.x), state.driveWatts).P_eff);
      for (let i = 0; i < col.len; i++) {
        const cy = col.y - i * 13;
        if (cy < plotY || cy > plotY + plotH) continue;
        const fade = (1 - i / col.len) * 0.28;
        ctx.fillStyle = cy >= yEff ? `rgba(74,222,128,${fade})` : cy >= yPdyn ? `rgba(239,68,68,${fade})` : `rgba(100,116,139,${fade * 0.5})`;
        ctx.fillText(col.chars[i % col.chars.length], col.x, cy);
      }
    }

    const wTicks = state.yScale === 'log' ? [10, 25, 50, 100, 250, 500, 700, 1000, 2500, 5000, 10000] : [0, 500, 1000, 2000, 4000, 8000].filter(v => v <= state.maxPmechInView);
    ctx.strokeStyle = 'rgba(148,163,184,0.14)';
    ctx.lineWidth = 1;
    wTicks.forEach(w => {
      const y = wattsToY(w);
      ctx.beginPath(); ctx.moveTo(plotX, y); ctx.lineTo(plotX + plotW, y); ctx.stroke();
    });

    if (pts.length) {
      ctx.beginPath();
      pts.forEach((p, i) => i === 0 ? ctx.moveTo(freqToX(p.f), wattsToY(p.P_eff)) : ctx.lineTo(freqToX(p.f), wattsToY(p.P_eff)));
      ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 2.2; ctx.stroke();

      ctx.setLineDash([10, 4, 2, 4]);
      ctx.beginPath();
      pts.forEach((p, i) => i === 0 ? ctx.moveTo(freqToX(p.f), wattsToY(p.P_mech)) : ctx.lineTo(freqToX(p.f), wattsToY(p.P_mech)));
      ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      pts.forEach((p, i) => i === 0 ? ctx.moveTo(freqToX(p.f), excToY(p.X_peak_mm)) : ctx.lineTo(freqToX(p.f), excToY(p.X_peak_mm)));
      ctx.strokeStyle = '#ff9f1c'; ctx.lineWidth = 2.4; ctx.stroke();
    }

    const yDrive = wattsToY(state.driveWatts);
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(plotX, yDrive); ctx.lineTo(plotX + plotW, yDrive); ctx.stroke();
    ctx.setLineDash([]);

    ctx.restore();

    ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.3;
    ctx.strokeRect(plotX, plotY, plotW, plotH);
    ctx.fillStyle = '#94a3b8'; ctx.font = '10px "JetBrains Mono", monospace'; ctx.textAlign = 'center';
    [10, 20, 30, 50, 100, 200, 500].filter(f => f >= state.fMin && f <= state.fMax).forEach(f => {
      ctx.fillText(`${f}Hz`, freqToX(f), plotY + plotH + 15);
    });
    ctx.textAlign = 'right';
    wTicks.forEach(w => {
      ctx.fillText(w >= 1000 ? `${(w / 1000).toFixed(w % 1000 === 0 ? 0 : 1)}kW` : `${w}W`, plotX - 6, wattsToY(w) + 3.5);
    });
    ctx.fillStyle = '#ff9f1c'; ctx.textAlign = 'left';
    const stepMm = state.maxExcInView <= 35 ? 5 : 10;
    for (let mm = 0; mm <= state.maxExcInView; mm += stepMm) {
      ctx.fillText(`${mm.toFixed(0)}mm (${(mm * MM_TO_IN).toFixed(1)}")`, plotX + plotW + 6, excToY(mm) + 3.5);
    }

    const inspectF = state.lockedFreq !== null ? state.lockedFreq :
      state.mouse.active ? xToFreq(state.mouse.x) :
      (state.enclosure.mode === 'ported' ? state.enclosure.Fb : state.driver.fs);

    const pt = engine.evaluate(inspectF, state.driveWatts);
    el('teleFreq').textContent = `${inspectF.toFixed(1)} Hz${state.lockedFreq !== null ? ' 🔒' : ''}`;
    el('telePmech').textContent = fmtWatts(pt.P_mech);
    el('telePeff').textContent = fmtWatts(pt.P_eff);
    el('teleExc').textContent = fmtDualMm(pt.X_peak_mm);
    el('telePct').textContent = `${((pt.X_peak_mm / state.driver.Xmax) * 100).toFixed(1)}%`;
    el('teleZ').textContent = `${pt.Z_mag.toFixed(2)} Ω`;

    const stEl = el('teleStatus');
    if (pt.X_peak_mm > state.driver.Xmax * 1.5 || state.driveWatts > state.driver.Pdyn) {
      stEl.textContent = 'OVERLOAD'; stEl.style.color = '#ef4444';
    } else if (pt.X_peak_mm > state.driver.Xmax || state.driveWatts > state.driver.Pmax) {
      stEl.textContent = 'LIMIT'; stEl.style.color = '#ff9f1c';
    } else {
      stEl.textContent = 'SAFE'; stEl.style.color = '#4ade80';
    }

    el('miniTitle').textContent = `POWER vs. EXCURSION @ ${inspectF.toFixed(1)} Hz`;
    el('miniSub').textContent = `Xmax: ${fmtDualMm(state.driver.Xmax)} | P_mech: ${fmtWatts(pt.P_mech)}`;
    mctx.fillStyle = '#050912';
    mctx.fillRect(0, 0, miniW, miniH);
    const m = { top: 14, right: 96, bottom: 26, left: 48 };
    const pw = Math.max(80, miniW - m.left - m.right);
    const ph = Math.max(50, miniH - m.top - m.bottom);
    const maxW = Math.max(1200, state.driver.Pdyn * 1.3, state.driveWatts * 1.15);
    const maxMm = Math.max(state.driver.Xmax * 1.8, 30);
    const wToX = (w) => m.left + (Math.min(w, maxW) / maxW) * pw;
    const mmToY = (mm) => m.top + ph - (Math.min(mm, maxMm) / maxMm) * ph;

    mctx.beginPath();
    for (let i = 0; i <= 100; i++) {
      const w = (i / 100) * maxW;
      const x = wToX(w), y = mmToY(pt.X_per_sqrtW * Math.sqrt(w));
      i === 0 ? mctx.moveTo(x, y) : mctx.lineTo(x, y);
    }
    mctx.strokeStyle = '#ff9f1c'; mctx.lineWidth = 2.2; mctx.stroke();

    mctx.fillStyle = '#ffffff';
    mctx.beginPath(); mctx.arc(wToX(state.driveWatts), mmToY(pt.X_peak_mm), 4, 0, Math.PI * 2); mctx.fill();
    mctx.strokeStyle = '#334155'; mctx.strokeRect(m.left, m.top, pw, ph);

    requestAnimationFrame(render);
  }

  q('[data-act="ylog"]').onclick = (e) => { state.yScale = 'log'; e.target.classList.add('active'); q('[data-act="ylin"]').classList.remove('active'); };
  q('[data-act="ylin"]').onclick = (e) => { state.yScale = 'linear'; e.target.classList.add('active'); q('[data-act="ylog"]').classList.remove('active'); };
  q('[data-act="f200"]').onclick = (e) => { state.fMax = 200; e.target.classList.add('active'); q('[data-act="f500"]').classList.remove('active'); recalculate(); };
  q('[data-act="f500"]').onclick = (e) => { state.fMax = 500; e.target.classList.add('active'); q('[data-act="f200"]').classList.remove('active'); recalculate(); };
  q('[data-act="unlock"]').onclick = (e) => { state.lockedFreq = null; e.target.style.display = 'none'; };

  el('driveSlider').oninput = (e) => { state.driveWatts = parseInt(e.target.value, 10); recalculate(); };
  el('inMode').onchange = (e) => { state.enclosure.mode = e.target.value; syncUI(); recalculate(); };
  el('inVb').oninput = (e) => { const v = parseFloat(e.target.value); if (v > 0) { state.enclosure.Vb = v; el('vbFt3').textContent = `${(v * L_TO_FT3).toFixed(2)} ft³`; recalculate(); } };
  el('inFb').oninput = (e) => { const v = parseFloat(e.target.value); if (v > 0) { state.enclosure.Fb = v; recalculate(); } };
  el('inHpfOrder').onchange = (e) => { state.enclosure.hpfOrder = parseInt(e.target.value, 10); recalculate(); };
  el('inHpfFreq').oninput = (e) => { const v = parseFloat(e.target.value); if (v > 0) { state.enclosure.hpfFreq = v; recalculate(); } };

  host.querySelectorAll('[data-ts]').forEach(inp => {
    inp.oninput = (e) => {
      const val = parseFloat(e.target.value);
      if (!isNaN(val) && val > 0) { state.driver[inp.dataset.ts] = val; recalculate(); }
    };
  });

  mainCanvas.onmousemove = (e) => {
    const rect = mainCanvas.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    state.mouse = (x >= plotX && x <= plotX + plotW && y >= plotY && y <= plotY + plotH)
      ? { active: true, x, y } : { active: false, x: 0, y: 0 };
  };
  mainCanvas.onmouseleave = () => { state.mouse.active = false; };
  mainCanvas.onclick = (e) => {
    const rect = mainCanvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    if (x >= plotX && x <= plotX + plotW) {
      state.lockedFreq = xToFreq(x);
      q('[data-act="unlock"]').style.display = 'inline-block';
    }
  };

  const ro = 'ResizeObserver' in window ? new ResizeObserver(resize) : null;
  if (ro) { ro.observe(el('mainWrap')); ro.observe(el('miniWrap')); }
  window.addEventListener('resize', resize);

  syncUI();
  recalculate();
  resize();
  requestAnimationFrame(render);

  return {
    resize,
    updateDriver(rawDriver) {
      state.driver = normalizeDriverForPower(rawDriver);
      syncUI();
      recalculate();
    },
    updateEnclosure(newEnc) {
      state.enclosure = { ...state.enclosure, ...newEnc };
      syncUI();
      recalculate();
    },
    updatePower(watts) {
      if (watts > 0) {
        state.driveWatts = Math.round(watts);
        recalculate();
      }
    }
  };
}