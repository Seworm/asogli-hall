import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "icons");

const GREEN = [0x17, 0x3f, 0x35];
const GREEN_DEEP = [0x0d, 0x2a, 0x23];
const GOLD = [0xc8, 0xa9, 0x51];
const WHITE = [0xff, 0xff, 0xff];

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/**
 * Draws the Asogli Hall mark: a hall block on a green field with a gold roof.
 */
function drawIcon(size, paddingRatio) {
  const rgba = Buffer.alloc(size * size * 4);

  const pad = size * paddingRatio;
  const inner = size - pad * 2;
  const radius = inner * 0.16;

  const inRounded = (x, y, left, top, w, h, r) => {
    if (x < left || y < top || x > left + w || y > top + h) return false;
    const cx = Math.min(Math.max(x, left + r), left + w - r);
    const cy = Math.min(Math.max(y, top + r), top + h - r);
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
  };

  const bodyLeft = pad + inner * 0.2;
  const bodyTop = pad + inner * 0.34;
  const bodyW = inner * 0.6;
  const bodyH = inner * 0.46;
  const bodyR = inner * 0.03;

  const roofPeakY = pad + inner * 0.12;
  const roofHalf = inner * 0.36;
  const roofBaseY = pad + inner * 0.33;
  const roofCx = size / 2;

  const doorW = inner * 0.16;
  const doorH = inner * 0.24;
  const doorLeft = size / 2 - doorW / 2;
  const doorTop = bodyTop + bodyH - doorH;

  const winSize = inner * 0.1;
  const winY = bodyTop + inner * 0.1;
  const winLeft = bodyLeft + inner * 0.11;
  const winGap = inner * 0.18;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = (y * size + x) * 4;

      let colour = null;
      let alpha = 0;

      if (inRounded(x, y, pad, pad, inner, inner, radius)) {
        const t = (x - pad + y - pad) / (inner * 2);
        colour = [
          Math.round(GREEN_DEEP[0] + (GREEN[0] - GREEN_DEEP[0]) * t),
          Math.round(GREEN_DEEP[1] + (GREEN[1] - GREEN_DEEP[1]) * t),
          Math.round(GREEN_DEEP[2] + (GREEN[2] - GREEN_DEEP[2]) * t),
        ];
        alpha = 255;
      }

      const inRoof =
        y >= roofPeakY &&
        y <= roofBaseY &&
        Math.abs(x - roofCx) <= ((y - roofPeakY) / (roofBaseY - roofPeakY)) * roofHalf;
      if (inRoof) {
        colour = GOLD;
        alpha = 255;
      }

      if (
        inRounded(x, y, bodyLeft, bodyTop, bodyW, bodyH, bodyR)
      ) {
        colour = WHITE;
        alpha = 255;
      }

      if (x >= winLeft && x <= winLeft + winSize && y >= winY && y <= winY + winSize) {
        colour = GREEN;
        alpha = 255;
      }
      if (x >= winLeft + winGap && x <= winLeft + winGap + winSize && y >= winY && y <= winY + winSize) {
        colour = GREEN;
        alpha = 255;
      }

      if (x >= doorLeft && x <= doorLeft + doorW && y >= doorTop && y <= bodyTop + bodyH) {
        colour = GOLD;
        alpha = 255;
      }

      rgba[i] = colour ? colour[0] : 0;
      rgba[i + 1] = colour ? colour[1] : 0;
      rgba[i + 2] = colour ? colour[2] : 0;
      rgba[i + 3] = alpha;
    }
  }

  return encodePng(size, size, rgba);
}

mkdirSync(OUT, { recursive: true });

const targets = [
  ["icon-192.png", 192, 0.06],
  ["icon-512.png", 512, 0.06],
  ["icon-maskable-512.png", 512, 0.16],
  ["apple-touch-icon.png", 180, 0.1],
  ["favicon-32.png", 32, 0.02],
];

for (const [name, size, pad] of targets) {
  writeFileSync(join(OUT, name), drawIcon(size, pad));
  console.log(`wrote public/icons/${name} (${size}x${size})`);
}
