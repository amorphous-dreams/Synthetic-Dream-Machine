import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/** The projection ward: a TS file reaches a live island only as a module tiddler the packed plugin lists. */
const PLUGIN = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugins', 'lares-lararium.json');
const TITLE = 'lar:///ha.ka.ba/lararium/tw5/modules/course-leaving';

describe('the course-leave act rides the lararium plugin', () => {
  it('lists the course-leaving module, as a library carrying both the act and the selector', () => {
    const plugin = JSON.parse(readFileSync(PLUGIN, 'utf8')) as { text?: string };
    const tiddlers = (JSON.parse(plugin.text ?? '{}') as { tiddlers?: Record<string, { 'module-type'?: string; text?: string }> }).tiddlers ?? {};
    const mod = tiddlers[TITLE];
    expect(mod, `${TITLE} must stand in the packed plugin`).toBeDefined();
    expect(mod!['module-type']).toBe('library');
    expect(mod!.text).toContain('leaveCourse');
    expect(mod!.text).toContain('selectCourseItem');
  });
});
