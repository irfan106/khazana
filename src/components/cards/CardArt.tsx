import { memo, type ReactNode, useId } from 'react';
import { StyleSheet } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

import type { CardArtSpec } from '@/design-system';

// Drawn in card units (ISO ID-1 at 340 wide) and stretched to the real size.
const W = 340;
const H = 214;

type Draw = (art: CardArtSpec, id: string) => ReactNode;

const c = (art: CardArtSpec, index: number, fallback = '#FFFFFF') =>
  art.colors[index] ?? art.colors[0] ?? fallback;

/** Mirrors x for art placed on the left instead of the right. */
const sideX = (art: CardArtSpec, x: number) => (art.side === 'left' ? W - x : x);

const range = (count: number) => Array.from({ length: count }, (_, i) => i);

const DRAW: Record<CardArtSpec['kind'], Draw> = {
  diagonal: (art) =>
    range(14).map((i) => {
      const x = 170 + i * 18;
      return <Path key={i} d={`M${x},0 L${x - 130},${H}`} stroke={c(art, 0)} strokeWidth={1} />;
    }),

  waves: (art) =>
    range(4).map((i) => {
      const y = 120 + i * 22;
      return (
        <Path
          key={i}
          d={`M0,${y} C90,${y - 40} 170,${y + 40} ${W},${y - 20}`}
          stroke={c(art, 0)}
          strokeWidth={1.2}
          fill="none"
        />
      );
    }),

  rings: (art) =>
    [60, 92, 124, 156].map((r) => (
      <Circle
        key={r}
        cx={sideX(art, W - 30)}
        cy={H - 20}
        r={r}
        stroke={c(art, 0)}
        strokeWidth={1}
        fill="none"
      />
    )),

  arc: (art) => [
    <Circle key="a" cx={sideX(art, W - 10)} cy={-30} r={160} fill={c(art, 0)} opacity={0.5} />,
    <Circle key="b" cx={sideX(art, W - 10)} cy={-30} r={110} fill={c(art, 0)} opacity={0.5} />,
  ],

  grid: (art) => [
    ...range(14).map((i) => (
      <Path key={`v${i}`} d={`M${i * 26},0 L${i * 26},${H}`} stroke={c(art, 0)} strokeWidth={0.8} />
    )),
    ...range(9).map((i) => (
      <Path key={`h${i}`} d={`M0,${i * 26} L${W},${i * 26}`} stroke={c(art, 0)} strokeWidth={0.8} />
    )),
  ],

  dots: (art) =>
    range(12 * 15).map((i) => (
      <Circle
        key={i}
        cx={200 + (i % 12) * 12}
        cy={18 + Math.floor(i / 12) * 13}
        r={1.4 - (i % 12) * 0.07}
        fill={c(art, 0)}
      />
    )),

  // A thick flowing band, e.g. Flipkart Axis.
  ribbon: (art, id) => [
    <Defs key="d">
      <LinearGradient id={`${id}r`} x1="0" y1="0" x2="1" y2="0">
        <Stop offset="0" stopColor={c(art, 0)} />
        <Stop offset="0.55" stopColor={c(art, 1)} />
        <Stop offset="1" stopColor={c(art, 2)} />
      </LinearGradient>
    </Defs>,
    <Path
      key="p"
      d={`M-20,180 C60,${H + 30} 90,40 170,90 S270,190 ${W + 20},40`}
      stroke={`url(#${id}r)`}
      strokeWidth={42}
      strokeLinecap="round"
      fill="none"
    />,
  ],

  // Soft translucent folds, e.g. Axis ACE, YES ACE.
  silk: (art) =>
    range(3).map((i) => (
      <Path
        key={i}
        d={`M0,${150 - i * 18} C80,${90 - i * 20} 160,${200 - i * 10} ${W},${70 + i * 25} L${W},${H} L0,${H} Z`}
        fill={c(art, i)}
        opacity={0.28 + i * 0.12}
      />
    )),

  // Two crossing chevrons, e.g. HDFC MoneyBack+.
  chevrons: (art) => [
    <Polygon key="a" points="150,0 200,0 290,107 200,214 150,214 240,107" fill={c(art, 1)} />,
    <Polygon
      key="b"
      points="300,0 250,0 160,107 250,214 300,214 210,107"
      fill={c(art, 0)}
      opacity={0.92}
    />,
  ],

  // One big "<", e.g. SBI Cashback.
  chevron: (art) => (
    <Path
      d={`M${W + 10},10 L230,107 L${W + 10},204`}
      stroke={c(art, 0)}
      strokeWidth={30}
      strokeLinejoin="miter"
      fill="none"
    />
  ),

  // Slanted metal panel down one side, e.g. HDFC Regalia Gold.
  panel: (art, id) => [
    <Defs key="d">
      <LinearGradient id={`${id}p`} x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor={c(art, 0)} />
        <Stop offset="0.6" stopColor={c(art, 1)} />
        <Stop offset="1" stopColor={c(art, 2)} />
      </LinearGradient>
    </Defs>,
    <Polygon
      key="p"
      points={`${sideX(art, 250)},0 ${sideX(art, W)},0 ${sideX(art, W)},${H} ${sideX(art, 285)},${H}`}
      fill={`url(#${id}p)`}
    />,
  ],

  // Angular shards, e.g. HDFC Infinia.
  facets: (art) => [
    <Polygon key="a" points="0,0 140,0 0,150" fill={c(art, 0)} opacity={0.35} />,
    <Polygon key="b" points="120,0 340,0 340,90 210,140" fill={c(art, 1)} opacity={0.45} />,
    <Polygon key="c" points="0,214 160,120 300,214" fill={c(art, 0)} opacity={0.3} />,
    <Polygon key="d" points="210,140 340,90 340,214 300,214" fill={c(art, 1)} opacity={0.25} />,
  ],

  // Wireframe globe, e.g. Diners Black, Axis Atlas.
  globe: (art) => {
    const cx = sideX(art, 250);
    const cy = 170;
    return (
      <G stroke={c(art, 0)} strokeWidth={0.9} fill="none">
        <Circle cx={cx} cy={cy} r={120} />
        {[30, 60, 90].map((rx) => (
          <Ellipse key={`m${rx}`} cx={cx} cy={cy} rx={rx} ry={120} />
        ))}
        {[-80, -40, 0, 40, 80].map((dy) => (
          <Ellipse
            key={`p${dy}`}
            cx={cx}
            cy={cy + dy}
            rx={Math.sqrt(120 * 120 - dy * dy)}
            ry={10}
          />
        ))}
        {art.colors[1] && (
          <G fill={art.colors[1]} stroke="none" opacity={0.85}>
            <Path d={`M${cx - 60},${cy - 90} q30,-20 60,0 q10,30 -20,45 q-30,5 -40,-45 Z`} />
            <Path d={`M${cx + 10},${cy - 30} q40,0 50,40 q-20,40 -45,20 q-15,-25 -5,-60 Z`} />
          </G>
        )}
      </G>
    );
  },

  // Many fine parallel curves, e.g. Swiggy HDFC, IndusInd.
  flowlines: (art) =>
    range(18).map((i) => (
      <Path
        key={i}
        d={`M-10,${40 + i * 10} C90,${-10 + i * 12} 200,${120 + i * 6} ${W + 10},${20 + i * 11}`}
        stroke={c(art, i % art.colors.length)}
        strokeWidth={0.8}
        fill="none"
      />
    )),

  // One giant brand letter, e.g. Tata Neu "N", Pixel "P", Myntra "M".
  letter: (art) => (
    <SvgText
      x={sideX(art, 250)}
      y={H - 22}
      fontSize={190}
      fontWeight="900"
      textAnchor="middle"
      fill={art.colors[1] ? 'none' : c(art, 0)}
      stroke={art.colors[1] ? c(art, 0) : 'none'}
      strokeWidth={art.colors[1] ? 8 : 0}
    >
      {art.letter ?? '•'}
    </SvgText>
  ),

  // Radial petals, e.g. SBI SimplyCLICK, SBI ELITE.
  mandala: (art) => {
    const cx = sideX(art, 250);
    return (
      <G stroke={c(art, 0)} strokeWidth={0.9} fill="none">
        {range(24).map((i) => (
          <Ellipse
            key={`o${i}`}
            cx={cx}
            cy={107}
            rx={18}
            ry={92}
            rotation={i * 7.5}
            origin={`${cx},107`}
          />
        ))}
        {range(12).map((i) => (
          <Ellipse
            key={`i${i}`}
            cx={cx}
            cy={107}
            rx={10}
            ry={46}
            rotation={i * 15}
            origin={`${cx},107`}
          />
        ))}
        <Circle cx={cx} cy={107} r={12} />
      </G>
    );
  },

  // Fingerprint-like loops, e.g. SBI SimplySAVE.
  swirl: (art) => (
    <G stroke={c(art, 0)} strokeWidth={1} fill="none">
      {range(10).map((i) => (
        <Ellipse key={i} cx={sideX(art, 230)} cy={110} rx={14 + i * 11} ry={20 + i * 13} />
      ))}
    </G>
  ),

  // Glowing sphere, e.g. BPCL Octane, Axis MY ZONE, ICICI debit.
  orb: (art, id) => {
    const cx = sideX(art, 235);
    return [
      <Defs key="d">
        <RadialGradient id={`${id}o`} cx="0.4" cy="0.35" r="0.65">
          <Stop offset="0" stopColor={c(art, 1)} />
          <Stop offset="0.7" stopColor={c(art, 0)} />
          <Stop offset="1" stopColor={c(art, 0)} stopOpacity={0} />
        </RadialGradient>
      </Defs>,
      <Circle key="o" cx={cx} cy={107} r={95} fill={`url(#${id}o)`} />,
    ];
  },

  // Rainbow spirograph, e.g. SBI PRIME.
  spiro: (art) => (
    <G fill="none" strokeWidth={0.9}>
      {range(36).map((i) => (
        <Ellipse
          key={i}
          cx={170}
          cy={107}
          rx={150}
          ry={34}
          rotation={i * 5}
          origin="170,107"
          stroke={c(art, i % art.colors.length)}
          opacity={0.75}
        />
      ))}
    </G>
  ),

  // A planet rising from the bottom edge, e.g. ICICI Coral.
  planet: (art, id) => [
    <Defs key="d">
      <RadialGradient id={`${id}pl`} cx="0.5" cy="0.2" r="0.7">
        <Stop offset="0" stopColor={c(art, 1)} />
        <Stop offset="1" stopColor={c(art, 0)} />
      </RadialGradient>
    </Defs>,
    <Circle key="p" cx={170} cy={H + 150} r={210} fill={`url(#${id}pl)`} />,
  ],

  // Turbine / sun rays from one point, e.g. ICICI Rubyx.
  sunburst: (art) => (
    <G fill={c(art, 0)}>
      {range(18).map((i) => {
        const a1 = (i * 20 * Math.PI) / 180;
        const a2 = ((i * 20 + 9) * Math.PI) / 180;
        const cx = sideX(art, 200);
        const cy = 120;
        const r = 260;
        return (
          <Polygon
            key={i}
            points={`${cx},${cy} ${cx + r * Math.cos(a1)},${cy + r * Math.sin(a1)} ${cx + r * Math.cos(a2)},${cy + r * Math.sin(a2)}`}
            opacity={0.18}
          />
        );
      })}
    </G>
  ),

  // A cut gemstone, e.g. ICICI Sapphiro / Emeralde.
  gem: (art) => {
    const x = sideX(art, 230);
    return (
      <G>
        <Polygon
          points={`${x - 90},60 ${x - 40},10 ${x + 50},10 ${x + 100},60 ${x + 5},220`}
          fill={c(art, 0)}
        />
        <Polygon
          points={`${x - 90},60 ${x + 100},60 ${x + 5},220`}
          fill={c(art, 1)}
          opacity={0.55}
        />
        <Polygon
          points={`${x - 40},10 ${x + 50},10 ${x + 25},60 ${x - 15},60`}
          fill={c(art, 2, c(art, 1))}
          opacity={0.7}
        />
      </G>
    );
  },

  // Layered hills with an optional sun, e.g. MakeMyTrip, IDFC Classic / Select.
  hills: (art) => (
    <G>
      {art.colors[2] && <Circle cx={sideX(art, 250)} cy={95} r={26} fill={art.colors[2]} />}
      <Path
        d={`M0,150 C70,120 120,160 190,135 C250,115 300,140 ${W},125 L${W},${H} L0,${H} Z`}
        fill={c(art, 0)}
        opacity={0.7}
      />
      <Path
        d={`M0,180 C80,150 150,190 230,165 C280,150 310,170 ${W},160 L${W},${H} L0,${H} Z`}
        fill={c(art, 1)}
      />
    </G>
  ),

  // Perspective floor grid, e.g. Airtel Axis.
  floor: (art) => (
    <G stroke={c(art, 0)} strokeWidth={1}>
      {range(13).map((i) => (
        <Path key={`r${i}`} d={`M170,120 L${-200 + i * 62},${H}`} />
      ))}
      {range(5).map((i) => (
        <Path key={`h${i}`} d={`M0,${130 + i * i * 4 + i * 6} L${W},${130 + i * i * 4 + i * 6}`} />
      ))}
    </G>
  ),

  // A sweeping feather, e.g. Axis Magnus.
  feather: (art) => (
    <G>
      <Path
        d={`M${sideX(art, 120)},200 C${sideX(art, 170)},120 ${sideX(art, 250)},60 ${sideX(art, 330)},40 C${sideX(art, 300)},110 ${sideX(art, 230)},170 ${sideX(art, 120)},200 Z`}
        fill={c(art, 0)}
      />
      <Path
        d={`M${sideX(art, 120)},200 C${sideX(art, 200)},140 ${sideX(art, 270)},80 ${sideX(art, 330)},40`}
        stroke={c(art, 1)}
        strokeWidth={1.2}
        fill="none"
      />
    </G>
  ),

  // Clock dial with hands, e.g. Axis SELECT.
  dial: (art) => {
    const cx = sideX(art, 250);
    const cy = 170;
    return (
      <G>
        <Circle cx={cx} cy={cy} r={150} fill={c(art, 0)} opacity={0.55} />
        <Circle
          cx={cx}
          cy={cy}
          r={120}
          stroke={c(art, 1)}
          strokeWidth={1}
          fill="none"
          opacity={0.6}
        />
        {range(12).map((i) => {
          const a = (i * 30 * Math.PI) / 180;
          return (
            <Path
              key={i}
              d={`M${cx + 128 * Math.cos(a)},${cy + 128 * Math.sin(a)} L${cx + 142 * Math.cos(a)},${cy + 142 * Math.sin(a)}`}
              stroke={c(art, 1)}
              strokeWidth={2}
            />
          );
        })}
        <Path
          d={`M${cx},${cy} L${cx - 90},${cy - 120}`}
          stroke={c(art, 2, c(art, 1))}
          strokeWidth={3}
        />
        <Path
          d={`M${cx},${cy} L${cx - 150},${cy - 40}`}
          stroke={c(art, 2, c(art, 1))}
          strokeWidth={2}
        />
        <Circle cx={cx} cy={cy} r={8} fill={c(art, 2, c(art, 1))} />
      </G>
    );
  },

  // Fuel gauge, e.g. IndianOil Axis.
  gauge: (art) => (
    <G fill="none">
      <Path d="M70,190 A150,150 0 0 1 330,190" stroke={c(art, 0)} strokeWidth={3} opacity={0.7} />
      {range(5).map((i) => {
        const a = Math.PI + (i * Math.PI) / 4;
        return (
          <Path
            key={i}
            d={`M${200 + 130 * Math.cos(a)},${190 + 130 * Math.sin(a)} L${200 + 112 * Math.cos(a)},${190 + 112 * Math.sin(a)}`}
            stroke={c(art, 0)}
            strokeWidth={3}
          />
        );
      })}
      <Path d="M200,190 L300,110" stroke={c(art, 1)} strokeWidth={5} strokeLinecap="round" />
    </G>
  ),

  // A thick infinity loop, e.g. Kotak.
  infinity: (art) => {
    const [a, b, e] = [sideX(art, 160), sideX(art, 250), sideX(art, 340)];
    return (
      <Path
        d={`M${a},110 C${a},40 ${b},40 ${b},110 C${b},180 ${e},180 ${e},110 C${e},40 ${b},40 ${b},110 C${b},180 ${a},180 ${a},110 Z`}
        stroke={c(art, 0)}
        strokeWidth={26}
        fill="none"
        opacity={0.6}
      />
    );
  },

  // Soft drifting haze, e.g. PVR Kotak.
  smoke: (art, id) => [
    <Defs key="d">
      <RadialGradient id={`${id}s`} cx="0.5" cy="0.5" r="0.5">
        <Stop offset="0" stopColor={c(art, 0)} stopOpacity={0.55} />
        <Stop offset="1" stopColor={c(art, 0)} stopOpacity={0} />
      </RadialGradient>
    </Defs>,
    ...[
      [150, 60, 90],
      [240, 120, 110],
      [90, 160, 80],
      [300, 40, 70],
    ].map(([x, y, r]) => <Circle key={`${x}`} cx={x} cy={y} r={r} fill={`url(#${id}s)`} />),
  ],

  // Northern lights, e.g. IDFC FIRST Wealth.
  aurora: (art, id) => [
    <Defs key="d">
      <LinearGradient id={`${id}a`} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={c(art, 0)} stopOpacity={0} />
        <Stop offset="0.6" stopColor={c(art, 0)} stopOpacity={0.8} />
        <Stop offset="1" stopColor={c(art, 1)} stopOpacity={0} />
      </LinearGradient>
    </Defs>,
    <Path
      key="a"
      d="M0,140 C80,60 150,130 220,50 C260,10 300,40 340,20 L340,90 C300,110 260,80 220,120 C150,190 80,110 0,190 Z"
      fill={`url(#${id}a)`}
    />,
  ],

  // A solid side band, e.g. IDFC WOW (silver), OneCard (seam).
  split: (art, id) => [
    <Defs key="d">
      <LinearGradient id={`${id}sp`} x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor={c(art, 0)} />
        <Stop offset="1" stopColor={c(art, 1)} />
      </LinearGradient>
    </Defs>,
    <Rect
      key="r"
      x={art.side === 'right' ? 220 : 0}
      y={0}
      width={120}
      height={H}
      fill={`url(#${id}sp)`}
    />,
  ],

  // Nested arches, e.g. AU Altura.
  tunnel: (art) => (
    <G stroke={c(art, 0)} fill="none" strokeWidth={1.4}>
      {range(9).map((i) => (
        <Rect
          key={i}
          x={150 + i * 9}
          y={30 + i * 9}
          width={190 - i * 9}
          height={200}
          rx={70 - i * 6}
        />
      ))}
    </G>
  ),

  // An engraved oval frame (no portrait — that's a trademark), e.g. Amex.
  medallion: (art) => {
    // Centred unless a side is given (Gold / Platinum sit centre, others left).
    const cx = art.side === 'left' ? 110 : art.side === 'right' ? 230 : 170;
    return (
      <G fill="none" stroke={c(art, 0)}>
        <Ellipse cx={cx} cy={110} rx={70} ry={82} strokeWidth={1.4} opacity={0.6} />
        <Ellipse cx={cx} cy={110} rx={62} ry={74} strokeWidth={0.8} opacity={0.5} />
      </G>
    );
  },

  // Inner engraved border, e.g. Amex Gold / Platinum.
  frame: (art) => (
    <Rect
      x={8}
      y={8}
      width={W - 16}
      height={H - 16}
      rx={14}
      stroke={c(art, 0)}
      strokeWidth={1.2}
      fill="none"
      opacity={0.6}
    />
  ),

  // Brushed metal, e.g. IndusInd Legend.
  brushed: (art) =>
    range(54).map((i) => (
      <Path
        key={i}
        d={`M0,${i * 4} L${W},${i * 4 + 6}`}
        stroke={c(art, 0)}
        strokeWidth={0.5}
        opacity={i % 3 ? 0.4 : 0.8}
      />
    )),

  // Floating spheres, e.g. Axis debit cards, RBL.
  bubbles: (art) =>
    [
      [230, 70, 46],
      [290, 140, 40],
      [180, 165, 34],
      [300, 40, 22],
    ].map(([x, y, r], i) => (
      <Circle
        key={i}
        cx={sideX(art, x!)}
        cy={y}
        r={r}
        fill={art.colors[1] ? c(art, i % 2) : 'none'}
        stroke={c(art, 0)}
        strokeWidth={art.colors[1] ? 0 : 1.2}
        opacity={0.85}
      />
    )),

  // Two light beams crossing, e.g. HSBC Live+.
  crossbeams: (art) => (
    <G stroke={c(art, 0)} opacity={0.75}>
      <Path d="M-10,60 L350,170" strokeWidth={3} />
      <Path d="M190,-10 L120,224" strokeWidth={2} />
    </G>
  ),

  // A pixelated arrow, e.g. Standard Chartered DigiSmart.
  pixelArrow: (art) =>
    range(7).flatMap((row) =>
      range(7 - Math.abs(row - 3) * 2).map((col) => (
        <Rect
          key={`${row}-${col}`}
          x={150 + col * 22 + Math.abs(row - 3) * 14}
          y={20 + row * 25}
          width={20}
          height={23}
          fill={c(art, (row + col) % art.colors.length)}
          opacity={0.85}
        />
      )),
    ),

  // A road to the horizon, e.g. Standard Chartered Super Value.
  road: (art) => (
    <G>
      <Path d={`M0,120 L${W},115 L${W},${H} L0,${H} Z`} fill={c(art, 0)} />
      <Polygon points={`150,118 190,118 ${W},${H} 0,${H}`} fill={c(art, 1)} />
      <Path
        d={`M170,124 L170,${H}`}
        stroke={c(art, 2, '#FFFFFF')}
        strokeWidth={2}
        strokeDasharray="8 10"
      />
    </G>
  ),

  // Scattered little icons, e.g. HDFC Millennia, AU LIT.
  doodles: (art) =>
    range(40).map((i) => {
      const x = (i * 83) % W;
      const y = (i * 47) % H;
      const stroke = { stroke: c(art, 0), strokeWidth: 1, fill: 'none' };
      if (i % 3 === 0) return <Circle key={i} cx={x} cy={y} r={6} {...stroke} />;
      if (i % 3 === 1)
        return <Rect key={i} x={x} y={y} width={10} height={10} rx={2} {...stroke} />;
      return <Path key={i} d={`M${x},${y + 8} L${x + 6},${y} L${x + 12},${y + 8}`} {...stroke} />;
    }),

  // Bands of horizontal lines on one side, e.g. BOBCARD Easy.
  stripes: (art) =>
    range(40).map((i) => (
      <Path
        key={i}
        d={`M${sideX(art, W)},${i * 5.4} L${sideX(art, 150)},${i * 5.4}`}
        stroke={c(art, 0)}
        strokeWidth={2}
        opacity={0.5}
      />
    )),

  // Outlined clouds, e.g. Scapia.
  clouds: (art) => (
    <G stroke={c(art, 0)} strokeWidth={1.4} fill="none">
      <Path d="M40,90 q10,-25 35,-15 q15,-20 35,0 q20,0 20,18 l-90,0 Z" />
      <Path d="M210,150 q10,-25 35,-15 q15,-20 35,0 q20,0 20,18 l-90,0 Z" />
      <Path d="M250,60 q8,-18 26,-10 q10,-14 25,0 q14,0 14,13 l-65,0 Z" />
    </G>
  ),
};

/**
 * Artwork behind a designed card's text: one or more motifs drawn as SVG over
 * the card's gradient. Memoised — cheap enough for every card in the stack.
 */
export const CardArt = memo(function CardArt({ art }: { art?: readonly CardArtSpec[] }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  if (!art?.length) return null;
  return (
    <Svg
      style={StyleSheet.absoluteFill}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      pointerEvents="none"
    >
      {art.map((layer, index) => (
        <G key={index} opacity={layer.opacity ?? 1}>
          {DRAW[layer.kind](layer, `${id}${index}`)}
        </G>
      ))}
    </Svg>
  );
});
