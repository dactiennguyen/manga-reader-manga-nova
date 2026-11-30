import { createDemoClient } from '../core/ai/demo';
import { AiError, configureAi } from '../core/ai/port';
import { t } from '../core/i18n';
import { createAiClient, testConnection } from '../data/aiClient';
import { exportProjectArchive, importProjectArchive, type ArchiveStory } from '../data/archive';
import { createArtRepo } from '../data/artRepo';
import { openDatabase } from '../data/database';
import { collectGarbage } from '../data/gc';
import { createMetaRepo } from '../data/metaRepo';
import { createRefBoardRepo } from '../data/refBoardRepo';
import { createScriptVersionRepo } from '../data/scriptVersions';
import { createStoryRepo } from '../data/storyRepo';
import { createThreadRepo } from '../data/threads';
import { removeProjectExports } from '../features/export/exportFiles';
import { DIRS, RNFS, removeFile, storeRefFile } from '../native/files';
import { AppLovinService } from '../native/AppLovinService';
import { checkForOtaUpdate } from '../native/otaUpdate';
import { SubscriptionService } from '../native/SubscriptionService';
import { configureRender } from '../render/config';
import { connectArt, exportArt, importArt, loadArt } from '../state/artStore';
import { usePage, useProjectOfPage } from '../state/hooks';
import { connectScriptHistory } from '../state/scriptHistory';
import { configureServices } from '../state/services';
import { connectActivity } from '../state/useActivity';
import { connectAiReports } from '../state/useAiReports';
import { connectArtPresets } from '../state/useArtPresets';
import { connectLessons } from '../state/useLessons';
import { connectNearbySafety } from '../state/useNearbySafety';
import { connectRefBoards, exportRefBoards, importRefBoards } from '../state/useRefBoards';
import { connectAssistant } from '../state/useAssistant';
import { connectDubClips } from '../state/useDubClips';
import { aiRoute, connectSettings, useSettings } from '../state/useSettings';
import { connectNearbyShare, dropBorrowedStories } from '../state/useNearbyShare';
import { connectPlanner } from '../state/usePlanner';
import { connectPro, usePro } from '../state/usePro';
import { connectStory, importEntities, useStory } from '../state/useStory';
import { connectStats } from '../state/useStats';
import { connectStudio } from '../state/useStudio';
import { setHapticsEnabled, toast } from '../ui';

const archiveStory: ArchiveStory = {
  data: () => useStory.getState(),
  merge: importEntities,
  exportArt,
  importArt,
  refBoards: { export: exportRefBoards, import: importRefBoards },
};

const SAMPLE_NOTE_GAP_MS = 20000;
let stopWatchingPro: (() => void) | null = null;
let sampleNotedAt = 0;

/** Sample answers must never pass for real ones, but a toast on every answer is noise. */
function noteSampleAnswer(): void {
  const now = Date.now();
  if (now - sampleNotedAt > SAMPLE_NOTE_GAP_MS) {
    sampleNotedAt = now;
    toast(t('Sample answer. Add an AI server in Profile for real ones'));
  }
}

export async function boot(): Promise<void> {
  const db = await openDatabase();
  const meta = createMetaRepo(db);
  connectSettings(meta);
  connectActivity(meta);
  connectStudio(meta);
  connectDubClips(meta);
  connectAiReports(meta);
  connectArtPresets(meta);
  connectLessons(meta);
  connectNearbySafety(meta);
  connectArt(createArtRepo(db));
  connectStory(
    createStoryRepo(db),
    () => toast(t("Couldn't save. Will retry with your next change.")),
    projectId => {
      removeProjectExports(projectId).catch(() => {});
    },
  );
  // After the stories load, so they are the baseline for what gets made from here on.
  connectStats(meta, useStory);
  connectNearbyShare(meta, path => {
    removeFile(path).catch(() => {});
  });
  dropBorrowedStories();
  connectRefBoards(
    createRefBoardRepo(db),
    {
      adopt: (path, boardId) => storeRefFile(path, boardId, true),
      remove: removeFile,
      removeBoard: boardId => removeFile(`${DIRS.refs}/${boardId}`),
    },
    () => toast(t("Couldn't save the reference board.")),
  );
  connectAssistant(createThreadRepo(db));
  connectScriptHistory(createScriptVersionRepo(db));
  const server = createAiClient(() => {
    const { aiBaseUrl, aiApiKey, aiModel } = useSettings.getState();
    return { baseUrl: aiBaseUrl, apiKey: aiApiKey, model: aiModel };
  });
  const demo = createDemoClient(noteSampleAnswer);
  // Every AI request passes here. Nothing is sent to a server the person has not allowed (guideline 5.1.2(i)).
  configureAi({
    complete: (request, signal) => {
      switch (aiRoute(useSettings.getState())) {
        case 'demo':
          return demo.complete(request, signal);
        case 'noConsent':
          return Promise.reject(new AiError('not-configured', t('Allow Manganova to send text to your AI server first, in Profile → AI server.')));
        default:
          return server.complete(request, signal);
      }
    },
  });
  configureServices({
    exportProject: (projectId, options) => exportProjectArchive(archiveStory, projectId, options),
    importProject: path => importProjectArchive(archiveStory, path),
    testAiConnection: testConnection,
  });
  configureRender({
    loadArt,
    pageSource: id => {
      const state = useStory.getState();
      const page = state.pages[id];
      const project = page ? state.projects[state.chapters[page.chapterId]?.projectId] : undefined;
      return page && project ? { page, project } : null;
    },
    usePage,
    useProjectOfPage,
    files: {
      writeBase64: (path, base64) => RNFS.writeFile(path, base64, 'base64'),
      remove: path => RNFS.unlink(path),
      ensureDir: path => RNFS.mkdir(path),
    },
    stamps: meta,
  });
  setHapticsEnabled(useSettings.getState().haptics);
  useSettings.subscribe(state => setHapticsEnabled(state.haptics));
  useStory.getState().purgeTrash();
  // After the stories and the trash: it drops plans of deleted chapters and watches pages being marked done.
  connectPlanner(meta);
  // The last known Pro status first, so a subscriber never meets the ads SDK, even offline.
  connectPro(meta);
  AppLovinService.setAdFree(() => usePro.getState().isPro);
  // Off the boot path: the store reports the real status, then again on every purchase and renewal.
  SubscriptionService.initialize(status => usePro.getState().setStatus(status));
  // Ads start when Pro ends during a session too. Replaced, not added, when boot runs again after "Try again".
  stopWatchingPro?.();
  stopWatchingPro = usePro.subscribe((state, previous) => {
    if (previous.isPro && !state.isPro) AppLovinService.initialize();
  });
  // Off the boot path, in debug too so test ads can be checked. Without AppLovin keys this does nothing.
  AppLovinService.initialize();
  if (__DEV__) {
    console.log('GC dry run', collectGarbage(db, useStory.getState(), Date.now()));
  } else {
    // Off the boot path: a newer JS bundle downloads in the background and runs from the next launch.
    checkForOtaUpdate();
  }
}
