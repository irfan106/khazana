/* global __dirname, Buffer */
/**
 * Generates Vaultlet's app icon and Android adaptive-icon layers from the icon
 * artwork in assets/brand/icon-artwork.png (a wallet of cards with a keyhole, on a
 * rounded dark tile).
 *
 *   node scripts/generate-brand-assets.js
 *
 * Drawn with CanvasKit (Skia, already a dependency via @shopify/react-native-skia),
 * so no image tools need installing. Outputs go to assets/. The launch animation
 * is generated separately by scripts/generate-splash-lottie.js.
 */
const fs = require('fs');
const path = require('path');
const CanvasKitInit = require('canvaskit-wasm');

const ASSETS = path.join(__dirname, '..', 'assets');
const ARTWORK = path.join(ASSETS, 'brand', 'icon-artwork.png');

/** Tile colour (#0C0B0E) — also the splash and adaptive-icon background. */
const TILE = [12, 11, 14];

// Measured on the 1254 px artwork: the rounded tile and the centre of the drawing.
const TILE_RECT = { x: 100, y: 89, w: 1052, h: 1062, r: 250 };
const ART_CENTER = [626, 622];

function render(ck, art, name, size, draw, { transparent = false } = {}) {
  const surface = ck.MakeSurface(size, size);
  const canvas = surface.getCanvas();
  canvas.clear(transparent ? ck.TRANSPARENT : ck.Color(...TILE, 1));
  draw(canvas, size);
  const image = surface.makeImageSnapshot();
  fs.writeFileSync(path.join(ASSETS, name), Buffer.from(image.encodeToBytes()));
  image.delete();
  surface.delete();
  console.log(`  ${name} (${size}px)`);
}

/**
 * Draws a square of the artwork, `side` px wide and centred on the drawing, into
 * the whole canvas — clipped to the tile so the black outside its rounded corners
 * never shows (the tile colour fills there instead).
 */
function drawArt(ck, art, canvas, size, side) {
  const scale = size / side;
  const sx = ART_CENTER[0] - side / 2;
  const sy = ART_CENTER[1] - side / 2;
  const tile = ck.RRectXY(
    ck.XYWHRect(
      (TILE_RECT.x - sx) * scale,
      (TILE_RECT.y - sy) * scale,
      TILE_RECT.w * scale,
      TILE_RECT.h * scale,
    ),
    TILE_RECT.r * scale,
    TILE_RECT.r * scale,
  );
  const paint = new ck.Paint();
  paint.setAntiAlias(true);
  canvas.save();
  canvas.clipRRect(tile, ck.ClipOp.Intersect, true);
  canvas.drawImageRectOptions(
    art,
    ck.XYWHRect(sx, sy, side, side),
    ck.XYWHRect(0, 0, size, size),
    ck.FilterMode.Linear,
    ck.MipmapMode.Linear,
    paint,
  );
  canvas.restore();
  paint.delete();
}

/**
 * Android 13 themed icon: white wherever the drawing is lighter than the tile;
 * the keyhole (darker than the tile) stays see-through.
 */
function writeMonochrome(ck, art, size, side) {
  const surface = ck.MakeSurface(size, size);
  const canvas = surface.getCanvas();
  canvas.clear(ck.Color(...TILE, 1));
  drawArt(ck, art, canvas, size, side);
  const pixels = canvas.readPixels(0, 0, {
    width: size,
    height: size,
    colorType: ck.ColorType.RGBA_8888,
    alphaType: ck.AlphaType.Unpremul,
    colorSpace: ck.ColorSpace.SRGB,
  });
  const tileSum = TILE[0] + TILE[1] + TILE[2];
  for (let i = 0; i < pixels.length; i += 4) {
    const lift = pixels[i] + pixels[i + 1] + pixels[i + 2] - tileSum - 12;
    pixels[i] = pixels[i + 1] = pixels[i + 2] = 255;
    pixels[i + 3] = Math.max(0, Math.min(255, lift * 6));
  }
  const image = ck.MakeImage(
    {
      width: size,
      height: size,
      colorType: ck.ColorType.RGBA_8888,
      alphaType: ck.AlphaType.Unpremul,
      colorSpace: ck.ColorSpace.SRGB,
    },
    pixels,
    size * 4,
  );
  fs.writeFileSync(
    path.join(ASSETS, 'android-icon-monochrome.png'),
    Buffer.from(image.encodeToBytes()),
  );
  image.delete();
  surface.delete();
  console.log(`  android-icon-monochrome.png (${size}px)`);
}

CanvasKitInit({
  locateFile: (file) => path.join(__dirname, '..', 'node_modules', 'canvaskit-wasm', 'bin', file),
}).then((ck) => {
  const art = ck.MakeImageFromEncoded(fs.readFileSync(ARTWORK));
  if (!art) throw new Error(`Could not read ${ARTWORK}`);
  console.log('Writing brand assets:');

  // iOS / store icon: full-bleed square (the OS applies the rounded mask). The
  // drawing fills ~71% of the width, as on the artwork's own tile.
  render(ck, art, 'icon.png', 1024, (canvas, size) => drawArt(ck, art, canvas, size, 1040));

  // Android adaptive icon: the launcher shows the central 72/108 and masks it, so
  // the drawing is shrunk to sit inside the 66dp safe circle.
  render(ck, art, 'android-icon-foreground.png', 1024, (canvas, size) =>
    drawArt(ck, art, canvas, size, 1440),
  );
  render(ck, art, 'android-icon-background.png', 1024, () => {});
  writeMonochrome(ck, art, 1024, 1440);

  // Web favicon: the tile with its rounded corners.
  render(
    ck,
    art,
    'favicon.png',
    48,
    (canvas, size) => {
      const paint = new ck.Paint();
      paint.setColor(ck.Color(...TILE, 1));
      paint.setAntiAlias(true);
      canvas.save();
      canvas.clipRRect(
        ck.RRectXY(ck.XYWHRect(0, 0, size, size), 11, 11),
        ck.ClipOp.Intersect,
        true,
      );
      canvas.drawRect(ck.XYWHRect(0, 0, size, size), paint);
      drawArt(ck, art, canvas, size, 1060);
      canvas.restore();
      paint.delete();
    },
    { transparent: true },
  );

  // Native splash: blank, so the animated splash can take over on the same colour.
  render(ck, art, 'splash-blank.png', 64, () => {}, { transparent: true });
  art.delete();
});
