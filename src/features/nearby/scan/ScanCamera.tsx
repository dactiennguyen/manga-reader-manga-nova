import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet } from 'react-native';
import {
  Camera,
  VisionCamera,
  getCameraDevice,
  isScannedCode,
  useObjectOutput,
  type CameraDevice,
  type CameraRef,
  type ScannedObject,
  type ScannedObjectType,
} from 'react-native-vision-camera';

import { readQrFromNativeImage } from '../../../native/qrImage';

type Props = { device: CameraDevice; active: boolean; onCode: (text: string) => void };

/**
 * The back camera: undefined while the cameras are being listed, null when the phone has none (an iOS
 * Simulator, a tablet without one), so the screen can offer a photo instead of waiting forever.
 */
export function useBackCamera(): CameraDevice | null | undefined {
  const [device, setDevice] = useState<CameraDevice | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    let remove: (() => void) | undefined;
    VisionCamera.createDeviceFactory()
      .then(factory => {
        if (!alive) {
          return;
        }
        const pick = () => setDevice(getCameraDevice(factory, 'back') ?? factory.cameraDevices[0] ?? null);
        pick();
        const listener = factory.addOnCameraDevicesChangedListener(pick);
        remove = () => listener.remove();
      })
      .catch(() => alive && setDevice(null));
    return () => {
      alive = false;
      remove?.();
    };
  }, []);
  return device;
}

const QR_TYPES: ScannedObjectType[] = ['qr'];

/** iOS reads codes with the system's own detector (AVFoundation metadata output). */
function IosScanCamera({ device, active, onCode }: Props) {
  const onObjectsScanned = useCallback(
    (objects: ScannedObject[]) => {
      const code = objects.find(isScannedCode);
      if (code?.value) {
        onCode(code.value);
      }
    },
    [onCode],
  );
  const output = useObjectOutput({ types: QR_TYPES, onObjectsScanned });
  return <Camera style={StyleSheet.absoluteFill} device={device} isActive={active} outputs={[output]} />;
}

/** How often Android reads the preview for a code: quick enough to feel live, light on the JS thread. */
const SNAPSHOT_EVERY_MS = 600;

/**
 * Android has no system QR detector without Google's ML Kit, which would bring in Google Play services and
 * its diagnostics upload. So it reads a small snapshot of the preview a few times a second and decodes it
 * with jsQR, in JS, on the phone: no shutter sound, no network, no extra SDK.
 */
function AndroidScanCamera({ device, active, onCode }: Props) {
  const camera = useRef<CameraRef>(null);
  const onCodeRef = useRef(onCode);
  useEffect(() => {
    onCodeRef.current = onCode;
  }, [onCode]);
  useEffect(() => {
    if (!active) {
      return;
    }
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      try {
        // Throws until the preview shows its first frame; the next tick tries again.
        const snapshot = await camera.current?.takeSnapshot();
        const text = snapshot ? await readQrFromNativeImage(snapshot) : null;
        if (alive && text) {
          onCodeRef.current(text);
        }
      } catch {
        // A frame that could not be read: wait for the next one.
      }
      if (alive) {
        timer = setTimeout(tick, SNAPSHOT_EVERY_MS);
      }
    };
    timer = setTimeout(tick, SNAPSHOT_EVERY_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [active]);
  // A TextureView preview: its snapshot is a plain copy of the texture, and it clips to the rounded finder.
  return <Camera ref={camera} style={StyleSheet.absoluteFill} device={device} isActive={active} implementationMode="compatible" />;
}

/** The live camera with a QR reader attached. Calls `onCode` for every code it sees; the caller debounces. */
export const ScanCamera = Platform.OS === 'android' ? AndroidScanCamera : IosScanCamera;
