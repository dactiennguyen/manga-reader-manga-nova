import { APP_MODE, getAppMode, setAppMode } from '../src/mode/appMode';

describe('app mode', () => {
  it('ships as Manganova and switches only from code', () => {
    expect(APP_MODE).toBe('maker');
    expect(getAppMode()).toBe('maker');
    setAppMode('reader');
    expect(getAppMode()).toBe('reader');
    setAppMode('maker');
    expect(getAppMode()).toBe('maker');
  });
});
