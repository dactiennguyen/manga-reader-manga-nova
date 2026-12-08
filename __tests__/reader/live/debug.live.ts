import { getEngine } from '../../../src/reader/sources';
import { catalogSources } from '../../../src/reader/sources/catalog';

/** DEBUG=host npm run test:live -- debug: prints the list URL and what the engine read. */
const target = process.env.DEBUG;
(target ? test : test.skip)('debug one site', async () => {
  for (const id of target!.split(',')) {
    const src = catalogSources().find(s => s.id === id)!;
    const engine = getEngine(src.engine);
    process.stdout.write(`\n${id} base=${src.baseUrl} options=${JSON.stringify(src.options)}\n`);
    try {
      const list = await engine.list(src, 'latest', 1);
      process.stdout.write(`list ${list.items.length} ${list.items[0]?.url ?? ''}\n`);
      if (list.items[0]) {
        const d = await engine.detail(src, list.items[0].url);
        process.stdout.write(`detail title=${d.title} chapters=${d.chapters.length} first=${d.chapters[0]?.url}\n`);
        if (d.chapters[0]) {
          const ch = await engine.chapter(src, d.chapters[0].url);
          process.stdout.write(`chapter ${ch.kind} ${ch.kind === 'images' ? ch.pages[0]?.uri : ''}\n`);
        }
      }
    } catch (e) {
      process.stdout.write(`error ${(e as Error).message} ${(e as { url?: string }).url ?? ''}\n`);
    }
  }
});
