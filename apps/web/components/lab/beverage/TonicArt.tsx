import type { CSSProperties, Ref } from 'react';
import { BOTANICALS, type BotanicalId, type TonicColour } from '@/lib/lab/beverage';
import { BOTTLE, FRAME, GLASS, ellipseRy, glassOuterHalfWidth, liquidPaths } from './geometry';

/**
 * The drawing of the drink: a highball glass with the tonic, ice and botanicals, and the bottle
 * with its label. Two layers, behind and in front of the bubbles canvas. Colours come from props
 * (CSS transitions blend them); the liquid's shape and the botanicals' positions are moved by the
 * experience through the refs while the drink sloshes.
 */

export interface ArtRefs {
  /** The front of the drink, over what is in it. */
  veil: Ref<SVGPathElement>;
  surface: Ref<SVGPathElement>;
  meniscus: Ref<SVGPathElement>;
  ice: Ref<SVGGElement>;
  botanical: (id: BotanicalId) => Ref<SVGGElement>;
}

const VIEW = `${FRAME.x} ${FRAME.y} ${FRAME.w} ${FRAME.h}`;
/** Far enough past the frame to fill the widest or tallest stage. */
const BLEED = 2400;
const SUBMERGED: BotanicalId[] = BOTANICALS.filter((b) => b === 'ginger' || b === 'rosemary' || b === 'lavender');
const AGAINST_GLASS: BotanicalId[] = BOTANICALS.filter((b) => !SUBMERGED.includes(b));
const cx = GLASS.cx;
const rimHalf = GLASS.rimHalf;
const baseHalf = GLASS.baseHalf;
const fill = (c: string, opacity?: number): CSSProperties => ({ fill: c, fillOpacity: opacity });

/** Outline of the bottle: lip, neck, shoulders, body, base. */
function bottlePath(): string {
  const { cx: x, baseY, half, shoulderY, neckY, neckHalf, lipY } = BOTTLE;
  const r = 14;
  return [
    `M${x - neckHalf - 3} ${lipY}`,
    `L${x + neckHalf + 3} ${lipY}`,
    `L${x + neckHalf + 3} ${lipY + 12}`,
    `L${x + neckHalf} ${lipY + 16}`,
    `L${x + neckHalf} ${neckY}`,
    `C${x + neckHalf} ${neckY + 46} ${x + half} ${shoulderY - 44} ${x + half} ${shoulderY}`,
    `L${x + half} ${baseY - r}`,
    `Q${x + half} ${baseY} ${x + half - r} ${baseY}`,
    `L${x - half + r} ${baseY}`,
    `Q${x - half} ${baseY} ${x - half} ${baseY - r}`,
    `L${x - half} ${shoulderY}`,
    `C${x - half} ${shoulderY - 44} ${x - neckHalf} ${neckY + 46} ${x - neckHalf} ${neckY}`,
    `L${x - neckHalf} ${lipY + 16}`,
    `L${x - neckHalf - 3} ${lipY + 12}`,
    'Z',
  ].join(' ');
}

/** The label band, curved top and bottom as it wraps the round body. */
function labelBand(top: number, bottom: number): string {
  const { cx: x, half } = BOTTLE;
  const h = half - 1;
  return `M${x - h} ${top} A${h} 7 0 0 0 ${x + h} ${top} L${x + h} ${bottom} A${h} 7 0 0 1 ${x - h} ${bottom} Z`;
}

/** Font size that keeps a line inside the label, and a squeeze when even the smallest is too wide. */
const fit = (text: string, max: number, perChar: number, width: number) => Math.max(5.5, Math.min(max, width / Math.max(1, text.length * perChar)));
const squeeze = (text: string, size: number, perChar: number, width: number) =>
  text.length * perChar * size > width ? { textLength: width, lengthAdjust: 'spacingAndGlyphs' as const } : {};

export function TonicBack({ colour, label, bottleLine, baseName, botanicalLine, code, bodyRef, level }: { colour: TonicColour; label: string; bottleLine: string; baseName: string; botanicalLine: string; code: string; bodyRef: Ref<SVGPathElement>; level: number }) {
  const rimRy = GLASS.rimRy;
  const nameSize = fit(label, 25, 0.5, 112);
  const baseSize = fit(baseName, 9, 0.7, 112);
  const botSize = fit(botanicalLine, 8, 0.7, 112);
  return (
    <svg className="bev__art" viewBox={VIEW} preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="bev-room">
          <stop offset="0" stopColor="#f2e8c8" stopOpacity="0.12" />
          <stop offset="1" stopColor="#f2e8c8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="bev-counter" x1="0" y1={GLASS.baseY} x2="0" y2={GLASS.baseY + 120} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#16261a" />
          <stop offset="1" stopColor="#0f1a12" />
        </linearGradient>
        <radialGradient id="bev-shadow">
          <stop offset="0" stopColor="#000" stopOpacity="0.55" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="bev-caustic">
          <stop offset="0" className="bev__tint" style={{ stopColor: colour.light, stopOpacity: 0.55 * colour.opacity + 0.12 }} />
          <stop offset="1" className="bev__tint" style={{ stopColor: colour.hex, stopOpacity: 0 }} />
        </radialGradient>
        <linearGradient id="bev-liquid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="bev__tint" style={{ stopColor: colour.hex }} />
          <stop offset="1" className="bev__tint" style={{ stopColor: colour.deep }} />
        </linearGradient>
        <linearGradient id="bev-bottle-glass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#cfe8d2" stopOpacity="0.16" />
          <stop offset="0.5" stopColor="#cfe8d2" stopOpacity="0.05" />
          <stop offset="1" stopColor="#cfe8d2" stopOpacity="0.14" />
        </linearGradient>
        <radialGradient id="bev-glow" cx="0.42" cy="0.32" r="0.62">
          <stop offset="0" stopColor="#fff" stopOpacity="0.26" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0.06" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <clipPath id="bev-bottle-fill">
          <rect x={BOTTLE.cx - BOTTLE.half - 2} y={BOTTLE.fill} width={BOTTLE.half * 2 + 4} height={BOTTLE.baseY - BOTTLE.fill + 2} />
        </clipPath>
      </defs>

      {/* The room: one warm light behind the glass, and the counter. */}
      <ellipse cx={cx + 40} cy={330} rx={330} ry={300} fill="url(#bev-room)" />
      <rect x={-BLEED} y={GLASS.baseY} width={BLEED * 2 + GLASS.viewW} height={BLEED} fill="url(#bev-counter)" />
      <rect x={-BLEED} y={GLASS.baseY} width={BLEED * 2 + GLASS.viewW} height={1.2} fill="rgba(242, 245, 234, 0.1)" />

      {/* On the counter: shadows, and the coloured light the drink throws. */}
      <ellipse cx={cx + 4} cy={GLASS.baseY + 4} rx={baseHalf + 26} ry={13} fill="url(#bev-shadow)" />
      <ellipse cx={cx + 92} cy={GLASS.baseY + 10} rx={120} ry={16} fill="url(#bev-caustic)" />
      <ellipse cx={BOTTLE.cx + 3} cy={BOTTLE.baseY + 4} rx={BOTTLE.half + 22} ry={10} fill="url(#bev-shadow)" />

      {/* The bottle */}
      <g className="bev__bottle">
        <path d={bottlePath()} clipPath="url(#bev-bottle-fill)" className="bev__tint" style={fill(colour.opacity > 0.6 ? colour.deep : colour.hex, Math.min(0.96, colour.opacity * 1.08))} />
        <path d={bottlePath()} fill="url(#bev-bottle-glass)" stroke="rgba(242, 245, 234, 0.28)" strokeWidth="1.5" />
        <path d={labelBand(392, 540)} fill="#eef1e4" />
        <path d={labelBand(392, 540)} fill="url(#bev-bottle-glass)" opacity="0.6" />
        <text x={BOTTLE.cx} y={432} textAnchor="middle" className="bev__label-brand">
          BROTE
        </text>
        <line x1={BOTTLE.cx - 34} x2={BOTTLE.cx + 34} y1={444} y2={444} stroke="#0f1a12" strokeOpacity="0.35" strokeWidth="1" />
        <text x={BOTTLE.cx} y={462} textAnchor="middle" className="bev__label-mono" style={{ fontSize: baseSize }} {...squeeze(baseName, baseSize, 0.7, 112)}>
          {baseName.toUpperCase()}
        </text>
        <text x={BOTTLE.cx} y={476} textAnchor="middle" className="bev__label-mono" style={{ fontSize: botSize }} {...squeeze(botanicalLine, botSize, 0.7, 112)}>
          {botanicalLine.toUpperCase()}
        </text>
        <text x={BOTTLE.cx} y={508} textAnchor="middle" className="bev__label-name" style={{ fontSize: nameSize }} {...squeeze(label, nameSize, 0.5, 112)}>
          {label}
        </text>
        <text x={BOTTLE.cx} y={524} textAnchor="middle" className="bev__label-mono" style={{ fontSize: 6 }} {...squeeze(bottleLine, 6, 0.7, 104)}>
          {bottleLine.toUpperCase()}
        </text>
        <text x={BOTTLE.cx} y={534} textAnchor="middle" className="bev__label-mono" style={{ fontSize: 6 }}>
          {code}
        </text>
        {/* Crown cap */}
        <path
          d={`M${BOTTLE.cx - BOTTLE.neckHalf - 6} ${BOTTLE.lipY + 4} L${BOTTLE.cx - BOTTLE.neckHalf - 5} ${BOTTLE.lipY - 14} L${BOTTLE.cx + BOTTLE.neckHalf + 5} ${BOTTLE.lipY - 14} L${BOTTLE.cx + BOTTLE.neckHalf + 6} ${BOTTLE.lipY + 4} ${Array.from({ length: 9 }, (_, i) => {
            const x = BOTTLE.cx + BOTTLE.neckHalf + 6 - ((i + 0.5) * (BOTTLE.neckHalf * 2 + 12)) / 9;
            return `L${x.toFixed(1)} ${BOTTLE.lipY + (i % 2 ? 4 : 8)}`;
          }).join(' ')} Z`}
          fill="#9bd16b"
          stroke="#0f1a12"
          strokeOpacity="0.4"
        />
        <rect x={BOTTLE.cx - BOTTLE.half + 12} y={BOTTLE.shoulderY + 12} width={7} height={BOTTLE.baseY - BOTTLE.shoulderY - 40} fill="#fff" opacity="0.13" />
      </g>

      {/* The glass, back half: the inside of the far wall and the far edge of the rim. */}
      <path
        d={`M${cx - rimHalf} ${GLASS.rimY} L${cx - baseHalf} ${GLASS.baseY} L${cx + baseHalf} ${GLASS.baseY} L${cx + rimHalf} ${GLASS.rimY} A${rimHalf} ${rimRy} 0 0 0 ${cx - rimHalf} ${GLASS.rimY} Z`}
        fill="rgba(242, 245, 234, 0.035)"
      />
      <path d={`M${cx - rimHalf} ${GLASS.rimY} A${rimHalf} ${rimRy} 0 0 1 ${cx + rimHalf} ${GLASS.rimY}`} fill="none" stroke="rgba(242, 245, 234, 0.22)" strokeWidth="1.4" />

      {/* The drink */}
      <LiquidBody colour={colour} bodyRef={bodyRef} level={level} />
    </svg>
  );
}

/** Filled with the initial shape; the experience reshapes it while it sloshes. */
function LiquidBody({ colour, bodyRef, level }: { colour: TonicColour; bodyRef: Ref<SVGPathElement>; level: number }) {
  const { body } = liquidPaths(level, 0);
  return (
    <>
      <path ref={bodyRef} id="bev-body" d={body} fill="url(#bev-liquid)" className="bev__tint" style={{ fillOpacity: colour.opacity }} />
      {/* Light from the room passing through the drink. */}
      <use href="#bev-body" fill="url(#bev-glow)" className="bev__tint" style={{ opacity: 0.1 + 0.9 * colour.opacity }} />
    </>
  );
}

export function TonicFront({ colour, selected, refs, level }: { colour: TonicColour; selected: BotanicalId[]; refs: ArtRefs; level: number }) {
  const initial = liquidPaths(level, 0);
  const on = (b: BotanicalId) => selected.includes(b);
  const baseTop = GLASS.innerBottom;
  return (
    <svg className="bev__art" viewBox={VIEW} preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="bev-shine" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.2" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="bev-base" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.16" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.04" />
        </linearGradient>
      </defs>

      {/* Botanicals in the drink, then the near side of the drink over them, so they read as under
          the surface. Each falls in when chosen. */}
      {SUBMERGED.map((b) => (
        <g key={b} ref={refs.botanical(b)} className="bev__botanical" data-on={on(b) ? '' : undefined}>
          <Botanical id={b} />
        </g>
      ))}
      <path ref={refs.veil} d={initial.body} className="bev__tint" style={fill(colour.hex, 0.08 + 0.18 * colour.opacity)} />
      {/* Pressed against the glass, or on the rim: seen clearly. */}
      {AGAINST_GLASS.map((b) => (
        <g key={b} ref={refs.botanical(b)} className="bev__botanical" data-on={on(b) ? '' : undefined}>
          <Botanical id={b} />
        </g>
      ))}

      {/* The surface, seen from a little above, and its bright front edge. */}
      <path ref={refs.surface} d={initial.surface} className="bev__tint" style={fill(colour.light, 0.5 + 0.4 * colour.opacity)} />
      <path ref={refs.meniscus} d={initial.meniscus} fill="none" stroke="rgba(255, 255, 255, 0.55)" strokeWidth="1.6" />

      <g ref={refs.ice} transform={`translate(0 ${level - GLASS.surface})`}>
        <Ice x={262} y={236} size={56} angle={-14} />
        <Ice x={328} y={226} size={60} angle={9} />
        <Ice x={364} y={252} size={50} angle={24} />
      </g>

      {/* The glass, front half */}
      <path
        d={`M${cx - glassOuterHalfWidth(baseTop)} ${baseTop} L${cx - baseHalf} ${GLASS.baseY} A${baseHalf} ${GLASS.baseRy} 0 0 0 ${cx + baseHalf} ${GLASS.baseY} L${cx + glassOuterHalfWidth(baseTop)} ${baseTop} A${glassOuterHalfWidth(baseTop)} ${ellipseRy(baseTop)} 0 0 1 ${cx - glassOuterHalfWidth(baseTop)} ${baseTop} Z`}
        fill="url(#bev-base)"
      />
      <path d={`M${cx - rimHalf} ${GLASS.rimY} L${cx - baseHalf} ${GLASS.baseY}`} stroke="rgba(242, 245, 234, 0.4)" strokeWidth="2" />
      <path d={`M${cx + rimHalf} ${GLASS.rimY} L${cx + baseHalf} ${GLASS.baseY}`} stroke="rgba(242, 245, 234, 0.32)" strokeWidth="2" />
      <path d={`M${cx - baseHalf} ${GLASS.baseY} A${baseHalf} ${GLASS.baseRy} 0 0 0 ${cx + baseHalf} ${GLASS.baseY}`} fill="none" stroke="rgba(242, 245, 234, 0.4)" strokeWidth="1.6" />
      <path d={`M${cx - rimHalf} ${GLASS.rimY} A${rimHalf} ${GLASS.rimRy} 0 0 0 ${cx + rimHalf} ${GLASS.rimY}`} fill="none" stroke="rgba(242, 245, 234, 0.62)" strokeWidth="2.2" />
      <path d={`M${cx - rimHalf + 18} ${GLASS.rimY + 22} L${cx - baseHalf + 16} ${GLASS.baseY - 46}`} stroke="url(#bev-shine)" strokeWidth="13" />
      <path d={`M${cx + rimHalf - 22} ${GLASS.rimY + 30} L${cx + baseHalf - 18} ${GLASS.baseY - 70}`} stroke="url(#bev-shine)" strokeWidth="5" opacity="0.7" />
    </svg>
  );
}

function Ice({ x, y, size, angle }: { x: number; y: number; size: number; angle: number }) {
  const s = size / 2;
  const c = 9;
  const d = `M${-s + c} ${-s} L${s - c} ${-s} L${s} ${-s + c} L${s} ${s - c} L${s - c} ${s} L${-s + c} ${s} L${-s} ${s - c} L${-s} ${-s + c} Z`;
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <path d={d} fill="rgba(255, 255, 255, 0.15)" stroke="rgba(255, 255, 255, 0.5)" strokeWidth="1.4" />
      <path d={`M${-s + c + 5} ${-s + 6} L${s - c - 4} ${-s + 6}`} stroke="rgba(255, 255, 255, 0.75)" strokeWidth="2" strokeLinecap="round" />
      <path d={`M${-s + 6} ${-s + c + 6} L${-s + 6} ${s - c - 8}`} stroke="rgba(255, 255, 255, 0.35)" strokeWidth="1.5" strokeLinecap="round" />
    </g>
  );
}

/** The six botanicals, drawn where they sit in the glass. */
export function Botanical({ id }: { id: BotanicalId }) {
  switch (id) {
    case 'lime':
      return (
        <g transform="translate(340 404) rotate(-12)">
          <circle r="41" fill="#5f8f24" />
          <circle r="38" fill="#eaf3c6" />
          <circle r="35" fill="#c3dc63" />
          {Array.from({ length: 9 }, (_, i) => {
            const a = (i / 9) * Math.PI * 2;
            return <line key={i} x1="0" y1="0" x2={(Math.cos(a) * 34).toFixed(1)} y2={(Math.sin(a) * 34).toFixed(1)} stroke="#eef6d2" strokeWidth="2.2" />;
          })}
          <circle r="4" fill="#eef6d2" />
          <circle r="35" fill="#fff" opacity="0.08" />
        </g>
      );
    case 'cucumber':
      return (
        <g transform="translate(222 400) rotate(-4)">
          <rect x="-17" y="-140" width="34" height="280" rx="16" fill="#3f6e2a" />
          <rect x="-14" y="-137" width="28" height="274" rx="13" fill="#d7edb3" />
          <rect x="-6" y="-120" width="12" height="240" rx="6" fill="#c2e09a" />
          {Array.from({ length: 14 }, (_, i) => (
            <ellipse key={i} cx={i % 2 ? 3.5 : -3.5} cy={-110 + i * 17} rx="2.2" ry="3.4" fill="#f4fbe6" />
          ))}
        </g>
      );
    case 'ginger':
      return (
        <g>
          {[
            [262, 546, 17, 10],
            [304, 552, 15, -20],
            [346, 545, 16, 30],
          ].map(([x, y, r, a], i) => (
            <g key={i} transform={`translate(${x} ${y}) rotate(${a}) scale(1 0.42)`}>
              <circle r={r} fill="#d9b15a" />
              <circle r={r! - 3} fill="#f0d892" />
              <circle r={r! * 0.55} fill="none" stroke="#d9b15a" strokeWidth="1.6" opacity="0.7" />
              <circle r={r! * 0.25} fill="#e3c272" />
            </g>
          ))}
        </g>
      );
    case 'rosemary':
      return (
        <g>
          <path d="M372 556 C384 420 392 260 414 70" fill="none" stroke="#5b6b3c" strokeWidth="3" strokeLinecap="round" />
          {Array.from({ length: 28 }, (_, i) => {
            const t = i / 27;
            const y = 540 - t * 460;
            const x = 372 + 42 * Math.pow(t, 1.4);
            const side = i % 2 ? 1 : -1;
            return <ellipse key={i} cx={x + side * 8} cy={y - 4} rx="10" ry="2.6" transform={`rotate(${side * -32} ${x + side * 8} ${y - 4})`} fill={i % 3 ? '#4d7140' : '#6f9160'} />;
          })}
        </g>
      );
    case 'grapefruit':
      return (
        <g transform="translate(414 146) rotate(14)">
          <path d="M-50 0 A50 50 0 0 0 50 0 Z" fill="#e58a6c" />
          <path d="M-46 0 A46 46 0 0 0 46 0 Z" fill="#fde5d4" />
          <path d="M-42 0 A42 42 0 0 0 42 0 Z" fill="#ef6b5b" />
          {Array.from({ length: 5 }, (_, i) => {
            const a = ((i + 1) / 6) * Math.PI;
            return <line key={i} x1="0" y1="0" x2={(Math.cos(a) * 41).toFixed(1)} y2={(Math.sin(a) * 41).toFixed(1)} stroke="#fde5d4" strokeWidth="2" />;
          })}
          <rect x="-50" y="-3" width="100" height="4" fill="#f3b49b" />
        </g>
      );
    case 'lavender':
      return (
        <g>
          <path d="M232 556 C226 400 214 230 186 66" fill="none" stroke="#6f7b50" strokeWidth="2.4" strokeLinecap="round" />
          {Array.from({ length: 16 }, (_, i) => {
            const t = i / 15;
            const y = 70 + t * 92;
            const x = 186 + 10 * t;
            return (
              <g key={i}>
                <ellipse cx={x - 5} cy={y} rx="4.2" ry="6" fill={i % 2 ? '#8b70c4' : '#a48fdc'} transform={`rotate(-24 ${x - 5} ${y})`} />
                <ellipse cx={x + 5} cy={y + 4} rx="4.2" ry="6" fill={i % 2 ? '#a48fdc' : '#7a62b5'} transform={`rotate(24 ${x + 5} ${y + 4})`} />
              </g>
            );
          })}
        </g>
      );
  }
}

/** Small marks for the option buttons. */
export function BotanicalIcon({ id }: { id: BotanicalId }) {
  const common = { width: 28, height: 28, viewBox: '0 0 28 28', 'aria-hidden': true, focusable: false } as const;
  switch (id) {
    case 'lime':
      return (
        <svg {...common}>
          <circle cx="14" cy="14" r="11" fill="#5f8f24" />
          <circle cx="14" cy="14" r="9" fill="#c3dc63" />
          <path d="M14 5v18M5 14h18M7.6 7.6l12.8 12.8M20.4 7.6L7.6 20.4" stroke="#eef6d2" strokeWidth="1.3" />
        </svg>
      );
    case 'cucumber':
      return (
        <svg {...common}>
          <rect x="9" y="3" width="10" height="22" rx="5" fill="#3f6e2a" />
          <rect x="10.5" y="4.5" width="7" height="19" rx="3.5" fill="#d7edb3" />
        </svg>
      );
    case 'ginger':
      return (
        <svg {...common}>
          <ellipse cx="14" cy="15" rx="10" ry="6" fill="#d9b15a" />
          <ellipse cx="14" cy="15" rx="8" ry="4.6" fill="#f0d892" />
          <ellipse cx="14" cy="15" rx="3.5" ry="2" fill="#e3c272" />
        </svg>
      );
    case 'rosemary':
      return (
        <svg {...common}>
          <path d="M9 25C12 17 15 10 20 3" stroke="#5b6b3c" strokeWidth="1.6" fill="none" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <ellipse key={i} cx={10 + i * 1.8 + (i % 2 ? 3 : -3)} cy={22 - i * 3.4} rx="3.6" ry="1.2" fill="#4d7140" transform={`rotate(${i % 2 ? -35 : 35} ${10 + i * 1.8 + (i % 2 ? 3 : -3)} ${22 - i * 3.4})`} />
          ))}
        </svg>
      );
    case 'grapefruit':
      return (
        <svg {...common}>
          <path d="M3 10A11 11 0 0 0 25 10Z" fill="#e58a6c" />
          <path d="M5.5 10A8.5 8.5 0 0 0 22.5 10Z" fill="#ef6b5b" />
          <path d="M14 10v8M14 10l-6 5M14 10l6 5" stroke="#fde5d4" strokeWidth="1.2" />
        </svg>
      );
    case 'lavender':
      return (
        <svg {...common}>
          <path d="M14 26V12" stroke="#6f7b50" strokeWidth="1.5" />
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i}>
              <ellipse cx="11.5" cy={4 + i * 3} rx="2" ry="2.8" fill="#8b70c4" />
              <ellipse cx="16.5" cy={5.5 + i * 3} rx="2" ry="2.8" fill="#a48fdc" />
            </g>
          ))}
        </svg>
      );
  }
}
