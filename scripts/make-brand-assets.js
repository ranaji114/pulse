// Generates the Pulse app icon and splash screen for the Android project.
// Run: node scripts/make-brand-assets.js
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const RES = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'res');

const GRADIENT = `
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FEDA75"/>
      <stop offset="0.28" stop-color="#FA7E1E"/>
      <stop offset="0.58" stop-color="#D62976"/>
      <stop offset="0.82" stop-color="#962FBF"/>
      <stop offset="1" stop-color="#4F5BD5"/>
    </linearGradient>
  </defs>
`;

// The mark: rounded gradient tile with a white heartbeat line.
const logo = `<svg width="1024" height="1024" viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg">
  ${GRADIENT}
  <rect width="1024" height="1024" rx="232" fill="url(#g)"/>
  <path d="M170 512 H352 L428 392 L512 664 L592 464 L660 512 H854"
        fill="none" stroke="#FFFFFF" stroke-width="76"
        stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

// Same mark, but round, for launchers that show a circle.
const roundLogo = `<svg width="1024" height="1024" viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg">
  ${GRADIENT}
  <circle cx="512" cy="512" r="512" fill="url(#g)"/>
  <path d="M196 512 H372 L442 400 L520 648 L594 468 L658 512 H828"
        fill="none" stroke="#FFFFFF" stroke-width="70"
        stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

// Foreground layer for adaptive icons: only the wave. The gradient comes from
// the adaptive background drawable (drawable/ic_launcher_bg.xml).
const foreground = `<svg width="1080" height="1080" viewBox="0 0 1080 1080" xmlns="http://www.w3.org/2000/svg">
  <path d="M300 540 H400 L440 476 L500 624 L560 500 L612 540 H780"
        fill="none" stroke="#FFFFFF" stroke-width="46"
        stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const densities = {
  mdpi: 1,
  hdpi: 1.5,
  xhdpi: 2,
  xxhdpi: 3,
  xxxhdpi: 4,
};

async function writeIcon(svg, size, outPath) {
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(outPath);
}

async function writeSplash(width, height, outPath) {
  const logoSize = Math.round(Math.min(width, height) * 0.34);
  const tile = await sharp(Buffer.from(logo)).resize(logoSize, logoSize).png().toBuffer();

  await sharp({
    create: { width, height, channels: 4, background: '#FFFFFF' },
  })
    .composite([{ input: tile, gravity: 'centre' }])
    .png()
    .toFile(outPath);
}

(async () => {
  for (const [name, scale] of Object.entries(densities)) {
    const dir = path.join(RES, `mipmap-${name}`);

    await writeIcon(logo, Math.round(48 * scale), path.join(dir, 'ic_launcher.png'));
    await writeIcon(roundLogo, Math.round(48 * scale), path.join(dir, 'ic_launcher_round.png'));
    await writeIcon(foreground, Math.round(108 * scale), path.join(dir, 'ic_launcher_foreground.png'));
  }

  // Splash screens: portrait and landscape for each density.
  const splashSizes = {
    mdpi: [320, 480],
    hdpi: [480, 800],
    xhdpi: [720, 1280],
    xxhdpi: [960, 1600],
    xxxhdpi: [1280, 1920],
  };

  for (const [name, [w, h]] of Object.entries(splashSizes)) {
    await writeSplash(w, h, path.join(RES, `drawable-port-${name}`, 'splash.png'));
    await writeSplash(h, w, path.join(RES, `drawable-land-${name}`, 'splash.png'));
  }

  await writeSplash(1024, 1024, path.join(RES, 'drawable', 'splash.png'));

  // Keep the master files in the repo so the brand can be reused.
  const brandDir = path.join(__dirname, '..', 'assets');
  fs.mkdirSync(brandDir, { recursive: true });
  await writeIcon(logo, 1024, path.join(brandDir, 'icon.png'));
  await writeSplash(1080, 1920, path.join(brandDir, 'splash.png'));

  console.log('icons and splash screens written');
})();
