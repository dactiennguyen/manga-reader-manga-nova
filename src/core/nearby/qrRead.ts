/**
 * Reading a QR code inside the app, so joining a room or adding a friend does not depend on the phone's
 * camera app (several Android camera apps do not open `manganova://` links). The live camera reports the
 * text it found; a picked photo goes through `readQrPixels`, which runs the pure JS jsQR decoder.
 */
import jsQR from 'jsqr';

import { parseFriendLink } from './friendLink';
import { parseRoomLink } from './link';

export type ScannedCode = { kind: 'room' | 'friend'; url: string } | { kind: 'other'; text: string };

/** What a scanned text is. Links are matched case-insensitively, since some QR apps upper-case them. */
export function classifyScan(text: string): ScannedCode {
  const url = text.trim();
  if (parseRoomLink(url)) {
    return { kind: 'room', url };
  }
  if (parseFriendLink(url)) {
    return { kind: 'friend', url };
  }
  return { kind: 'other', text: url };
}

/** Photos larger than this on their longest side are scaled down first: jsQR's time grows with the pixels. */
export const QR_IMAGE_MAX_SIDE = 1200;

/** The scale that fits an image inside QR_IMAGE_MAX_SIDE, never enlarging. */
export function qrImageScale(width: number, height: number): number {
  const side = Math.max(width, height);
  return side > QR_IMAGE_MAX_SIDE ? QR_IMAGE_MAX_SIDE / side : 1;
}

/**
 * The text of the QR code in RGBA pixels, or null. Tries dark-on-light first and then light-on-dark, so a
 * screenshot of the app's dark theme also reads.
 */
export function readQrPixels(rgba: Uint8Array | Uint8ClampedArray, width: number, height: number): string | null {
  if (width <= 0 || height <= 0 || rgba.length < width * height * 4) {
    return null;
  }
  const pixels = rgba instanceof Uint8ClampedArray ? rgba : new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, width * height * 4);
  const found = jsQR(pixels, width, height, { inversionAttempts: 'attemptBoth' });
  return found?.data ? found.data : null;
}

/** Where red, green and blue sit in each pixel, by the byte order a native image reports. */
const CHANNELS: Record<string, { size: number; r: number; g: number; b: number }> = {
  RGBA: { size: 4, r: 0, g: 1, b: 2 },
  RGBX: { size: 4, r: 0, g: 1, b: 2 },
  BGRA: { size: 4, r: 2, g: 1, b: 0 },
  BGRX: { size: 4, r: 2, g: 1, b: 0 },
  ARGB: { size: 4, r: 1, g: 2, b: 3 },
  XRGB: { size: 4, r: 1, g: 2, b: 3 },
  ABGR: { size: 4, r: 3, g: 2, b: 1 },
  XBGR: { size: 4, r: 3, g: 2, b: 1 },
  RGB: { size: 3, r: 0, g: 1, b: 2 },
  BGR: { size: 3, r: 2, g: 1, b: 0 },
};

/**
 * Raw pixels in any common byte order, as the opaque RGBA that jsQR reads. Null for an order it does not
 * know or a buffer too short for the size. RGBA comes back as it is, without a copy.
 */
export function toRgba(pixels: Uint8Array, width: number, height: number, format: string): Uint8Array | null {
  const layout = CHANNELS[format];
  const count = width * height;
  if (!layout || width <= 0 || height <= 0 || pixels.length < count * layout.size) {
    return null;
  }
  if (format === 'RGBA' || format === 'RGBX') {
    return pixels;
  }
  const out = new Uint8Array(count * 4);
  for (let i = 0, from = 0, to = 0; i < count; i++, from += layout.size, to += 4) {
    out[to] = pixels[from + layout.r];
    out[to + 1] = pixels[from + layout.g];
    out[to + 2] = pixels[from + layout.b];
    out[to + 3] = 255;
  }
  return out;
}
