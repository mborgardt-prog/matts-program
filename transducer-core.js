// transducer-core.js — Acoustic Solver, Horn/STL/DXF Geometry & Admin Datasheet Engine

export const RHO0 = 1.2041;
export const C0 = 343.2;
export const L_PER_FT3 = 28.316846592;
export const MM_PER_IN = 25.4;
export const CM2_PER_IN2 = 6.4516;

export const POLAR_2D_COLORS = ['#3b82f6', '#22c55e', '#eab308', '#ef4444'];
export const PLOTLY_COLORSCALE = [
  [0.00, '#1d4ed8'],
  [0.22, '#06b6d4'],
  [0.45, '#22c55e'],
  [0.68, '#eab308'],
  [0.85, '#f97316'],
  [1.00, '#ef4444']
];

export const DEFAULT_DRIVERS = [
  { brand: "Image Dynamics", model: "IDMAX 12 D2 (Series 4Ω)", size_mm: 305, fs: 24.9, re: 3.6, qms: 3.42, qes: 0.39, qts: 0.35, vas_l: 74.5, sd_cm2: 485, xmax_mm: 24.4, bl: 19.4, le_mh: 2.1, pe: 1000 },
  { brand: "Dayton Audio", model: "RSS315HO-4 (12\")", size_mm: 305, fs: 27.9, re: 3.3, qms: 3.61, qes: 0.44, qts: 0.39, vas_l: 41.5, sd_cm2: 483, xmax_mm: 12.3, bl: 16.9, le_mh: 1.35, pe: 700 },
  { brand: "B&C Speakers", model: "18TBW100 (18\" Horn/Sub)", size_mm: 460, fs: 33.0, re: 5.1, qms: 5.9, qes: 0.34, qts: 0.32, vas_l: 206.0, sd_cm2: 1210, xmax_mm: 12.0, bl: 26.5, le_mh: 2.4, pe: 1500 },
  { brand: "Eminence", model: "Kappa Pro-15LF-2 (15\")", size_mm: 381, fs: 35.0, re: 5.2, qms: 6.28, qes: 0.33, qts: 0.31, vas_l: 178.4, sd_cm2: 856, xmax_mm: 6.7, bl: 20.6, le_mh: 1.4, pe: 600 },
  { brand: "Fostex", model: "FE206En (8\" BLH Fullrange)", size_mm: 200, fs: 39.0, re: 7.2, qms: 4.85, qes: 0.19, qts: 0.18, vas_l: 68.0, sd_cm2: 208, xmax_mm: 2.5, bl: 10.9, le_mh: 0.18, pe: 90 },
  { brand: "Tang Band", model: "W8-1772 (8\" Horn/BLH)", size_mm: 203, fs: 42.0, re: 6.5, qms: 4.40, qes: 0.27, qts: 0.25, vas_l: 55.2, sd_cm2: 214, xmax_mm: 4.0, bl: 10.4, le_mh: 0.25, pe: 80 },
  { brand: "SB Acoustics", model: "SB17MFC35-8 (6.5\" Midwoofer)", size_mm: 170, fs: 36.0, re: 6.1, qms: 5.2, qes: 0.40, qts: 0.37, vas_l: 23.0, sd_cm2: 118, xmax_mm: 5.5, bl: 7.6, le_mh: 0.55, pe: 60 },
  { brand: "Peerless", model: "XXLS-P830845 (12\")", size_mm: 305, fs: 23.5, re: 5.8, qms: 7.6, qes: 0.34, qts: 0.33, vas_l: 110.0, sd_cm2: 466, xmax_mm: 12.5, bl: 16.8, le_mh: 2.9, pe: 350 }
];

export const SQLITE_SCHEMA_TEXT = `-- TransducerVault / TransducerLab SQLite Schema
CREATE TABLE IF NOT EXISTS drivers (
  id TEXT PRIMARY KEY,
  company TEXT,
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  size_in REAL,
  coil TEXT,
  znom REAL,
  re REAL,
  fs REAL,
  qms REAL,
  qes REAL,
  qts REAL,
  vas_l REAL,
  sd_cm2 REAL,
  cms_um_n REAL,
  mms_g REAL,
  bl REAL,
  le_mh REAL,
  xmax_mm REAL,
  xmech_mm REAL,
  pmax_w REAL,
  pdyn_w REAL,
  audit_status TEXT DEFAULT 'PASS',
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_drivers_brand_model ON drivers(brand, model);`;

export const JS_BRIDGE_TEXT = `// TransducerLab Modular JS Bridge
import { mountPowerOverlay } from './power-overlay.js';

// Push any driver or enclosure update directly to the Power Overlay tab:
// powerWidget.updateDriver(state.drivers[state.driverIdx]);
// powerWidget.updateEnclosure({ mode: 'ported', Vb: state.vb_l, Fb: state.fb });`;

// Complex math helpers
export const C = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1]],
  mul: (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]],
  div: (a, b) => {
    const d = b[0] * b[0] + b[1] * b[1] || 1e-30;
    return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
  },
  abs: a => Math.hypot(a[0], a[1]),
  arg: a => Math.atan2(a[1], a[0]),
  scale: (a, s) => [a[0] * s, a[1] * s],
  inv: a => {
    const d = a[0] * a[0] + a[1] * a[1] || 1e-30;
    return [a[0] / d, -a[1] / d];
  }
};

export function besselJ1(x) {
  if (Math.abs(x) < 1e-8) return 0;
  const ax = Math.abs(x);
  if (ax < 8.0) {
    const y = x * x;
    const ans1 = x * (72362614232.0 + y * (-7895059235.0 + y * (242396853.1 + y * (-2972611.439 + y * (15704.48260 + y * (-30.16036606))))));
    const ans2 = 144725228442.0 + y * (2300535178.0 + y * (18583304.74 + y * (99447.43394 + y * (376.9991397 + y))));
    return ans1 / ans2;
  }
  const z = 8.0 / ax, y = z * z, xx = ax - 2.356194491;
  const ans1 = 1.0 + y * (0.183105e-2 + y * (-0.3516396496e-4 + y * (0.2457520174e-5 + y * (-0.240337019e-6))));
  const ans2 = 0.04687499995 + y * (-0.2002690873e-3 + y * (0.8449199096e-5 + y * (-0.88228987e-6 + y * 0.105787412e-6)));
  const ans = Math.sqrt(0.636619772 / ax) * (Math.cos(xx) * ans1 - z * Math.sin(xx) * ans2);
  return x < 0 ? -ans : ans;
}

export function besselJ0(x) {
  const ax = Math.abs(x);
  if (ax < 8.0) {
    const y = x * x;
    const ans1 = 57568490574.0 + y * (-13362590354.0 + y * (651619640.7 + y * (-11214424.18 + y * (77392.33017 + y * (-184.9052456)))));
    const ans2 = 57568490411.0 + y * (1029532985.0 + y * (9494680.718 + y * (59272.64853 + y * (267.8532712 + y))));
    return ans1 / ans2;
  }
  let ak = 1, P = 1, Q = 0;
  for (let k = 1; k <= 10; k++) {
    ak *= (-(2 * k - 1) * (2 * k - 1)) / (8 * k);
    const term = ak / Math.pow(ax, k);
    if (k % 2 === 0) P += ((k / 2) % 2 === 0 ? 1 : -1) * term;
    else Q += (((k - 1) / 2) % 2 === 0 ? 1 : -1) * term;
  }
  const w = ax - Math.PI / 4;
  return Math.sqrt(2 / (Math.PI * ax)) * (Math.cos(w) * P - Math.sin(w) * Q);
}

export function struveH1(z) {
  if (Math.abs(z) < 1e-9) return 0;
  return 2 / Math.PI - besselJ0(z)
    + (16 / Math.PI - 5) * Math.sin(z) / z
    + (12 - 36 / Math.PI) * (1 - Math.cos(z)) / (z * z);
}

export function radImpedance(k, S, solidAngleFactor) {
  const a = Math.sqrt(S / Math.PI);
  const ka = k * a;
  const scale = 2 / solidAngleFactor;
  const Rr = (RHO0 * C0 / S) * scale * (1 - besselJ1(2 * ka) / (ka || 1e-9));
  const Xr = (RHO0 * C0 / S) * scale * (struveH1(2 * ka) / (ka || 1e-9));
  return [Math.max(1e-6, Rr), Xr];
}

export function directivityRGB(t) {
  const stops = [
    { t: 0.00, c: [29, 78, 216] },
    { t: 0.25, c: [6, 182, 212] },
    { t: 0.48, c: [34, 197, 94] },
    { t: 0.74, c: [234, 179, 8] },
    { t: 1.00, c: [239, 68, 68] }
  ];
  const tc = Math.max(0, Math.min(1, t));
  for (let i = 0; i < stops.length - 1; i++) {
    if (tc >= stops[i].t && tc <= stops[i + 1].t) {
      const u = (tc - stops[i].t) / (stops[i + 1].t - stops[i].t);
      const r = Math.round(stops[i].c[0] + u * (stops[i + 1].c[0] - stops[i].c[0]));
      const g = Math.round(stops[i].c[1] + u * (stops[i + 1].c[1] - stops[i].c[1]));
      const b = Math.round(stops[i].c[2] + u * (stops[i + 1].c[2] - stops[i].c[2]));
      return `rgb(${r},${g},${b})`;
    }
  }
  return 'rgb(239,68,68)';
}

export function hornAreaAt(state, x_m) {
  const S1 = state.s1_cm2 * 1e-4;
  const S2 = state.s2_cm2 * 1e-4;
  const L = Math.max(0.05, state.l12_mm * 1e-3);
  const u = Math.max(0, Math.min(1, x_m / L));
  const ratio = Math.max(1.01, S2 / S1);
  const flare = state.hornFlare;

  if (flare === 'conical') {
    const r1 = Math.sqrt(S1), r2 = Math.sqrt(S2);
    const r = r1 + (r2 - r1) * u;
    return r * r;
  }
  if (flare === 'exp') {
    const m = Math.log(ratio) / L;
    return S1 * Math.exp(m * x_m);
  }
  if (flare === 'hypex') {
    const T = Math.max(0, Math.min(2, state.hypexT));
    const target = Math.sqrt(ratio);
    let lo = 0, hi = 20;
    for (let i = 0; i < 36; i++) {
      const mid = 0.5 * (lo + hi);
      if (Math.cosh(mid) + T * Math.sinh(mid) < target) lo = mid; else hi = mid;
    }
    const arg = 0.5 * (lo + hi) * u;
    const g = Math.cosh(arg) + T * Math.sinh(arg);
    return S1 * g * g;
  }
  if (flare === 'tractrix') {
    const R1 = Math.sqrt(S1 / Math.PI), R2 = Math.sqrt(S2 / Math.PI);
    const xMax = R2 * Math.log((R2 + Math.sqrt(Math.max(0, R2 * R2 - R1 * R1))) / R1) - Math.sqrt(Math.max(0, R2 * R2 - R1 * R1));
    const xTarget = (1 - u) * xMax;
    let lo = R1, hi = R2;
    for (let i = 0; i < 32; i++) {
      const r = 0.5 * (lo + hi);
      const sq = Math.sqrt(Math.max(0, R2 * R2 - r * r));
      const xVal = R2 * Math.log((R2 + sq) / r) - sq;
      if (xVal > xTarget) lo = r; else hi = r;
    }
    const r = 0.5 * (lo + hi);
    return Math.PI * r * r;
  }
  const uSplit = 0.35;
  const Ssplit = S1 * Math.pow(ratio, 0.28);
  if (u <= uSplit) {
    const m = Math.log(Ssplit / S1) / (uSplit * L);
    return S1 * Math.exp(m * x_m);
  }
  const rA = Math.sqrt(Ssplit), rB = Math.sqrt(S2);
  const t = (u - uSplit) / (1 - uSplit);
  const r = rA + (rB - rA) * t;
  return r * r;
}

export function hornCutoffHz(state) {
  const S1 = state.s1_cm2 * 1e-4, S2 = state.s2_cm2 * 1e-4;
  const L = Math.max(0.05, state.l12_mm * 1e-3);
  const ratio = Math.max(1.01, S2 / S1);
  if (state.hornFlare === 'exp') return (Math.log(ratio) / L) * C0 / (4 * Math.PI);
  if (state.hornFlare === 'hypex') {
    const T = Math.max(0, Math.min(2, state.hypexT));
    const target = Math.sqrt(ratio);
    let lo = 0, hi = 20;
    for (let i = 0; i < 48; i++) {
      const mid = 0.5 * (lo + hi);
      if (Math.cosh(mid) + T * Math.sinh(mid) < target) lo = mid; else hi = mid;
    }
    return ((0.5 * (lo + hi)) / L) * C0 / (2 * Math.PI);
  }
  if (state.hornFlare === 'tractrix') return C0 / (2 * Math.PI * Math.sqrt(S2 / Math.PI));
  return null;
}

export function effectiveQts(d) {
  return (d.qms > 0 && d.qes > 0) ? (d.qms * d.qes) / (d.qms + d.qes) : d.qts;
}

export function effectiveBl(d) {
  const Sd = d.sd_cm2 * 1e-4;
  const Vas = d.vas_l * 1e-3;
  if (!(d.qes > 0 && d.re > 0 && Sd > 0 && Vas > 0 && d.fs > 0)) return d.bl;
  const Cms = Vas / (RHO0 * C0 * C0 * Sd * Sd);
  const ws = 2 * Math.PI * d.fs;
  const Mms = 1 / (ws * ws * Cms);
  return Math.sqrt(ws * Mms * d.re / d.qes);
}

export function solveSystem(state, angleOverride = null) {
  const d = state.drivers[state.driverIdx];
  const freqs = [];
  const fMin = 15, fMax = 20000, N = 220;
  const logMin = Math.log10(fMin), logMax = Math.log10(fMax);
  for (let i = 0; i < N; i++) freqs.push(Math.pow(10, logMin + (logMax - logMin) * i / (N - 1)));

  const Sd = d.sd_cm2 * 1e-4;
  const Vas = d.vas_l * 1e-3;
  const Cms = Vas / (RHO0 * C0 * C0 * Sd * Sd);
  const ws = 2 * Math.PI * d.fs;
  const Mms = 1 / (ws * ws * Cms);
  const Rms = Math.sqrt(Mms / Cms) / d.qms;
  const Bl = effectiveBl(d);
  const Re = d.re + state.rg;
  const Le = d.le_mh * 1e-3;
  const Vdrive = Math.sqrt(state.power * d.re);
  const drvRad = Math.sqrt(Sd / Math.PI);
  const ang = angleOverride !== null ? angleOverride : state.angleDeg;

  const spl = [], phase = [], gd = [], exc = [], imp = [], vel = [];
  const type = state.encType;

  let Sp = Math.PI * Math.pow((state.portDia_mm * 1e-3) / 2, 2) * state.portQty;
  if (state.portType === 'slot') Sp = (state.slotW_mm * 1e-3) * (state.slotH_mm * 1e-3) * state.portQty;
  const Vb = Math.max(0.001, state.vb_l * 1e-3);
  const Cab = Vb / (RHO0 * C0 * C0);
  const wb = 2 * Math.PI * state.fb;
  const Map = 1 / (wb * wb * Cab);
  const SpSingle = Sp / Math.max(1, state.portQty);
  const portLen_m = Math.max(0.01, (Map * Sp / RHO0) - 1.46 * Math.sqrt(SpSingle / Math.PI));

  const Vf = Math.max(0.001, state.vf_l * 1e-3);
  const Caf = Vf / (RHO0 * C0 * C0);
  const wf = 2 * Math.PI * state.ff;
  const Maf = 1 / (wf * wf * Caf);

  const Nseg = 48;
  const Lhorn = Math.max(0.05, state.l12_mm * 1e-3);
  const dx = Lhorn / Nseg;
  const S1 = state.s1_cm2 * 1e-4;
  const S2 = state.s2_cm2 * 1e-4;
  const segAreas = [];
  for (let i = 0; i <= Nseg; i++) segAreas.push(hornAreaAt(state, i * dx));
  const Carc = Math.max(1e-9, (state.vrc_l * 1e-3) / (RHO0 * C0 * C0));
  const Catc = Math.max(1e-10, (state.vtc_l * 1e-3) / (RHO0 * C0 * C0));

  let prevPhase = 0;
  for (let i = 0; i < freqs.length; i++) {
    const f = freqs[i];
    const w = 2 * Math.PI * f;
    const k = w / C0;

    const Ze = [Re, w * Le];
    const Zma = [Rms / (Sd * Sd), (w * Mms - 1 / (w * Cms)) / (Sd * Sd)];
    const Bl2_Sd2 = (Bl * Bl) / (Sd * Sd);
    const Zem_a = C.scale(C.inv(Ze), Bl2_Sd2);

    let Urad = [0, 0], Ud = [0, 0], Up_vel = 0, Ztot_e = Ze;

    if (type === 'sealed') {
      const Zcab = [1 / (w * Cab * state.ql), -1 / (w * Cab)];
      const Zrad = radImpedance(k, Sd, state.solidAngle);
      const Za_tot = C.add(C.add(Zma, Zcab), Zrad);
      const Zall = C.add(Za_tot, Zem_a);
      Ud = C.div(C.scale(C.inv(Ze), Vdrive * Bl / Sd), Zall);
      Urad = Ud;
      Ztot_e = C.add(Ze, C.scale(C.inv(Za_tot), Bl2_Sd2));
    } else if (type === 'vented') {
      const Ral = state.ql / (wb * Cab);
      const Rap = (wb * Map) / 15;
      const Zp = [Rap, w * Map];
      const Zc = [0, -1 / (w * Cab)];
      const Zbox = C.inv(C.add(C.add(C.inv(Zc), [1 / Ral, 0]), C.inv(Zp)));
      const Zrad = radImpedance(k, Sd, state.solidAngle);
      const Za_tot = C.add(C.add(Zma, Zbox), Zrad);
      Ud = C.div(C.scale(C.inv(Ze), Vdrive * Bl / Sd), C.add(Za_tot, Zem_a));
      const Up = C.div(C.mul(Ud, Zbox), Zp);
      Urad = C.sub(Ud, Up);
      Up_vel = C.abs(Up) / Sp;
      Ztot_e = C.add(Ze, C.scale(C.inv(Za_tot), Bl2_Sd2));
    } else if (type === 'bp4') {
      const Zrear = [1 / (w * Cab * state.ql), -1 / (w * Cab)];
      const Zpf = [(wf * Maf) / 14, w * Maf];
      const Zcf = [0, -1 / (w * Caf)];
      const Zfront = C.inv(C.add(C.inv(Zcf), C.inv(Zpf)));
      const Za_tot = C.add(C.add(Zma, Zrear), Zfront);
      Ud = C.div(C.scale(C.inv(Ze), Vdrive * Bl / Sd), C.add(Za_tot, Zem_a));
      const Upf = C.div(C.mul(Ud, Zfront), Zpf);
      Urad = Upf;
      Up_vel = C.abs(Upf) / Sp;
      Ztot_e = C.add(Ze, C.scale(C.inv(Za_tot), Bl2_Sd2));
    } else if (type === 'bp6') {
      const Zpr = [(wb * Map) / 14, w * Map];
      const Zrear = C.inv(C.add(C.inv([0, -1 / (w * Cab)]), C.inv(Zpr)));
      const Zpf = [(wf * Maf) / 14, w * Maf];
      const Zfront = C.inv(C.add(C.inv([0, -1 / (w * Caf)]), C.inv(Zpf)));
      const Za_tot = C.add(C.add(Zma, Zrear), Zfront);
      Ud = C.div(C.scale(C.inv(Ze), Vdrive * Bl / Sd), C.add(Za_tot, Zem_a));
      const Upr = C.div(C.mul(Ud, Zrear), Zpr);
      const Upf = C.div(C.mul(Ud, Zfront), Zpf);
      Urad = C.sub(Upf, Upr);
      Up_vel = Math.max(C.abs(Upf), C.abs(Upr)) / Sp;
      Ztot_e = C.add(Ze, C.scale(C.inv(Za_tot), Bl2_Sd2));
    } else {
      const Zm = radImpedance(k, S2, state.solidAngle);
      let A = [1, 0], B = [0, 0], Cm = [0, 0], D = [1, 0];
      const ckd = Math.cos(k * dx), skd = Math.sin(k * dx);
      for (let s = 0; s < Nseg; s++) {
        const Smid = 0.5 * (segAreas[s] + segAreas[s + 1]);
        const Zc_seg = RHO0 * C0 / Smid;
        const a = [ckd, 0], b = [0, Zc_seg * skd], c = [0, skd / Zc_seg], d_ = [ckd, 0];
        const nA = C.add(C.mul(A, a), C.mul(B, c));
        const nB = C.add(C.mul(A, b), C.mul(B, d_));
        const nC = C.add(C.mul(Cm, a), C.mul(D, c));
        const nD = C.add(C.mul(Cm, b), C.mul(D, d_));
        A = nA; B = nB; Cm = nC; D = nD;
      }
      const denZ = C.add(C.mul(Cm, Zm), D);
      const Zhorn = C.div(C.add(C.mul(A, Zm), B), denZ);
      const Zth_loaded = C.inv(C.add(C.inv(Zhorn), [0, w * Catc]));

      if (type === 'flh') {
        const Zrc = [1 / (w * Carc * state.ql), -1 / (w * Carc)];
        const Za_tot = C.add(C.add(Zma, Zrc), Zth_loaded);
        Ud = C.div(C.scale(C.inv(Ze), Vdrive * Bl / Sd), C.add(Za_tot, Zem_a));
        const Uth = C.div(C.mul(Ud, Zth_loaded), Zhorn);
        Urad = C.div(Uth, denZ);
        Up_vel = C.abs(Uth) / S1;
        Ztot_e = C.add(Ze, C.scale(C.inv(Za_tot), Bl2_Sd2));
      } else {
        const Zrad_f = radImpedance(k, Sd, state.solidAngle);
        const Za_tot = C.add(C.add(Zma, Zrad_f), Zth_loaded);
        Ud = C.div(C.scale(C.inv(Ze), Vdrive * Bl / Sd), C.add(Za_tot, Zem_a));
        const Uth = C.div(C.mul(Ud, Zth_loaded), Zhorn);
        Urad = C.sub(Ud, C.div(Uth, denZ));
        Up_vel = C.abs(Uth) / S1;
        Ztot_e = C.add(Ze, C.scale(C.inv(Za_tot), Bl2_Sd2));
      }
    }

    const spaceGain = 2 / state.solidAngle;
    let p1m = C.mul([0, w * RHO0 * spaceGain / (2 * Math.PI)], Urad);

    if (state.bemEnabled) {
      const effRad = (type === 'flh') ? Math.sqrt(S2 / Math.PI) : drvRad;
      const W = Math.max(0.1, state.bafW_mm * 1e-3);
      const H = Math.max(0.1, state.bafH_mm * 1e-3);
      const Rb = 0.5 * Math.sqrt(W * H / Math.PI) * 1.15;
      const kR = k * Rb;
      const stepMag = 0.5 + 0.5 * (kR * kR) / (kR * kR + 1.45);
      const ripple = 1 + 0.11 * Math.sin(2.1 * kR) * Math.exp(-0.22 * kR);
      const arg = k * effRad * Math.sin(ang * Math.PI / 180);
      const dir = arg < 1e-5 ? 1.0 : Math.abs(2 * besselJ1(arg) / arg);
      const ph = -0.35 * Math.atan(kR);
      const mag = Math.max(0.05, stepMag * ripple * Math.max(0.06, dir));
      p1m = C.mul(p1m, [mag * Math.cos(ph), mag * Math.sin(ph)]);
    }

    const splDb = 20 * Math.log10(Math.max(1e-9, C.abs(p1m)) / 20e-6);
    const phDeg = C.arg(p1m) * 180 / Math.PI;
    let dPh = phDeg - prevPhase;
    while (dPh > 180) dPh -= 360;
    while (dPh < -180) dPh += 360;
    const gdMs = i === 0 ? 0 : Math.max(-20, Math.min(80, -(dPh * Math.PI / 180) / (2 * Math.PI * (f - freqs[i - 1])) * 1000));
    prevPhase = phDeg;

    spl.push(splDb);
    phase.push(phDeg);
    gd.push(gdMs);
    exc.push((Math.SQRT2 * C.abs(Ud) / (w * Sd)) * 1000);
    imp.push(C.abs(Ztot_e));
    vel.push(Up_vel);
  }

  let maxSpl = -999, maxExc = 0, maxVel = 0, minImp = 999, pbSum = 0, pbCnt = 0;
  for (let i = 0; i < freqs.length; i++) {
    if (freqs[i] >= 25 && freqs[i] <= 400 && spl[i] > maxSpl) maxSpl = spl[i];
    if (exc[i] > maxExc) maxExc = exc[i];
    if (vel[i] > maxVel) maxVel = vel[i];
    if (imp[i] < minImp) minImp = imp[i];
    if (freqs[i] >= 80 && freqs[i] <= 200) { pbSum += spl[i]; pbCnt++; }
  }
  const refLvl = pbCnt ? pbSum / pbCnt : maxSpl;
  let f3 = freqs[0];
  for (let i = 0; i < freqs.length; i++) {
    if (spl[i] >= refLvl - 3) { f3 = freqs[i]; break; }
  }

  return { freqs, spl, phase, gd, exc, imp, vel, f3, refLvl, maxSpl, maxExc, maxVel, minImp, portLen_mm: portLen_m * 1000, Sp_cm2: Sp * 1e4 };
}

export function smoothArray(freqs, vals, octFrac) {
  if (!octFrac || octFrac <= 0) return vals.slice();
  const fMin = freqs[0], fMax = freqs[freqs.length - 1];
  const ptsPerOct = 120;
  const nFine = Math.max(2, Math.ceil(Math.log2(fMax / fMin) * ptsPerOct) + 1);
  const fineF = new Float64Array(nFine);
  const fineP = new Float64Array(nFine);
  let seg = 0;
  for (let i = 0; i < nFine; i++) {
    const f = fMin * Math.pow(2, i / ptsPerOct);
    fineF[i] = f;
    if (f >= fMax) { fineP[i] = Math.pow(10, vals[vals.length - 1] / 10); continue; }
    while (seg < freqs.length - 2 && freqs[seg + 1] < f) seg++;
    const t = (Math.log(f) - Math.log(freqs[seg])) / ((Math.log(freqs[seg + 1]) - Math.log(freqs[seg])) || 1e-9);
    fineP[i] = Math.pow(10, (vals[seg] + t * (vals[seg + 1] - vals[seg])) / 10);
  }
  const halfFactor = Math.pow(2, 0.5 / octFrac);
  const out = new Array(freqs.length);
  let lo = 0, hi = 0;
  for (let i = 0; i < freqs.length; i++) {
    const fLo = freqs[i] / halfFactor, fHi = freqs[i] * halfFactor;
    while (lo < nFine && fineF[lo] < fLo) lo++;
    if (hi < lo) hi = lo;
    while (hi < nFine && fineF[hi] <= fHi) hi++;
    let sum = 0;
    for (let j = lo; j < hi; j++) sum += fineP[j];
    out[i] = (hi - lo) ? 10 * Math.log10(sum / (hi - lo)) : vals[i];
  }
  return out;
}

export function buildHornThroatSTLMesh(state) {
  const Ltot = Math.max(50, state.l12_mm);
  const x0 = Math.max(0, Math.min(Ltot - 10, state.stlX0_mm));
  const len = Math.max(10, Math.min(Ltot - x0, state.stlLen_mm));
  const wall = Math.max(1.2, state.stlWall_mm);
  const rings = Math.max(12, Math.min(96, Math.round(state.stlRings)));
  const isRound = state.stlShape === 'round';
  const W = Math.max(40, state.hornW_mm);
  const Ncirc = isRound ? 48 : 4;
  const flangeOn = state.stlFlangeOn;
  const flangeM = Math.max(4, state.stlFlangeMargin_mm);
  const flangeT = Math.max(2, state.stlFlangeThk_mm);

  function ringPoints(x_mm, offset_mm) {
    const S_mm2 = hornAreaAt(state, x_mm * 1e-3) * 1e6;
    const pts = [];
    if (isRound) {
      const r = Math.sqrt(S_mm2 / Math.PI) + offset_mm;
      for (let j = 0; j < Ncirc; j++) {
        const th = (2 * Math.PI * j) / Ncirc;
        pts.push([x_mm - x0, r * Math.cos(th), r * Math.sin(th)]);
      }
    } else {
      const hHalf = (S_mm2 / W) * 0.5 + offset_mm;
      const wHalf = W * 0.5 + offset_mm;
      pts.push([x_mm - x0, wHalf, hHalf], [x_mm - x0, -wHalf, hHalf], [x_mm - x0, -wHalf, -hHalf], [x_mm - x0, wHalf, -hHalf]);
    }
    return pts;
  }

  const innerRings = [], outerRings = [];
  for (let i = 0; i <= rings; i++) {
    const xm = x0 + (len * i) / rings;
    innerRings.push(ringPoints(xm, 0));
    outerRings.push(ringPoints(xm, wall));
  }

  const tris = [];
  const pushQuad = (a, b, c, d) => { tris.push([a, b, c]); tris.push([a, c, d]); };

  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < Ncirc; j++) {
      const jn = (j + 1) % Ncirc;
      pushQuad(innerRings[i][j], innerRings[i + 1][j], innerRings[i + 1][jn], innerRings[i][jn]);
      pushQuad(outerRings[i][j], outerRings[i][jn], outerRings[i + 1][jn], outerRings[i + 1][j]);
    }
  }
  for (let j = 0; j < Ncirc; j++) {
    const jn = (j + 1) % Ncirc;
    pushQuad(innerRings[rings][j], outerRings[rings][j], outerRings[rings][jn], innerRings[rings][jn]);
  }
  if (!flangeOn) {
    for (let j = 0; j < Ncirc; j++) {
      const jn = (j + 1) % Ncirc;
      pushQuad(innerRings[0][j], innerRings[0][jn], outerRings[0][jn], outerRings[0][j]);
    }
  } else {
    const flFront = ringPoints(x0, wall + flangeM);
    const flBackOuter = flFront.map(p => [-flangeT, p[1], p[2]]);
    const flBackInner = innerRings[0].map(p => [-flangeT, p[1], p[2]]);
    for (let j = 0; j < Ncirc; j++) {
      const jn = (j + 1) % Ncirc;
      pushQuad(flBackInner[j], innerRings[0][j], innerRings[0][jn], flBackInner[jn]);
      pushQuad(flBackInner[j], flBackInner[jn], flBackOuter[jn], flBackOuter[j]);
      pushQuad(flBackOuter[j], flBackOuter[jn], flFront[jn], flFront[j]);
      pushQuad(outerRings[0][j], flFront[j], flFront[jn], outerRings[0][jn]);
    }
  }

  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, minZ = 1e9, maxZ = -1e9, vol6 = 0;
  for (const [a, b, c] of tris) {
    for (const p of [a, b, c]) {
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
      if (p[2] < minZ) minZ = p[2]; if (p[2] > maxZ) maxZ = p[2];
    }
    vol6 += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  const vol_cm3 = Math.abs(vol6 / 6) / 1000;
  return {
    tris,
    bbox: { dx: maxX - minX, dy: maxY - minY, dz: maxZ - minZ, minX, maxX, minY, maxY, minZ, maxZ },
    triCount: tris.length,
    vol_cm3,
    pla_g: vol_cm3 * 1.24
  };
}

export function parseCSVText(text) {
  const rows = text.trim().split(/\r?\n/).map(line => {
    const out = []; let cur = '', inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') { if (inQ && line[i + 1] === '"') { cur += '"'; i++; } else inQ = !inQ; }
      else if (ch === ',' && !inQ) { out.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    out.push(cur.trim());
    return out;
  });
  if (rows.length < 2) return [];
  const hdr = rows[0].map(h => h.toLowerCase());
  const parsed = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i]; if (r.length < 5) continue;
    const get = k => r[hdr.indexOf(k)];
    const num = (k, def) => { const v = parseFloat(get(k)); return isNaN(v) ? def : v; };
    const qms = num('qms', 4.5), qes = num('qes', 0.38);
    parsed.push({
      brand: get('brand') || 'Custom',
      model: get('model') || `Driver ${i}`,
      size_mm: num('size_mm', 305),
      fs: num('fs', 32), re: num('re', 4), qms, qes,
      qts: num('qts', Number(((qms * qes) / (qms + qes)).toFixed(3))),
      vas_l: num('vas_l', 60), sd_cm2: num('sd_cm2', 500),
      xmax_mm: num('xmax_mm', 10), bl: num('bl', 15),
      le_mh: num('le_mh', 1.2), pe: num('pe', 300)
    });
  }
  return parsed;
}