/**
 * Reads the QR code in a picked photo, such as a screenshot of a friend's room code, or in a snapshot of
 * the live camera preview (Android). Skia or the native image hands back pixels; the decoding of the code
 * itself is pure JS (core/nearby/qrRead.ts), so nothing leaves the phone and no Google SDK is involved.
 */
import { AlphaType, ColorType, Skia } from '@shopify/react-native-skia';
import * as RNFS from '@dr.pogodin/react-native-fs';
import { types } from '@react-native-documents/picker';
import type { Image } from 'react-native-nitro-image';

import { qrImageScale, readQrPixels, toRgba } from '../core/nearby/qrRead';
import { pickToCache } from './files';

/** The QR text in the image at `path`, or null when there is none or the image cannot be read. */
export async function readQrFromImage(path: string): Promise<string | null> {
  const image = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBase64(await RNFS.readFile(path, 'base64')));
  if (!image) {
    return null;
  }
  const scale = qrImageScale(image.width(), image.height());
  const width = Math.max(1, Math.round(image.width() * scale));
  const height = Math.max(1, Math.round(image.height() * scale));
  // Drawn onto a white surface: a transparent PNG would otherwise read as black around the code.
  const surface = Skia.Surface.Make(width, height);
  if (!surface) {
    return null;
  }
  const canvas = surface.getCanvas();
  canvas.clear(Skia.Color('white'));
  canvas.drawImageRect(image, Skia.XYWHRect(0, 0, image.width(), image.height()), Skia.XYWHRect(0, 0, width, height), Skia.Paint());
  surface.flush();
  const pixels = surface.makeImageSnapshot().readPixels(0, 0, { width, height, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Unpremul });
  return pixels instanceof Uint8Array ? readQrPixels(pixels, width, height) : null;
}

/** A camera preview snapshot is scaled down to this before reading: enough for a code that fills the finder. */
const SNAPSHOT_MAX_SIDE = 640;

/**
 * The QR text in a native image, such as a snapshot of the camera preview, or null. The image and the
 * scaled copy are released here, since a snapshot arrives every few hundred milliseconds.
 */
export async function readQrFromNativeImage(image: Image): Promise<string | null> {
  const side = Math.max(image.width, image.height);
  const scale = side > SNAPSHOT_MAX_SIDE ? SNAPSHOT_MAX_SIDE / side : 1;
  const small = scale < 1 ? await image.resizeAsync(Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale))) : image;
  try {
    const raw = await small.toRawPixelDataAsync();
    const rgba = toRgba(new Uint8Array(raw.buffer), raw.width, raw.height, raw.pixelFormat);
    return rgba ? readQrPixels(rgba, raw.width, raw.height) : null;
  } finally {
    if (small !== image) {
      small.dispose();
    }
    image.dispose();
  }
}

/**
 * Lets the user pick a photo and reads its QR code. `undefined` when they cancelled, null when the photo
 * has no code that can be read.
 */
export async function pickQrImage(): Promise<string | null | undefined> {
  const picked = await pickToCache(types.images);
  if (!picked) {
    return undefined;
  }
  try {
    return await readQrFromImage(picked.path);
  } catch {
    return null;
  } finally {
    RNFS.unlink(picked.path).catch(() => undefined);
  }
}
