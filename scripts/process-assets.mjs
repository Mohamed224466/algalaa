import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const SOURCE = path.join(ROOT, 'src', 'assets', 'raw', 'poster-source.jpg');
const OUT_DIR = path.join(ROOT, 'src', 'assets', 'img');

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });

  // 1. Extract circular logo emblem cleanly (box 364x364 centered at 508, 184)
  const logoSize = 364;
  const circleMaskSvg = Buffer.from(`
    <svg width="${logoSize}" height="${logoSize}" viewBox="0 0 ${logoSize} ${logoSize}" xmlns="http://www.w3.org/2000/svg">
      <circle cx="${logoSize / 2}" cy="${logoSize / 2}" r="${logoSize / 2 - 2}" fill="#ffffff"/>
    </svg>
  `);

  const goldRimSvg = Buffer.from(`
    <svg width="${logoSize}" height="${logoSize}" viewBox="0 0 ${logoSize} ${logoSize}" xmlns="http://www.w3.org/2000/svg">
      <circle cx="${logoSize / 2}" cy="${logoSize / 2}" r="${logoSize / 2 - 2.5}" fill="none" stroke="#C9933B" stroke-width="3"/>
      <circle cx="${logoSize / 2}" cy="${logoSize / 2}" r="${logoSize / 2 - 4.5}" fill="none" stroke="#3B1609" stroke-width="1.2" opacity="0.65"/>
    </svg>
  `);

  const rawCircle = await sharp(SOURCE)
    .extract({ left: 326, top: 2, width: logoSize, height: logoSize })
    .ensureAlpha()
    .composite([
      { input: circleMaskSvg, blend: 'dest-in' },
      { input: goldRimSvg, blend: 'over' },
    ])
    .png()
    .toBuffer();

  // Save full circular logo in WebP & PNG
  await sharp(rawCircle)
    .webp({ quality: 90, alphaQuality: 95 })
    .toFile(path.join(OUT_DIR, 'logo-algalaa.webp'));

  await sharp(rawCircle)
    .png({ compressionLevel: 9 })
    .toFile(path.join(OUT_DIR, 'logo-algalaa.png'));

  // Save compact header/footer logo (128x128)
  await sharp(rawCircle)
    .resize(128, 128, { kernel: 'lanczos3' })
    .webp({ quality: 88, alphaQuality: 95 })
    .toFile(path.join(OUT_DIR, 'logo-algalaa-sm.webp'));

  // Favicons matching Google Search guidelines (multiples of 48px + /favicon.ico)
  const fav32 = await sharp(rawCircle).resize(32, 32, { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toBuffer();
  const fav48 = await sharp(rawCircle).resize(48, 48, { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toBuffer();
  const fav96 = await sharp(rawCircle).resize(96, 96, { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toBuffer();
  const fav192 = await sharp(rawCircle).resize(192, 192, { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toBuffer();

  await fs.writeFile(path.join(OUT_DIR, 'favicon-48.png'), fav48);
  await fs.writeFile(path.join(OUT_DIR, 'favicon-96.png'), fav96);
  await fs.writeFile(path.join(OUT_DIR, 'favicon-192.png'), fav192);
  await fs.writeFile(path.join(OUT_DIR, 'favicon.png'), fav96);

  // Build standard multi-size PNG-in-ICO file (48x48 + 32x32)
  function buildIcoBuffer(entries) {
    const header = Buffer.alloc(6);
    header.writeUInt16LE(0, 0);
    header.writeUInt16LE(1, 2);
    header.writeUInt16LE(entries.length, 4);
    const dir = Buffer.alloc(entries.length * 16);
    let offset = 6 + entries.length * 16;
    entries.forEach((e, idx) => {
      const p = idx * 16;
      dir.writeUInt8(e.size >= 256 ? 0 : e.size, p);
      dir.writeUInt8(e.size >= 256 ? 0 : e.size, p + 1);
      dir.writeUInt8(0, p + 2);
      dir.writeUInt8(0, p + 3);
      dir.writeUInt16LE(1, p + 4);
      dir.writeUInt16LE(32, p + 6);
      dir.writeUInt32LE(e.buf.length, p + 8);
      dir.writeUInt32LE(offset, p + 12);
      offset += e.buf.length;
    });
    return Buffer.concat([header, dir, ...entries.map((e) => e.buf)]);
  }
  await fs.writeFile(
    path.join(OUT_DIR, 'favicon.ico'),
    buildIcoBuffer([
      { size: 48, buf: fav48 },
      { size: 32, buf: fav32 },
    ])
  );

  const touchLogo = await sharp(rawCircle).resize(156, 156, { kernel: 'lanczos3' }).png().toBuffer();
  await sharp({
    create: {
      width: 180,
      height: 180,
      channels: 4,
      background: { r: 243, g: 225, b: 189, alpha: 1 },
    },
  })
    .composite([{ input: touchLogo, top: 12, left: 12 }])
    .png({ compressionLevel: 9 })
    .toFile(path.join(OUT_DIR, 'apple-touch-icon.png'));

  // 2. Clean showcase crops (avoiding bottom plaque completely)
  await sharp(SOURCE)
    .extract({ left: 0, top: 100, width: 330, height: 248 })
    .resize(640, 480, { fit: 'cover', kernel: 'lanczos3' })
    .webp({ quality: 84 })
    .toFile(path.join(OUT_DIR, 'showcase-nuts.webp'));

  await sharp(SOURCE)
    .extract({ left: 0, top: 350, width: 280, height: 210 })
    .resize(640, 480, { fit: 'cover', kernel: 'lanczos3' })
    .webp({ quality: 84 })
    .toFile(path.join(OUT_DIR, 'showcase-grains.webp'));

  await sharp(SOURCE)
    .extract({ left: 694, top: 180, width: 330, height: 248 })
    .resize(640, 480, { fit: 'cover', kernel: 'lanczos3' })
    .webp({ quality: 84 })
    .toFile(path.join(OUT_DIR, 'showcase-spices.webp'));

  // 3. Bespoke 1200x630 Open Graph / Twitter Card image (clean, no forbidden text)
  const ogW = 1200;
  const ogH = 630;

  // Left & right artistic product wings softened into papyrus
  const leftWing = await sharp(SOURCE)
    .extract({ left: 0, top: 105, width: 325, height: 390 })
    .resize(410, 560, { fit: 'cover' })
    .modulate({ saturation: 0.92, brightness: 0.97 })
    .ensureAlpha()
    .composite([
      {
        input: Buffer.from(`
          <svg width="410" height="560" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="fadeL" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stop-color="#ffffff" stop-opacity="0.72"/>
                <stop offset="55%" stop-color="#ffffff" stop-opacity="0.45"/>
                <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
              </linearGradient>
            </defs>
            <rect width="410" height="560" fill="url(#fadeL)"/>
          </svg>
        `),
        blend: 'dest-in',
      },
    ])
    .png()
    .toBuffer();

  const rightWing = await sharp(SOURCE)
    .extract({ left: 700, top: 110, width: 324, height: 385 })
    .resize(410, 560, { fit: 'cover' })
    .modulate({ saturation: 0.92, brightness: 0.97 })
    .ensureAlpha()
    .composite([
      {
        input: Buffer.from(`
          <svg width="410" height="560" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="fadeR" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stop-color="#ffffff" stop-opacity="0"/>
                <stop offset="45%" stop-color="#ffffff" stop-opacity="0.45"/>
                <stop offset="100%" stop-color="#ffffff" stop-opacity="0.72"/>
              </linearGradient>
            </defs>
            <rect width="410" height="560" fill="url(#fadeR)"/>
          </svg>
        `),
        blend: 'dest-in',
      },
    ])
    .png()
    .toBuffer();

  const ogFrameSvg = Buffer.from(`
    <svg width="${ogW}" height="${ogH}" viewBox="0 0 ${ogW} ${ogH}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="papyrusBg" cx="50%" cy="48%" r="65%">
          <stop offset="0%" stop-color="#FBF2DD"/>
          <stop offset="58%" stop-color="#EFDAB0"/>
          <stop offset="100%" stop-color="#D5B278"/>
        </radialGradient>
        <radialGradient id="logoHalo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#FFF7E6" stop-opacity="0.95"/>
          <stop offset="68%" stop-color="#F3DFB5" stop-opacity="0.5"/>
          <stop offset="100%" stop-color="#F3DFB5" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="${ogW}" height="${ogH}" fill="url(#papyrusBg)"/>
      <!-- Outer Pharaonic Lapis & Gold Border -->
      <rect x="18" y="18" width="${ogW - 36}" height="${ogH - 36}" rx="12" fill="none" stroke="#1B3B5A" stroke-width="8"/>
      <rect x="30" y="30" width="${ogW - 60}" height="${ogH - 60}" rx="6" fill="none" stroke="#C9933B" stroke-width="3"/>
      <rect x="38" y="38" width="${ogW - 76}" height="${ogH - 76}" rx="4" fill="none" stroke="#7A1F18" stroke-width="1.5" opacity="0.65"/>
      <!-- Subtle glow behind center emblem -->
      <circle cx="${ogW / 2}" cy="292" r="245" fill="url(#logoHalo)"/>
    </svg>
  `);

  const ogBadgeSvg = Buffer.from(`
    <svg width="${ogW}" height="${ogH}" viewBox="0 0 ${ogW} ${ogH}" xmlns="http://www.w3.org/2000/svg">
      <!-- Outer Pharaonic Lapis & Gold Border on top of wings -->
      <rect x="18" y="18" width="${ogW - 36}" height="${ogH - 36}" rx="12" fill="none" stroke="#1B3B5A" stroke-width="8"/>
      <rect x="30" y="30" width="${ogW - 60}" height="${ogH - 60}" rx="6" fill="none" stroke="#C9933B" stroke-width="3"/>
      <!-- Crisp bottom gold-rimmed lapis pill -->
      <rect x="310" y="530" width="580" height="52" rx="26" fill="#1B3B5A" stroke="#C9933B" stroke-width="3"/>
      <text x="${ogW / 2}" y="564" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="700" fill="#F5DFB0" letter-spacing="2">ALGALAA.COM   •   01060080105</text>
    </svg>
  `);

  const ogLogo = await sharp(rawCircle).resize(456, 456, { kernel: 'lanczos3' }).png().toBuffer();

  await sharp(ogFrameSvg)
    .composite([
      { input: leftWing, left: 34, top: 35, blend: 'over' },
      { input: rightWing, left: ogW - 444, top: 35, blend: 'over' },
      { input: ogBadgeSvg, left: 0, top: 0, blend: 'over' },
      { input: ogLogo, left: Math.round((ogW - 456) / 2), top: 54, blend: 'over' },
    ])
    .jpeg({ quality: 88, progressive: true, mozjpeg: true })
    .toFile(path.join(OUT_DIR, 'og-image.jpg'));

  const files = await fs.readdir(OUT_DIR);
  console.log('Generated optimized assets:');
  for (const file of files) {
    const stat = await fs.stat(path.join(OUT_DIR, file));
    console.log(` - ${file} (${(stat.size / 1024).toFixed(1)} KB)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
