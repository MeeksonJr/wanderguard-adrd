/**
 * Pure Node.js PNG icon generator for WanderGuard-ADRD PWA
 * Uses built-in node:zlib and node:fs (zero external dependencies)
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ICONS_DIR = path.resolve(__dirname, '../public/icons');
fs.mkdirSync(ICONS_DIR, { recursive: true });

// CRC32 table for PNG chunks
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter type None
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function blendPixel(buf, idx, r, g, b, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  const inv = 1 - a;
  buf[idx] = Math.round(buf[idx] * inv + r * a);
  buf[idx + 1] = Math.round(buf[idx + 1] * inv + g * a);
  buf[idx + 2] = Math.round(buf[idx + 2] * inv + b * a);
  buf[idx + 3] = 255;
}

function drawIcon(size) {
  const buf = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;

  // Fill Midnight Slate background (#0F172A -> 15, 23, 42) with subtle radial glow
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - cx) / size;
      const dy = (y - cy) / size;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const glow = Math.max(0, 1 - dist * 2.1);
      const idx = (y * size + x) * 4;
      buf[idx] = Math.round(15 + glow * 14);
      buf[idx + 1] = Math.round(23 + glow * 32);
      buf[idx + 2] = Math.round(42 + glow * 52);
      buf[idx + 3] = 255;
    }
  }

  const ringStroke = Math.max(2, size * 0.025);
  const rings = [
    { r: size * 0.38, color: [56, 189, 248], alpha: 0.38 }, // outer #38BDF8
    { r: size * 0.27, color: [56, 189, 248], alpha: 0.72 }, // mid #38BDF8
    { r: size * 0.16, color: [34, 211, 238], alpha: 0.92 }, // inner #22D3EE
  ];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.sqrt(dx * dx + dy * dy);
      const idx = (y * size + x) * 4;

      // Subtle directional radar cone (pointing upper-right -45 deg)
      const angle = Math.atan2(dy, dx);
      const targetAngle = -Math.PI / 4;
      let diff = Math.abs(angle - targetAngle);
      if (diff > Math.PI) diff = 2 * Math.PI - diff;
      if (diff < Math.PI / 6 && d < size * 0.38 && d > size * 0.08) {
        const fade = (1 - d / (size * 0.38)) * (1 - diff / (Math.PI / 6));
        blendPixel(buf, idx, 56, 189, 248, 0.32 * fade);
      }

      // Concentric geofence rings
      for (const ring of rings) {
        const distToRing = Math.abs(d - ring.r);
        if (distToRing < ringStroke) {
          const aa = 1 - Math.max(0, (distToRing - ringStroke * 0.5) / (ringStroke * 0.5));
          blendPixel(buf, idx, ring.color[0], ring.color[1], ring.color[2], ring.alpha * aa);
        }
      }

      // Central smartwatch / patient beacon core
      const coreR = size * 0.068;
      if (d <= coreR + 1.5) {
        const aa = d <= coreR ? 1 : Math.max(0, 1 - (d - coreR) / 1.5);
        blendPixel(buf, idx, 255, 255, 255, aa);
      }

      // Small accent exit dot on outer ring along radar cone
      const ex = cx + Math.cos(targetAngle) * size * 0.38;
      const ey = cy + Math.sin(targetAngle) * size * 0.38;
      const de = Math.sqrt((x + 0.5 - ex) ** 2 + (y + 0.5 - ey) ** 2);
      const dotR = size * 0.036;
      if (de <= dotR + 1.5) {
        const aa = de <= dotR ? 1 : Math.max(0, 1 - (de - dotR) / 1.5);
        blendPixel(buf, idx, 244, 63, 94, aa); // #F43F5E exit node dot
      }
    }
  }

  return encodePNG(size, size, buf);
}

const targets = [
  { name: 'icon-192.png', size: 192 },
  { name: 'icon-512.png', size: 512 },
  { name: 'apple-touch-icon.png', size: 180 },
];

for (const t of targets) {
  const png = drawIcon(t.size);
  const outPath = path.join(ICONS_DIR, t.name);
  fs.writeFileSync(outPath, png);
  console.log(`Generated ${outPath} (${png.length} bytes)`);
}
