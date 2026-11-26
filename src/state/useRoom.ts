/**
 * The room on this phone: host or join a Play-together room, send and receive messages and blobs.
 * All the logic is in src/core/nearby/room.ts; this file only plugs in the phone's real network.
 * Tests use createLoopbackPhones (src/core/nearby/loopback.ts) to get several phones in one process.
 */
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';

import { parseRoomLink, roomLink } from '../core/nearby/link';
import { roomStateCreator, type RoomStoreState } from '../core/nearby/room';
import type { NearbyRoom } from '../core/nearby/types';
import { nativeDiscovery, nativeNetwork } from '../native/nearby';
import { useNearbySafety } from './useNearbySafety';
import { nearbyRulesAccepted } from './useSettings';

export type { RoomStatus, RoomStoreState } from '../core/nearby/room';
export { parseRoomLink, roomLink };

export const useRoom = create<RoomStoreState>()(
  roomStateCreator({
    network: nativeNetwork,
    discovery: nativeDiscovery,
    safety: {
      key: () => useNearbySafety.getState().key,
      blocked: key => useNearbySafety.getState().isBlocked(key),
      rulesAccepted: nearbyRulesAccepted,
    },
  }),
);

/**
 * Rooms announced on this Wi-Fi, watched while the calling screen is mounted. Code-only rooms have no token.
 * `denied` when the system refuses the local network (iOS Local Network, Android 17 ACCESS_LOCAL_NETWORK):
 * then nothing can be found until it is turned on in Settings, so the search starts again on return.
 */
export function useNearbyRooms(): { rooms: NearbyRoom[]; denied: boolean } {
  const [rooms, setRooms] = useState<NearbyRoom[]>([]);
  const [denied, setDenied] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const browse = useRoom(state => state.browse);
  useEffect(() => browse(setRooms, access => setDenied(access === 'denied')), [browse, attempt]);
  useEffect(() => {
    if (!denied) {
      return;
    }
    const subscription = AppState.addEventListener('change', next => next === 'active' && setAttempt(n => n + 1));
    return () => subscription.remove();
  }, [denied]);
  return { rooms, denied };
}

/** This phone's Wi-Fi address, for reading a typed room code (it supplies the first half of the host's). */
export function localWifiAddress(): Promise<string | null> {
  return nativeNetwork.localIPv4();
}
