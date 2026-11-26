import type { NavigationContainerRefWithCurrent } from '@react-navigation/native';

import { t } from '../../core/i18n';
import { parseRoomLink } from '../../core/nearby/link';
import type { RoomAddress } from '../../core/nearby/types';
import type { RootStackParamList } from '../../state/navigation';
import { receiveFriendLink } from '../../state/useNearbyShare';
import { useRoom } from '../../state/useRoom';
import { nearbyRulesAccepted, useSettings } from '../../state/useSettings';
import { confirm, toast } from '../../ui';
import { afterNearbyRules } from './safety/NearbyRules';

type Ref = NavigationContainerRefWithCurrent<RootStackParamList>;

/** A link can arrive while the app is still starting: wait a little for the navigator. */
export function whenReady(ref: Ref, run: () => void, triesLeft = 50) {
  if (ref.isReady()) {
    run();
  } else if (triesLeft > 0) {
    setTimeout(() => whenReady(ref, run, triesLeft - 1), 100);
  }
}

async function joinFromLink(ref: Ref, address: RoomAddress) {
  const state = useRoom.getState();
  const current = state.address;
  const inRoom = state.status === 'hosting' || state.status === 'joined';
  if (inRoom && current?.host === address.host && current.port === address.port) {
    whenReady(ref, () => ref.navigate('Room'));
    return;
  }
  if (inRoom && !(await confirm(t('Join another room?'), t('You will leave {room}.', { room: state.room?.name ?? '' }), { confirmText: t('Join') }))) {
    return;
  }
  const name = useSettings.getState().penName.trim() || t('Mangaka');
  try {
    await useRoom.getState().joinRoom(address, name);
    whenReady(ref, () => {
      if (useRoom.getState().room?.activity === 'lobby') {
        ref.navigate('Room');
      }
    });
  } catch {
    const error = useRoom.getState().error;
    if (error) {
      toast(error);
    }
    whenReady(ref, () => ref.navigate('Nearby'));
  }
}

/** Onboarding resets the navigator to Home right after it marks itself done: a waiting link runs after that. */
const AFTER_ONBOARDING_MS = 500;
let pendingLink: string | null = null;
let stopWaiting: (() => void) | null = null;

/** Keeps the latest link opened during onboarding and runs it once onboarding is finished. */
function afterOnboarding(url: string, ref: Ref) {
  pendingLink = url;
  if (stopWaiting) {
    return;
  }
  stopWaiting = useSettings.subscribe(state => {
    if (!state.onboarded) {
      return;
    }
    stopWaiting?.();
    stopWaiting = null;
    const link = pendingLink;
    pendingLink = null;
    if (link) {
      setTimeout(() => handleNearbyLink(link, ref), AFTER_ONBOARDING_MS);
    }
  });
}

/**
 * `manganova://join?...` joins the room (from a room QR code scanned with the camera) and
 * `manganova://friend?...` opens the friend's mangaka card. False for anything else, such as a file.
 * Before onboarding is finished the link waits, and runs once it is.
 */
export function handleNearbyLink(url: string | null | undefined, ref: Ref): boolean {
  if (!url || !/^manganova:/i.test(url)) {
    return false;
  }
  // Like the widget link: nothing opens over the welcome screens. The link waits for them instead.
  if (!useSettings.getState().onboarded) {
    afterOnboarding(url, ref);
    return true;
  }
  const address = parseRoomLink(url);
  if (address) {
    // A scanned QR code skips the hub, not the rules: without them the hub shows them first, then joins.
    const accepted = nearbyRulesAccepted();
    afterNearbyRules(() => joinFromLink(ref, address), accepted);
    if (!accepted) {
      whenReady(ref, () => ref.navigate('Nearby'));
    }
    return true;
  }
  if (receiveFriendLink(url)) {
    whenReady(ref, () => ref.navigate('MangakaCard'));
    return true;
  }
  toast(t("This link can't be opened."));
  return true;
}
