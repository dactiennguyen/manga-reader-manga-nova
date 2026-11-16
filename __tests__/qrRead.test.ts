import { friendLink } from '../src/core/nearby/friendLink';
import { roomLink } from '../src/core/nearby/link';
import { qrMatrix } from '../src/core/nearby/qr';
import { QR_IMAGE_MAX_SIDE, classifyScan, qrImageScale, readQrPixels, toRgba } from '../src/core/nearby/qrRead';

/** Draws a QR code the way a phone screen shows it: `scale` pixels per square and a quiet zone. */
function render(text: string, { scale = 6, quiet = 4, inverted = false } = {}) {
  const matrix = qrMatrix(text);
  const side = (matrix.size + quiet * 2) * scale;
  const rgba = new Uint8ClampedArray(side * side * 4);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const row = Math.floor(y / scale) - quiet;
      const col = Math.floor(x / scale) - quiet;
      const inside = row >= 0 && col >= 0 && row < matrix.size && col < matrix.size;
      const dark = inside && matrix.dark(row, col);
      const value = dark !== inverted ? 20 : 240;
      const at = (y * side + x) * 4;
      rgba[at] = value;
      rgba[at + 1] = value;
      rgba[at + 2] = value;
      rgba[at + 3] = 255;
    }
  }
  return { rgba, side };
}

const room = roomLink({ host: '192.168.1.20', port: 40123, token: 'beef', name: 'Club night' });
const friend = friendLink({ id: 'abc123def456', name: 'Sakura 桜', stories: ['Tôi là mèo'] });

describe('reading a QR code from pixels', () => {
  it('reads a room link drawn dark on light', () => {
    const { rgba, side } = render(room);
    expect(readQrPixels(rgba, side, side)).toBe(room);
  });

  it('reads a friend card drawn light on dark, like a dark-theme screenshot', () => {
    const { rgba, side } = render(friend, { inverted: true });
    expect(readQrPixels(rgba, side, side)).toBe(friend);
  });

  it('accepts a plain Uint8Array, as Skia returns it', () => {
    const { rgba, side } = render(room);
    expect(readQrPixels(new Uint8Array(rgba.buffer), side, side)).toBe(room);
  });

  it('finds nothing in a blank image or a buffer of the wrong size', () => {
    const blank = new Uint8ClampedArray(100 * 100 * 4).fill(255);
    expect(readQrPixels(blank, 100, 100)).toBeNull();
    expect(readQrPixels(blank, 200, 200)).toBeNull();
    expect(readQrPixels(blank, 0, 0)).toBeNull();
  });
});

describe('what a scanned code is', () => {
  it('tells a room link from a friend card', () => {
    expect(classifyScan(` ${room}\n`)).toEqual({ kind: 'room', url: room });
    expect(classifyScan(friend)).toEqual({ kind: 'friend', url: friend });
  });

  it('treats anything else as other, including broken links of ours', () => {
    expect(classifyScan('https://example.com')).toEqual({ kind: 'other', text: 'https://example.com' });
    expect(classifyScan('manganova://join?h=1.2.3.4').kind).toBe('other');
    expect(classifyScan('manganova://friend?d=***').kind).toBe('other');
  });
});

describe('scaling a photo before reading', () => {
  it('shrinks only photos larger than the limit, keeping the shape', () => {
    expect(qrImageScale(800, 600)).toBe(1);
    expect(qrImageScale(4000, 3000)).toBeCloseTo(QR_IMAGE_MAX_SIDE / 4000);
    expect(qrImageScale(1000, QR_IMAGE_MAX_SIDE * 2)).toBe(0.5);
  });
});

/** Reorders RGBA pixels into another byte order, as a native image might hand them over. */
function reorder(rgba: Uint8ClampedArray, order: string): Uint8Array {
  const size = order.length;
  const out = new Uint8Array((rgba.length / 4) * size);
  for (let i = 0, o = 0; i < rgba.length; i += 4, o += size) {
    for (let c = 0; c < size; c++) {
      const channel = order[c];
      out[o + c] = channel === 'R' ? rgba[i] : channel === 'G' ? rgba[i + 1] : channel === 'B' ? rgba[i + 2] : 255;
    }
  }
  return out;
}

describe('a camera preview snapshot (Android)', () => {
  it.each(['RGBA', 'BGRA', 'ARGB', 'ABGR', 'RGB', 'BGR'])('reads a code from %s pixels', order => {
    const { rgba, side } = render(room);
    const pixels = toRgba(reorder(rgba, order), side, side, order);
    expect(pixels).not.toBeNull();
    expect(readQrPixels(pixels!, side, side)).toBe(room);
  });

  it('puts the channels in RGBA order and makes every pixel opaque', () => {
    expect(Array.from(toRgba(new Uint8Array([3, 2, 1, 0]), 1, 1, 'BGRA')!)).toEqual([1, 2, 3, 255]);
    expect(Array.from(toRgba(new Uint8Array([0, 1, 2, 3]), 1, 1, 'ARGB')!)).toEqual([1, 2, 3, 255]);
    expect(Array.from(toRgba(new Uint8Array([1, 2, 3]), 1, 1, 'RGB')!)).toEqual([1, 2, 3, 255]);
  });

  it('refuses an unknown byte order or a buffer too short for its size', () => {
    expect(toRgba(new Uint8Array(16), 2, 2, 'unknown')).toBeNull();
    expect(toRgba(new Uint8Array(15), 2, 2, 'RGBA')).toBeNull();
    expect(toRgba(new Uint8Array(16), 0, 2, 'RGBA')).toBeNull();
  });
});
