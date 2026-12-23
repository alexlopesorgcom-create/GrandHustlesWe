import type { Lang } from '@/lib/content/site';
import { INK, chamferPath, clamp01, easeOut, mix } from '../theatre/kit';

/**
 * What the screens of the order flow show, drawn on canvases in the site's fonts. Casa Comal is the
 * Experience Lab's invented restaurant (lib/lab/food.ts): same dishes, same prices. Every screen
 * carries a demo mark; the payment says it is a simulation and charges nothing.
 */

export type Fonts = { sans: string; serif: string; mono: string };

const money = (v: number) => `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function text(c: CanvasRenderingContext2D, s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left') {
  c.font = font;
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillText(s, x, y);
}

/** A chip with an outline: DEMO, SIMULATION… Returns its width. */
function chip(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, align: 'left' | 'right' | 'center', mono: string) {
  c.font = `500 ${size}px ${mono}`;
  const w = c.measureText(s).width + size * 2;
  const h = size * 2.2;
  const x0 = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
  c.strokeStyle = color;
  c.lineWidth = Math.max(1.5, size / 9);
  chamferPath(c, x0, y - h / 2, w, h, size * 0.45);
  c.stroke();
  text(c, s, x0 + w / 2, y + 1, `500 ${size}px ${mono}`, color, 'center');
  return w;
}

/** The order of table 4: the same dishes and prices as the Lab's Casa Comal. */
export const ORDER = {
  number: 'A-1043',
  table: 4,
  lines: [
    { qty: 1, name: 'Tacos de suadero', price: 12 },
    { qty: 1, name: 'Quesadilla de maíz azul', price: 9 },
    { qty: 2, name: 'Agua de jamaica', price: 4 },
  ],
  total: 29,
};
const MENU = [
  { name: 'Tacos de suadero', price: 12 },
  { name: 'Quesadilla de maíz azul', price: 9 },
  { name: 'Agua de jamaica', price: 4 },
  { name: 'Guacamole', price: 8 },
];

// ───────────────────────────── The phone ─────────────────────────────

export interface PhoneState {
  /** 0: waiting for the tag · 1: the menu · 2: the payment sheet. */
  mode: 0 | 1 | 2;
  /** NFC rings, 0…1 (quantized by the caller). */
  pulse: number;
  /** Dishes added so far, 0…4 (the last one twice). */
  items: number;
  /** The payment, 0…1: the sheet, then processing, then paid. */
  pay: number;
  /** A spinner's angle while processing, 0…1. */
  spin: number;
}

export function drawPhone(c: CanvasRenderingContext2D, w: number, h: number, lang: Lang, f: Fonts, s: PhoneState) {
  const es = lang === 'es';
  c.globalAlpha = 1;
  c.fillStyle = INK.bg;
  c.fillRect(0, 0, w, h);
  text(c, '21:14', 40, 44, `600 24px ${f.sans}`, INK.ink);
  // The status bar's battery and signal, as plain shapes.
  c.fillStyle = INK.ink;
  c.fillRect(w - 86, 36, 40, 17);
  c.fillRect(w - 44, 41, 4, 7);
  for (let i = 0; i < 4; i++) c.fillRect(w - 150 + i * 10, 52 - (i + 1) * 4, 7, (i + 1) * 4);

  if (s.mode === 0) {
    const cx = w / 2;
    text(c, 'CASA COMAL', cx, 230, `500 22px ${f.mono}`, INK.muted, 'center');
    text(c, es ? 'Mesa 4' : 'Table 4', cx, 320, `400 96px ${f.serif}`, INK.ink, 'center');
    const cy = 590;
    for (let i = 0; i < 3; i++) {
      const q = (s.pulse + i / 3) % 1;
      c.strokeStyle = `rgba(59,108,255,${(1 - q) * 0.9})`;
      c.lineWidth = 4;
      c.beginPath();
      c.arc(cx, cy, 70 + q * 150, 0, Math.PI * 2);
      c.stroke();
    }
    c.fillStyle = INK.accent;
    c.beginPath();
    c.arc(cx, cy, 62, 0, Math.PI * 2);
    c.fill();
    // The contactless sign: three arcs.
    c.strokeStyle = '#fff';
    c.lineWidth = 7;
    c.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.arc(cx - 22, cy, 14 + i * 14, -0.75, 0.75);
      c.stroke();
    }
    text(c, es ? 'Acerca el teléfono' : 'Hold your phone', cx, 840, `600 38px ${f.sans}`, INK.ink, 'center');
    text(c, es ? 'a la etiqueta de la mesa' : 'to the table’s tag', cx, 890, `600 38px ${f.sans}`, INK.ink, 'center');
    text(c, es ? 'ILUSTRACIÓN' : 'ILLUSTRATION', cx, 970, `500 22px ${f.mono}`, INK.faint, 'center');
    return;
  }

  if (s.mode === 1) {
    text(c, 'CASA COMAL', 40, 118, `500 22px ${f.mono}`, INK.muted);
    chip(c, 'DEMO', w - 40, 118, 20, INK.warning, 'right', f.mono);
    text(c, es ? 'Carta' : 'Menu', 40, 196, `400 84px ${f.serif}`, INK.ink);
    text(c, es ? 'DEL COMAL Y BEBIDAS' : 'FROM THE COMAL · DRINKS', 40, 276, `500 20px ${f.mono}`, INK.faint);
    // Added so far: tacos, quesadilla, one water, then the second water.
    const qty = [s.items >= 1 ? 1 : 0, s.items >= 2 ? 1 : 0, s.items >= 4 ? 2 : s.items >= 3 ? 1 : 0, 0];
    const last = s.items >= 4 ? 2 : s.items - 1;
    MENU.forEach((d, i) => {
      const y = 316 + i * 150;
      c.fillStyle = INK.panel;
      chamferPath(c, 28, y, w - 56, 128, 14);
      c.fill();
      if (i === last) {
        c.strokeStyle = INK.accent;
        c.lineWidth = 3;
        c.stroke();
      }
      text(c, d.name, 56, y + 48, `500 29px ${f.sans}`, INK.ink);
      text(c, money(d.price), 56, y + 90, `500 24px ${f.mono}`, INK.muted);
      const q = qty[i]!;
      c.fillStyle = q ? INK.accent : INK.accentSoft;
      chamferPath(c, w - 120, y + 34, 64, 60, 9);
      c.fill();
      text(c, q ? String(q) : '+', w - 88, y + 65, `600 ${q ? 30 : 36}px ${f.sans}`, '#fff', 'center');
    });
    if (s.items > 0) {
      const n = Math.min(4, s.items);
      const total = [0, 12, 21, 25, 29][n]!;
      c.fillStyle = INK.accent;
      chamferPath(c, 28, h - 170, w - 56, 104, 14);
      c.fill();
      text(c, es ? 'Ver pedido' : 'View order', 60, h - 118, `600 32px ${f.sans}`, '#fff');
      text(c, `${n} · ${money(total)}`, w - 60, h - 118, `600 30px ${f.sans}`, '#fff', 'right');
    }
    return;
  }

  // The payment sheet.
  text(c, 'CASA COMAL', 40, 118, `500 22px ${f.mono}`, INK.muted);
  chip(c, 'DEMO', w - 40, 118, 20, INK.warning, 'right', f.mono);
  text(c, es ? 'Tu pedido' : 'Your order', 40, 196, `400 76px ${f.serif}`, INK.ink);
  text(c, es ? `MESA ${ORDER.table}` : `TABLE ${ORDER.table}`, 40, 268, `500 20px ${f.mono}`, INK.faint);
  ORDER.lines.forEach((l, i) => {
    const y = 340 + i * 74;
    text(c, `${l.qty}×`, 40, y, `500 26px ${f.mono}`, INK.muted);
    text(c, l.name, 96, y, `500 27px ${f.sans}`, INK.ink);
    text(c, money(l.qty * l.price), w - 40, y, `500 26px ${f.mono}`, INK.muted, 'right');
  });
  c.fillStyle = INK.line;
  c.fillRect(40, 560, w - 80, 2);
  text(c, 'Total', 40, 614, `600 34px ${f.sans}`, INK.ink);
  text(c, money(ORDER.total), w - 40, 614, `600 40px ${f.sans}`, INK.ink, 'right');

  const by = h - 300;
  if (s.pay < 0.4) {
    c.fillStyle = INK.accent;
    chamferPath(c, 28, by, w - 56, 110, 14);
    c.fill();
    text(c, `${es ? 'Pagar' : 'Pay'} ${money(ORDER.total)}`, w / 2, by + 56, `600 36px ${f.sans}`, '#fff', 'center');
    text(c, es ? 'PAGO DE PRUEBA · NO SE COBRA NADA' : 'TEST PAYMENT · NOTHING IS CHARGED', w / 2, by + 170, `500 19px ${f.mono}`, INK.warning, 'center');
  } else if (s.pay < 0.75) {
    c.strokeStyle = INK.accentSoft;
    c.lineWidth = 9;
    c.beginPath();
    c.arc(w / 2, by + 40, 46, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = INK.accent;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(w / 2, by + 40, 46, s.spin * Math.PI * 2, s.spin * Math.PI * 2 + 1.9);
    c.stroke();
    text(c, es ? 'Procesando…' : 'Processing…', w / 2, by + 140, `500 30px ${f.sans}`, INK.muted, 'center');
  } else {
    const k = easeOut((s.pay - 0.75) / 0.25);
    const cy = by + 20;
    c.fillStyle = INK.success;
    c.beginPath();
    c.arc(w / 2, cy, 58, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#fff';
    c.lineWidth = 10;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(w / 2 - 26, cy + 2);
    c.lineTo(w / 2 - 6, cy + 22);
    c.lineTo(mix(w / 2 - 6, w / 2 + 28, k), mix(cy + 22, cy - 18, k));
    c.stroke();
    text(c, es ? 'Pagado' : 'Paid', w / 2, by + 128, `600 44px ${f.sans}`, INK.ink, 'center');
    chip(c, es ? 'SIMULACIÓN · SIN COBRO REAL' : 'SIMULATION · NO REAL CHARGE', w / 2, by + 192, 19, INK.warning, 'center', f.mono);
    text(c, es ? `Pedido ${ORDER.number} enviado a cocina` : `Order ${ORDER.number} sent to the kitchen`, w / 2, by + 256, `500 24px ${f.sans}`, INK.muted, 'center');
  }
}

// ───────────────────────────── The kitchen board ─────────────────────────────

type Card = { id: string; where: string; lines: string[]; time: string };

/**
 * The kitchen's tablet: Control's orders board (its columns follow the order state machine). `k`:
 * 0 → the new order is not there yet; it drops into Received (to 0.45), then moves to Preparing.
 */
export function drawBoard(c: CanvasRenderingContext2D, w: number, h: number, lang: Lang, f: Fonts, k: number) {
  const es = lang === 'es';
  c.globalAlpha = 1;
  c.fillStyle = INK.bg;
  c.fillRect(0, 0, w, h);
  text(c, 'SHINOVARE CONTROL · CASA COMAL', 32, 38, `500 15px ${f.mono}`, INK.muted);
  text(c, es ? 'Pedidos' : 'Orders', 32, 78, `600 32px ${f.sans}`, INK.ink);
  chip(c, es ? 'DEMO · DATOS FICTICIOS' : 'DEMO · FICTITIOUS DATA', w - 32, 40, 14, INK.warning, 'right', f.mono);

  const cols = es ? ['RECIBIDO', 'EN PREPARACIÓN', 'LISTO'] : ['RECEIVED', 'PREPARING', 'READY'];
  const gap = 18;
  const cw = (w - 64 - gap * 2) / 3;
  const x0 = (i: number) => 32 + i * (cw + gap);
  const enter = easeOut(clamp01((k - 0.05) / 0.4));
  const move = easeOut(clamp01((k - 0.55) / 0.4));
  const counts = [1 + (enter > 0 ? 1 : 0) - (move >= 1 ? 1 : 0), 1 + (move >= 1 ? 1 : 0), 1];
  cols.forEach((name, i) => {
    text(c, name, x0(i), 128, `500 15px ${f.mono}`, INK.muted);
    c.font = `500 15px ${f.mono}`;
    const nw = c.measureText(name).width;
    text(c, String(counts[i]), x0(i) + nw + 12, 128, `600 15px ${f.mono}`, INK.ink);
    c.fillStyle = INK.line;
    c.fillRect(x0(i), 146, cw, 1.5);
  });

  const cardH = 168;
  const drawCard = (card: Card, x: number, y: number, alpha: number, accent: string | null, state: string | null) => {
    if (alpha <= 0) return;
    c.globalAlpha = alpha;
    c.fillStyle = INK.panel;
    chamferPath(c, x, y, cw, cardH, 12);
    c.fill();
    c.strokeStyle = accent ?? INK.line;
    c.lineWidth = accent ? 3 : 1;
    c.stroke();
    text(c, `#${card.id}`, x + 18, y + 30, `600 19px ${f.mono}`, INK.ink);
    text(c, card.time, x + cw - 18, y + 30, `500 17px ${f.mono}`, INK.muted, 'right');
    text(c, card.where, x + 18, y + 62, `500 18px ${f.sans}`, INK.muted);
    card.lines.forEach((l, j) => text(c, l, x + 18, y + 98 + j * 26, `400 18px ${f.sans}`, INK.ink));
    if (state) {
      c.font = `500 13px ${f.mono}`;
      const sw = c.measureText(state).width + 20;
      c.fillStyle = accent ?? INK.accent;
      chamferPath(c, x + cw - sw - 16, y + 50, sw, 26, 6);
      c.fill();
      text(c, state, x + cw - sw / 2 - 16, y + 63, `600 13px ${f.mono}`, '#06080b', 'center');
    }
    c.globalAlpha = 1;
  };

  const top = 166;
  const step = cardH + 14;
  const mine: Card = {
    id: ORDER.number,
    where: es ? `Mesa ${ORDER.table}` : `Table ${ORDER.table}`,
    lines: ORDER.lines.map((l) => `${l.qty}  ${l.name}`),
    time: move > 0.5 ? '00:41' : '00:03',
  };
  const a1042: Card = { id: 'A-1042', where: es ? 'Para llevar' : 'Takeaway', lines: ['1  Tlayuda', '1  Horchata'], time: '02:10' };
  const a1041: Card = { id: 'A-1041', where: es ? 'Mesa 2' : 'Table 2', lines: ['3  Tacos de suadero', '1  Guacamole'], time: '07:45' };
  const a1040: Card = { id: 'A-1040', where: es ? 'Mesa 7' : 'Table 7', lines: ['1  Arrachera', '2  Agua de jamaica'], time: '12:30' };

  // Received: the new order arrives on top and pushes A-1042 down, then leaves for Preparing.
  const inRecv = enter * (1 - move);
  drawCard(a1042, x0(0), top + step * inRecv, 1, null, null);
  drawCard(a1041, x0(1), top + step * move, 1, null, null);
  drawCard(a1040, x0(2), top, 1, null, null);
  if (enter > 0) {
    const x = mix(x0(0), x0(1), move);
    const y = top - (1 - enter) * 40;
    const preparing = move > 0.5;
    drawCard(
      mine,
      x,
      y,
      enter,
      preparing ? INK.warning : INK.accent,
      preparing ? (es ? 'EN PREPARACIÓN' : 'PREPARING') : es ? 'NUEVO' : 'NEW',
    );
  }
}

// ───────────────────────────── The kitchen ticket ─────────────────────────────

/** The printed ticket (black on thermal paper). The header leaves the printer first. */
export function drawTicket(c: CanvasRenderingContext2D, w: number, h: number, lang: Lang, f: Fonts) {
  const es = lang === 'es';
  const ink = '#15171b';
  c.fillStyle = '#f3f0e8';
  c.fillRect(0, 0, w, h);
  const mono = (size: number, weight = 500) => `${weight} ${size}px ${f.mono}`;
  const dash = (y: number) => {
    c.strokeStyle = ink;
    c.lineWidth = 2;
    c.setLineDash([8, 7]);
    c.beginPath();
    c.moveTo(24, y);
    c.lineTo(w - 24, y);
    c.stroke();
    c.setLineDash([]);
  };
  text(c, 'CASA COMAL', w / 2, 70, mono(36, 600), ink, 'center');
  text(c, es ? 'COMANDA' : 'KITCHEN TICKET', w / 2, 118, mono(22), ink, 'center');
  text(c, `Nº ${ORDER.number}`, w / 2, 162, mono(32, 600), ink, 'center');
  c.strokeStyle = ink;
  c.lineWidth = 2;
  chamferPath(c, 34, 196, w - 68, 40, 8);
  c.stroke();
  text(c, es ? 'DEMO · NO SE COCINA NADA' : 'DEMO · NOTHING IS COOKED', w / 2, 217, mono(17), ink, 'center');
  dash(270);
  text(c, es ? `MESA ${ORDER.table}` : `TABLE ${ORDER.table}`, 30, 314, mono(28, 600), ink);
  text(c, '21:14', w - 30, 314, mono(24), ink, 'right');
  dash(356);
  ORDER.lines.forEach((l, i) => {
    const y = 408 + i * 64;
    text(c, String(l.qty), 30, y, mono(26, 600), ink);
    text(c, l.name.toUpperCase(), 70, y, mono(l.name.length > 18 ? 19 : 22, 600), ink);
  });
  dash(600);
  text(c, 'TOTAL', 30, 648, mono(26, 600), ink);
  text(c, money(ORDER.total), w - 30, 648, mono(26, 600), ink, 'right');
  text(c, es ? 'PAGADO (SIMULACIÓN)' : 'PAID (SIMULATION)', 30, 694, mono(20), ink);
  dash(738);
  text(c, es ? 'Así la recibiría la cocina.' : 'How the kitchen would get it.', w / 2, 790, mono(18), ink, 'center');
  text(c, es ? 'IMPRESIÓN ILUSTRADA' : 'ILLUSTRATED PRINT', w / 2, 830, mono(18), ink, 'center');
  // The cut, a little ragged.
  c.fillStyle = 'rgba(0,0,0,0.08)';
  c.fillRect(0, h - 6, w, 6);
}

// ───────────────────────────── The dashboard ─────────────────────────────

/** Control's summary. `k`: 0 before the order, 1 once its sale is counted. */
export function drawDashboard(c: CanvasRenderingContext2D, w: number, h: number, lang: Lang, f: Fonts, k: number, blink: boolean) {
  const es = lang === 'es';
  c.globalAlpha = 1;
  c.fillStyle = INK.bg;
  c.fillRect(0, 0, w, h);
  const q = easeOut(k);

  c.fillStyle = '#0b0e13';
  c.fillRect(0, 0, 236, h);
  text(c, 'SHINOVARE', 30, 52, `600 26px ${f.sans}`, INK.ink);
  text(c, 'CONTROL', 30, 82, `500 15px ${f.mono}`, INK.muted);
  const nav = es ? ['Resumen', 'Pedidos', 'Productos', 'Inventario', 'Equipo', 'Editor'] : ['Overview', 'Orders', 'Products', 'Inventory', 'Team', 'Editor'];
  nav.forEach((n, i) => {
    const y = 150 + i * 54;
    if (i === 0) {
      c.fillStyle = INK.accentSoft;
      chamferPath(c, 14, y - 21, 208, 42, 8);
      c.fill();
    }
    text(c, n, 36, y, `500 21px ${f.sans}`, i === 0 ? INK.ink : INK.muted);
  });

  const x0 = 274;
  text(c, es ? 'Resumen de hoy' : 'Today', x0, 56, `600 36px ${f.sans}`, INK.ink);
  c.font = `600 36px ${f.sans}`;
  const tw = c.measureText(es ? 'Resumen de hoy' : 'Today').width;
  c.fillStyle = INK.success;
  c.globalAlpha = blink ? 1 : 0.35;
  c.beginPath();
  c.arc(x0 + tw + 22, 56, 7, 0, Math.PI * 2);
  c.fill();
  c.globalAlpha = 1;
  chip(c, es ? 'DEMO · DATOS FICTICIOS' : 'DEMO · FICTITIOUS DATA', w - 34, 56, 16, INK.warning, 'right', f.mono);

  const kpis: Array<[string, string, string | null]> = [
    [es ? 'VENTAS' : 'SALES', money(mix(1255.5, 1284.5, q)), k > 0.02 ? `+${money(ORDER.total)}` : null],
    [es ? 'PEDIDOS' : 'ORDERS', String(k > 0.5 ? 37 : 36), k > 0.5 ? '+1' : null],
    [es ? 'TICKET MEDIO' : 'AVG. TICKET', money(mix(1255.5 / 36, 1284.5 / 37, q)), null],
  ];
  const kw = (w - x0 - 34 - 2 * 22) / 3;
  kpis.forEach(([label, value, delta], i) => {
    const kx = x0 + i * (kw + 22);
    const ky = 104;
    c.fillStyle = INK.panel;
    chamferPath(c, kx, ky, kw, 128, 14);
    c.fill();
    c.strokeStyle = delta && i === 0 ? INK.accent : INK.line;
    c.lineWidth = delta && i === 0 ? 2.5 : 1;
    c.stroke();
    text(c, label, kx + 24, ky + 34, `500 16px ${f.mono}`, INK.muted);
    text(c, value, kx + 24, ky + 86, `600 46px ${f.sans}`, INK.ink);
    if (delta) text(c, delta, kx + kw - 22, ky + 34, `600 17px ${f.mono}`, INK.success, 'right');
  });

  // Sales by hour: the last bar grows with the new sale.
  const cx = x0;
  const cy = 256;
  const cwid = 560;
  const chh = h - cy - 34;
  c.fillStyle = INK.panel;
  chamferPath(c, cx, cy, cwid, chh, 14);
  c.fill();
  c.strokeStyle = INK.line;
  c.lineWidth = 1;
  c.stroke();
  text(c, es ? 'VENTAS POR HORA' : 'SALES BY HOUR', cx + 24, cy + 36, `500 16px ${f.mono}`, INK.muted);
  const vals = [0.34, 0.62, 0.81, 0.48, 0.3, 0.42, 0.7, 0.92, 0.66, mix(0.38, 0.5, q)];
  const hours = ['12', '13', '14', '15', '16', '17', '18', '19', '20', '21'];
  const base = cy + chh - 44;
  const bw = 34;
  const gapb = (cwid - 48 - bw * vals.length) / (vals.length - 1);
  vals.forEach((v, i) => {
    const bx = cx + 24 + i * (bw + gapb);
    const bh = v * (chh - 120);
    c.fillStyle = i === vals.length - 1 ? INK.accent : 'rgba(230,233,239,0.26)';
    c.fillRect(bx, base - bh, bw, bh);
    text(c, hours[i]!, bx + bw / 2, base + 22, `500 15px ${f.mono}`, INK.faint, 'center');
  });

  // The latest orders: the new one slides in on top.
  const ox = cx + cwid + 22;
  const ow = w - ox - 34;
  c.fillStyle = INK.panel;
  chamferPath(c, ox, cy, ow, chh, 14);
  c.fill();
  c.strokeStyle = INK.line;
  c.stroke();
  text(c, es ? 'ÚLTIMOS PEDIDOS' : 'LATEST ORDERS', ox + 24, cy + 36, `500 16px ${f.mono}`, INK.muted);
  const rows: Array<[string, string, number, string]> = [
    ['A-1042', es ? 'Para llevar' : 'Takeaway', 20, es ? 'Pagado' : 'Paid'],
    ['A-1041', es ? 'Mesa 2' : 'Table 2', 44, es ? 'Pagado' : 'Paid'],
    ['A-1040', es ? 'Mesa 7' : 'Table 7', 34, es ? 'Pagado' : 'Paid'],
    ['A-1039', es ? 'Para llevar' : 'Takeaway', 17, es ? 'Entregado' : 'Delivered'],
  ];
  const rowH = 70;
  const ry = cy + 86;
  const slide = easeOut(clamp01((k - 0.1) / 0.5));
  rows.forEach(([id, where, total, state], i) => {
    const y = ry + (i + slide) * rowH;
    if (y > cy + chh - 30) return;
    text(c, `#${id}`, ox + 24, y, `500 18px ${f.mono}`, INK.ink);
    text(c, where, ox + 140, y, `400 18px ${f.sans}`, INK.muted);
    text(c, money(total), ox + ow - 24, y - 12, `500 17px ${f.mono}`, INK.ink, 'right');
    text(c, state, ox + ow - 24, y + 14, `500 15px ${f.sans}`, INK.muted, 'right');
  });
  if (slide > 0) {
    c.globalAlpha = slide;
    const y = ry;
    c.fillStyle = INK.accentSoft;
    chamferPath(c, ox + 12, y - 30, ow - 24, 60, 8);
    c.fill();
    text(c, `#${ORDER.number}`, ox + 24, y, `600 18px ${f.mono}`, INK.ink);
    text(c, es ? `Mesa ${ORDER.table}` : `Table ${ORDER.table}`, ox + 140, y, `500 18px ${f.sans}`, INK.ink);
    text(c, money(ORDER.total), ox + ow - 24, y - 12, `600 17px ${f.mono}`, INK.ink, 'right');
    text(c, es ? 'Pagado (simulación)' : 'Paid (simulation)', ox + ow - 24, y + 14, `500 15px ${f.sans}`, INK.warning, 'right');
    c.globalAlpha = 1;
  }
}

// ───────────────────────────── The table's tag ─────────────────────────────

/**
 * The card on table 4, printed on ceramic: the contactless sign near the top, where the tag is and
 * where a phone can reach it, then the table's number.
 */
export function drawTent(c: CanvasRenderingContext2D, w: number, h: number, lang: Lang, f: Fonts) {
  const es = lang === 'es';
  const ink = '#1a1c20';
  c.fillStyle = '#f2efe9';
  c.fillRect(0, 0, w, h);
  text(c, 'CASA COMAL', w / 2, h * 0.09, `600 ${Math.round(w * 0.075)}px ${f.mono}`, ink, 'center');
  const cx = w / 2;
  const cy = h * 0.3;
  const r = w * 0.16;
  c.fillStyle = '#3b6cff';
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#fff';
  c.lineWidth = w * 0.024;
  c.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.arc(cx - r * 0.36, cy, r * (0.22 + i * 0.22), -0.75, 0.75);
    c.stroke();
  }
  text(c, es ? 'Mesa' : 'Table', w / 2, h * 0.53, `400 ${Math.round(w * 0.1)}px ${f.serif}`, ink, 'center');
  text(c, '4', w / 2, h * 0.67, `400 ${Math.round(w * 0.24)}px ${f.serif}`, ink, 'center');
  text(c, es ? 'Acerca tu teléfono' : 'Tap your phone', w / 2, h * 0.84, `600 ${Math.round(w * 0.062)}px ${f.sans}`, ink, 'center');
  text(c, es ? 'para ver la carta' : 'to see the menu', w / 2, h * 0.91, `400 ${Math.round(w * 0.055)}px ${f.sans}`, ink, 'center');
}
