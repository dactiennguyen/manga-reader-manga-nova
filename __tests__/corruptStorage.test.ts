import { createMetaRepo } from '../src/data/metaRepo';
import { migrate } from '../src/data/migrations';
import { createStoryRepo } from '../src/data/storyRepo';
import { DEFAULT_SETTINGS, connectSettings, parseStoredSettings, useSettings } from '../src/state/useSettings';
import { createNodeDb } from './helpers/nodeDb';

/** Damaged data on disk must never keep the app from opening: boot reads both of these. */
describe('damaged data at launch', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => {
    warn.mockRestore();
    connectSettings(null);
  });

  it('opens with the default settings when the saved ones are not JSON', () => {
    const db = createNodeDb();
    migrate(db);
    const meta = createMetaRepo(db);
    meta.set('settings', '{"penName": "Mai", "onboar');
    expect(() => connectSettings(meta)).not.toThrow();
    expect(useSettings.getState().penName).toBe(DEFAULT_SETTINGS.penName);
    expect(useSettings.getState().onboarded).toBe(DEFAULT_SETTINGS.onboarded);
    // The next change saves good settings over the damaged ones.
    useSettings.getState().set({ penName: 'Mai' });
    expect(JSON.parse(meta.get('settings') ?? '{}').penName).toBe('Mai');
  });

  it('keeps settings that read fine', () => {
    const db = createNodeDb();
    migrate(db);
    const meta = createMetaRepo(db);
    meta.set('settings', JSON.stringify({ penName: 'Mai', onboarded: true }));
    connectSettings(meta);
    expect(useSettings.getState().penName).toBe('Mai');
    expect(useSettings.getState().onboarded).toBe(true);
  });

  it('ignores saved settings that are JSON but not an object', () => {
    expect(parseStoredSettings('null')).toBeNull();
    expect(parseStoredSettings('[1,2]')).toBeNull();
    expect(parseStoredSettings('"text"')).toBeNull();
    expect(parseStoredSettings('')).toBeNull();
    expect(parseStoredSettings(undefined)).toBeNull();
    expect(parseStoredSettings('{"haptics":false}')).toEqual({ haptics: false });
  });

  it('skips a story row that cannot be read and loads the rest', () => {
    const db = createNodeDb();
    migrate(db);
    const repo = createStoryRepo(db, () => 1);
    repo.apply([
      { table: 'projects', id: 'good', before: null, after: { id: 'good', title: 'Kept' } },
      { table: 'projects', id: 'bad', before: null, after: { id: 'bad', title: 'Damaged' } },
      { table: 'projects', id: 'odd', before: null, after: { id: 'odd', title: 'Not an object' } },
    ]);
    db.run('UPDATE projects SET doc = ? WHERE id = ?', ['{"id":"bad","tit', 'bad']);
    db.run('UPDATE projects SET doc = ? WHERE id = ?', ['42', 'odd']);

    let data: ReturnType<typeof repo.loadAll> | undefined;
    expect(() => {
      data = repo.loadAll();
    }).not.toThrow();
    expect(Object.keys(data?.projects ?? {})).toEqual(['good']);
    expect((data?.projects.good as unknown as { title: string }).title).toBe('Kept');
    // The damaged rows stay on disk as they were.
    expect(db.query('SELECT doc FROM projects WHERE id = ?', ['bad'])[0]?.doc).toBe('{"id":"bad","tit');
  });
});
