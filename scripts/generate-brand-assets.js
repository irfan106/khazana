/* global __dirname, Buffer */
/**
 * Generates Vaultlet's app icon, Android adaptive-icon layers and splash marks.
 *
 *   node scripts/generate-brand-assets.js
 *
 * The mark: a small round vault door — a bolted ring around a keyhole.
 * Drawn with CanvasKit (Skia, already a dependency via @shopify/react-native-skia),
 * so no image tools need installing. Outputs go to assets/.
 */
const fs = require('fs');
const path = require('path');
const CanvasKitInit = require('canvaskit-wasm');

const OUT = path.join(__dirname, '..', 'assets');
const SIZE = 1024;

const NAVY_TOP = '#4C70A8';
const NAVY_BOTTOM = '#0F1B30';
const INK_DARK = '#1E3358';
const LIGHT = '#EEF3FA';

/** Mark geometry, in a 1024 box, centred. `scale` shrinks it for the adaptive safe zone. */
function drawMark(ck, canvas, { scale = 1, tone = 'light', glass = true, shadow = true } = {}) {
  const c = SIZE / 2;
  const s = scale;
  const stroke = (color, width, alpha = 1) => {
    const p = new ck.Paint();
    p.setAntiAlias(true);
    p.setStyle(ck.PaintStyle.Stroke);
    p.setStrokeWidth(width * s);
    p.setStrokeCap(ck.StrokeCap.Round);
    p.setColor(ck.parseColorString(color));
    p.setAlphaf(alpha);
    return p;
  };
  const fill = (color, alpha = 1) => {
    const p = new ck.Paint();
    p.setAntiAlias(true);
    p.setColor(ck.parseColorString(color));
    p.setAlphaf(alpha);
    return p;
  };
  const ink = tone === 'light' ? LIGHT : INK_DARK;

  if (shadow) {
    const p = fill('#050B16', 0.38);
    p.setMaskFilter(ck.MaskFilter.MakeBlur(ck.BlurStyle.Normal, 28 * s, true));
    canvas.drawCircle(c, c + 26 * s, 318 * s, p);
  }

  // Door face: deep navy with a soft top-left light.
  if (glass) {
    const p = new ck.Paint();
    p.setAntiAlias(true);
    p.setShader(
      ck.Shader.MakeRadialGradient(
        [c - 90 * s, c - 110 * s],
        380 * s,
        [ck.parseColorString('#3A5B92'), ck.parseColorString('#16253F')],
        null,
        ck.TileMode.Clamp,
      ),
    );
    canvas.drawCircle(c, c, 300 * s, p);
  }

  // Outer ring of the door.
  canvas.drawCircle(c, c, 300 * s, stroke(ink, 50));

  // Locking bolts set into the ring.
  const boltColor = tone === 'light' ? '#2A4372' : LIGHT;
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * 2 * i) / 8 + Math.PI / 8;
    canvas.drawCircle(
      c + Math.cos(a) * 300 * s,
      c + Math.sin(a) * 300 * s,
      11 * s,
      fill(glass ? boltColor : '#000000', glass ? 0.85 : 0),
    );
  }

  // Classic keyhole: round head + flared foot.
  const headY = c - 52 * s;
  const head = 62 * s;
  const footTop = headY + 20 * s;
  const footBottom = c + 132 * s;
  const builder = new ck.PathBuilder();
  builder.addCircle(c, headY, head);
  builder.moveTo(c - 30 * s, footTop);
  builder.lineTo(c + 30 * s, footTop);
  builder.lineTo(c + 52 * s, footBottom - 16 * s);
  builder.quadTo(c + 56 * s, footBottom, c + 40 * s, footBottom);
  builder.lineTo(c - 40 * s, footBottom);
  builder.quadTo(c - 56 * s, footBottom, c - 52 * s, footBottom - 16 * s);
  builder.close();
  const keyhole = builder.detach();
  canvas.drawPath(keyhole, fill(ink));
  keyhole.delete();
}

function render(ck, name, draw, { transparent = false, size = SIZE } = {}) {
  const surface = ck.MakeSurface(size, size);
  const canvas = surface.getCanvas();
  canvas.clear(transparent ? ck.TRANSPARENT : ck.WHITE);
  canvas.save();
  canvas.scale(size / SIZE, size / SIZE);
  draw(canvas);
  canvas.restore();
  const image = surface.makeImageSnapshot();
  const bytes = image.encodeToBytes();
  fs.writeFileSync(path.join(OUT, name), Buffer.from(bytes));
  image.delete();
  surface.delete();
  console.log(`  ${name} (${size}px)`);
}

function drawBackground(ck, canvas) {
  const p = new ck.Paint();
  p.setShader(
    ck.Shader.MakeLinearGradient(
      [0, 0],
      [SIZE, SIZE],
      [ck.parseColorString(NAVY_TOP), ck.parseColorString(NAVY_BOTTOM)],
      null,
      ck.TileMode.Clamp,
    ),
  );
  canvas.drawRect(ck.XYWHRect(0, 0, SIZE, SIZE), p);

  // Misty glow from the top-left, like the app's canvas.
  const glow = new ck.Paint();
  glow.setShader(
    ck.Shader.MakeRadialGradient(
      [300, 220],
      620,
      [ck.Color4f(0.85, 0.9, 1, 0.32), ck.Color4f(0.85, 0.9, 1, 0)],
      null,
      ck.TileMode.Clamp,
    ),
  );
  canvas.drawRect(ck.XYWHRect(0, 0, SIZE, SIZE), glow);
}

CanvasKitInit({
  locateFile: (file) => path.join(__dirname, '..', 'node_modules', 'canvaskit-wasm', 'bin', file),
}).then((ck) => {
  console.log('Writing brand assets:');

  // iOS / store icon: full-bleed square (the OS applies the rounded mask).
  render(ck, 'icon.png', (canvas) => {
    drawBackground(ck, canvas);
    drawMark(ck, canvas, { scale: 0.92 });
  });

  // Android adaptive icon: background + foreground layers. The launcher crops to the
  // central ~66%, so the mark is scaled into that safe zone.
  render(ck, 'android-icon-background.png', (canvas) => drawBackground(ck, canvas));
  render(ck, 'android-icon-foreground.png', (canvas) => drawMark(ck, canvas, { scale: 0.62 }), {
    transparent: true,
  });
  render(
    ck,
    'android-icon-monochrome.png',
    (canvas) => drawMark(ck, canvas, { scale: 0.62, glass: false, shadow: false }),
    { transparent: true },
  );

  // Splash marks (light and dark canvas).
  render(
    ck,
    'splash-icon.png',
    (canvas) => drawMark(ck, canvas, { tone: 'dark', glass: false, shadow: false }),
    { transparent: true, size: 512 },
  );
  render(
    ck,
    'splash-icon-dark.png',
    (canvas) => drawMark(ck, canvas, { glass: false, shadow: false }),
    { transparent: true, size: 512 },
  );

  render(
    ck,
    'favicon.png',
    (canvas) => {
      drawBackground(ck, canvas);
      drawMark(ck, canvas, { scale: 0.92, shadow: false });
    },
    { size: 48 },
  );
});
