/**
 * Builds assets/splash.json — the launch animation, drawn from the app icon:
 * the wallet opens, three cards rise into it one after another, the keyhole clicks.
 *
 *   node scripts/generate-splash-lottie.js
 *
 * Shapes are measured from the 1254 px icon artwork and mapped into a 512 px comp.
 * Plain Lottie (shape layers, round-corner modifier, no expressions) so it plays
 * the same with lottie-react-native on Android and iOS.
 */
const fs = require('fs');
const path = require('path');

const FPS = 60;
const END = 96; // 1.6 s
const SIZE = 512;
const ART_CENTER = [626, 622];
const SCALE = 0.6;

/** Icon artwork px → comp px. */
const pt = ([x, y]) => [
  +((x - ART_CENTER[0]) * SCALE + SIZE / 2).toFixed(1),
  +((y - ART_CENTER[1]) * SCALE + SIZE / 2).toFixed(1),
];
const len = (value) => +(value * SCALE).toFixed(1);

const hex = (color) => {
  const n = parseInt(color.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1].map(
    (v) => +v.toFixed(4),
  );
};

const still = (k) => ({ a: 0, k });

/** easeOutBack-ish overshoot, a soft ease-out and a plain ease. */
const EASE = {
  back: { o: { x: 0.34, y: 1.45 }, i: { x: 0.64, y: 1 } },
  out: { o: { x: 0.22, y: 1 }, i: { x: 0.36, y: 1 } },
  inOut: { o: { x: 0.45, y: 0 }, i: { x: 0.55, y: 1 } },
};

/** Animated property from [frame, value] pairs, easing each segment. Keyframe values are always arrays. */
function anim(keys, ease = EASE.out) {
  return {
    a: 1,
    k: keys.map(([t, value], index) => {
      const s = Array.isArray(value) ? value : [value];
      return index < keys.length - 1 ? { t, s, o: ease.o, i: ease.i } : { t, s };
    }),
  };
}

const fill = (color) => ({ ty: 'fl', c: still(hex(color)), o: still(100), r: 1, nm: 'Fill' });
const transform = (extra = {}) => ({
  ty: 'tr',
  p: still([0, 0]),
  a: still([0, 0]),
  s: still([100, 100]),
  r: still(0),
  o: still(100),
  sk: still(0),
  sa: still(0),
  ...extra,
});

const rect = (size, radius, position = [0, 0]) => ({
  ty: 'rc',
  d: 1,
  p: still(position),
  s: still(size),
  r: still(radius),
  nm: 'Rect',
});

const polygon = (points) => ({
  ty: 'sh',
  ks: still({
    c: true,
    v: points,
    i: points.map(() => [0, 0]),
    o: points.map(() => [0, 0]),
  }),
  nm: 'Path',
});

const group = (name, items) => ({ ty: 'gr', nm: name, it: [...items, transform()] });

function layer(index, name, shapes, ks) {
  return {
    ddd: 0,
    ind: index,
    ty: 4,
    nm: name,
    sr: 1,
    ks: {
      o: still(100),
      r: still(0),
      p: still([0, 0, 0]),
      a: still([0, 0, 0]),
      s: still([100, 100, 100]),
      ...ks,
    },
    ao: 0,
    shapes,
    ip: 0,
    op: END,
    st: 0,
    bm: 0,
  };
}

// ---- Cards (centre, size and tilt measured from the icon) ----------------------

const TILT = 14;

function card(index, name, { center, width, height, color, start, extra = [] }) {
  const [cx, cy] = pt(center);
  const rise = 210;
  return layer(
    index,
    name,
    [...extra, group('Body', [rect([len(width), len(height)], len(30)), fill(color)])],
    {
      p: anim(
        [
          [start, [cx, cy + rise, 0]],
          [start + 26, [cx, cy, 0]],
        ],
        EASE.back,
      ),
      r: anim(
        [
          [start, TILT + 10],
          [start + 26, TILT],
        ],
        EASE.back,
      ),
      o: anim([
        [start, 0],
        [start + 8, 100],
      ]),
    },
  );
}

// Detail on the front card, relative to its centre (card px, before tilt).
const FRONT = { width: 430, height: 272 };
const local = ([x, y]) => [len(x - FRONT.width / 2), len(y - FRONT.height / 2)];
const chip = group('Chip', [
  group('Slot', [rect([len(6), len(46)], len(3), local([128, 78])), fill('#F2F3F5')]),
  group('Plate', [rect([len(80), len(82)], len(14), local([128, 78])), fill('#A3AAB8')]),
]);
const stripes = group('Stripes', [
  group('Top', [rect([len(92), len(14)], len(7), local([357, 60])), fill('#AEB5C3')]),
  group('Bottom', [rect([len(92), len(14)], len(7), local([363, 84])), fill('#AEB5C3')]),
]);

// ---- Wallet ----------------------------------------------------------------------

const WALLET_BOTTOM = pt([626, 987]);
const walletIn = (start) => ({
  a: still([...WALLET_BOTTOM, 0]),
  p: anim(
    [
      [start, [WALLET_BOTTOM[0], WALLET_BOTTOM[1] + 24, 0]],
      [start + 20, [...WALLET_BOTTOM, 0]],
    ],
    EASE.back,
  ),
  s: anim(
    [
      [start, [86, 86, 100]],
      [start + 20, [100, 100, 100]],
    ],
    EASE.back,
  ),
  o: anim([
    [start, 0],
    [start + 10, 100],
  ]),
});

const rounded = (radius) => ({ ty: 'rd', nm: 'Round', r: still(len(radius)) });
// Wallet paths are drawn in comp space, so the layer anchor sits at the wallet's base.
const walletShape = (name, points, color, radius) =>
  group(name, [polygon(points.map(pt)), rounded(radius), fill(color)]);

const leftFlap = walletShape(
  'Left flap',
  [
    [258, 478],
    [300, 452],
    [352, 458],
    [398, 480],
    [652, 987],
    [586, 987],
    [258, 512],
  ],
  '#2F323B',
  34,
);
const rightFlap = walletShape(
  'Right flap',
  [
    [866, 474],
    [948, 452],
    [997, 486],
    [997, 512],
    [786, 936],
    [734, 987],
    [690, 760],
  ],
  '#3E424D',
  34,
);
const panel = walletShape(
  'Front panel',
  [
    [392, 478],
    [744, 682],
    [767, 730],
    [767, 924],
    [704, 987],
    [640, 987],
  ],
  '#555D6C',
  40,
);

// ---- Keyhole ---------------------------------------------------------------------

const KEY_CENTER = pt([626, 740]);
const keyLocal = ([x, y]) => [len(x - 626), len(y - 740)];
const keyhole = [
  group('Bit', [
    { ty: 'el', d: 1, p: still(keyLocal([626, 700])), s: still([len(68), len(68)]), nm: 'Ring' },
    fill('#08080A'),
  ]),
  group('Stem', [
    polygon([
      keyLocal([611, 715]),
      keyLocal([641, 715]),
      keyLocal([652, 806]),
      keyLocal([600, 806]),
    ]),
    rounded(8),
    fill('#08080A'),
  ]),
];

// ---- Cards clip --------------------------------------------------------------------
// The cards live in a precomp masked to everything above the wallet's outer edge, so
// they rise out of the wallet instead of showing below it (the flaps and panel, drawn
// on top, cover the rest).

const CARD_CLIP = [
  [0, 0],
  [1254, 0],
  [1254, 488],
  [1000, 488],
  [734, 987],
  [586, 987],
  [256, 492],
  [0, 492],
].map(pt);

const cardLayers = [
  card(1, 'Front card', {
    center: [542, 556],
    width: FRONT.width,
    height: FRONT.height,
    color: '#F2F3F5',
    start: 28,
    extra: [stripes, chip],
  }),
  card(2, 'Middle card', {
    center: [612, 504],
    width: 450,
    height: 284,
    color: '#98A2B8',
    start: 20,
  }),
  card(3, 'Back card', {
    center: [685, 460],
    width: 465,
    height: 293,
    color: '#2E313B',
    start: 12,
  }),
];

const cardsLayer = {
  ddd: 0,
  ind: 5,
  ty: 0,
  nm: 'Cards',
  refId: 'cards',
  sr: 1,
  ks: {
    o: still(100),
    r: still(0),
    p: still([SIZE / 2, SIZE / 2, 0]),
    a: still([SIZE / 2, SIZE / 2, 0]),
    s: still([100, 100, 100]),
  },
  ao: 0,
  hasMask: true,
  masksProperties: [
    {
      inv: false,
      mode: 'a',
      pt: still({
        c: true,
        v: CARD_CLIP,
        i: CARD_CLIP.map(() => [0, 0]),
        o: CARD_CLIP.map(() => [0, 0]),
      }),
      o: still(100),
      x: still(0),
      nm: 'Above wallet',
    },
  ],
  w: SIZE,
  h: SIZE,
  ip: 0,
  op: END,
  st: 0,
  bm: 0,
};

// ---- Timeline --------------------------------------------------------------------
// 0–20 wallet · 12/20/28 cards rise · 58 keyhole clicks · then hold.

const layers = [
  layer(1, 'Keyhole', keyhole, {
    p: still([...KEY_CENTER, 0]),
    s: anim(
      [
        [58, [0, 0, 100]],
        [68, [118, 118, 100]],
        [76, [100, 100, 100]],
      ],
      EASE.inOut,
    ),
    o: anim([
      [58, 0],
      [62, 100],
    ]),
  }),
  layer(2, 'Front panel', [panel], walletIn(0)),
  layer(3, 'Right flap', [rightFlap], walletIn(4)),
  layer(4, 'Left flap', [leftFlap], walletIn(2)),
  cardsLayer,
];

const lottie = {
  v: '5.7.4',
  fr: FPS,
  ip: 0,
  op: END,
  w: SIZE,
  h: SIZE,
  nm: 'Vaultlet splash',
  ddd: 0,
  assets: [{ id: 'cards', nm: 'Cards', fr: FPS, layers: cardLayers }],
  layers,
};

const out = path.join(__dirname, '..', 'assets', 'splash.json');
fs.writeFileSync(out, JSON.stringify(lottie));
console.log(
  `Wrote ${path.relative(process.cwd(), out)} (${(fs.statSync(out).size / 1024).toFixed(1)} KB)`,
);
