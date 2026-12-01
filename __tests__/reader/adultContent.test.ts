import { ADULT_HOSTS, BUILTIN_ADDONS } from '../../src/reader/addons/builtin.generated';
import { isAdultGenre } from '../../src/reader/sources/adult';
import { catalogSources, isAdultSite } from '../../src/reader/sources/catalog';
import { useSources } from '../../src/reader/store/useSources';

describe('Manganova không có nội dung 18+', () => {
  test('bản build không chứa trang 18+ nào', () => {
    for (const addon of BUILTIN_ADDONS) {
      for (const site of Object.values(addon.info.siteInfo ?? {})) {
        expect(site.nsfw).toBeFalsy();
      }
    }
    expect(catalogSources().some(s => s.nsfw)).toBe(false);
    expect(ADULT_HOSTS).toEqual(expect.arrayContaining(['hentaicb.fit', 'manga18fx.com']));
  });

  test('nhận ra trang 18+ đã bị bỏ', () => {
    expect(isAdultSite('manga18fx.com')).toBe(true);
    expect(isAdultSite('www.manga18fx.com')).toBe(true);
    expect(isAdultSite('mangadex.org')).toBe(false);
  });

  test('không thêm được nguồn 18+', () => {
    const before = useSources.getState().sources.length;
    useSources.getState().addSource({
      id: 'x.test',
      engine: 'madara',
      name: 'X',
      baseUrl: 'https://x.test',
      content: 'manga',
      lang: 'en',
      nsfw: true,
      enabled: true,
      addedAt: 1,
    });
    expect(useSources.getState().sources).toHaveLength(before);
  });

  test('lọc thể loại 18+', () => {
    for (const name of ['Adult', 'Hentai', 'Smut', 'Mature', 'Ecchi']) {
      expect(isAdultGenre({ id: name.toLowerCase(), name })).toBe(true);
    }
    for (const name of ['Action', 'Romance', 'Yuri', 'Shoujo']) {
      expect(isAdultGenre({ id: name.toLowerCase(), name })).toBe(false);
    }
  });
});
