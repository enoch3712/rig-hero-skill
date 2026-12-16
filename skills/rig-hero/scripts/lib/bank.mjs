import { readFileSync, renameSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { check, entries, list, name, oneOf, publish, read, sha256, write } from './core.mjs';
import { alphaRange, cropRect, encodePng, fileFormat, inspect, pixels } from './media.mjs';

export const ROLES = ['style', 'identity', 'pose', 'palette', 'part', 'outfit', 'expression', 'prop', 'weapon', 'composition', 'motion'];
export const RIGHTS = ['review-only', 'owned', 'licensed'];

export function addReference(ws, id, file, options) {
  name(id);
  const role = oneOf(options.role, ROLES, 'Reference role');
  const rights = oneOf(options.rights ?? 'review-only', RIGHTS, 'Rights');
  const tags = list(options.tags);
  const original = inspect(file);
  check((original.type === 'video') === (role === 'motion'), 'Videos use the motion role. All other roles take still images.');
  const crop = cropRect(options.crop, original);
  check(!crop || original.type === 'image', 'Add a still crop or a complete motion clip.');
  check(!existsSync(ws.path('archive', id)), 'This id is archived. Restore it or choose a new id.');
  return publish(ws.path('references', id), stage => {
    const ext = crop ? 'png' : original.ext;
    const dest = join(stage, 'media.' + ext);
    const frame = pixels(file, original, { crop, side: original.type === 'video' ? 96 : undefined });
    check(alphaRange(frame).max > 0, 'This reference has no visible pixels.');
    write(dest, crop ? encodePng(frame, crop[2], crop[3]) : readFileSync(file));
    const media = inspect(dest);
    check(crop || original.sha256 === media.sha256, 'Source changed during import. Try again.');
    const record = {
      schema: 1, id, role, tags, rights, source: options.source ?? null, note: options.note ?? null,
      added: new Date().toISOString(), originalSha256: original.sha256, crop, media,
    };
    write(join(stage, 'record.json'), record);
    return record;
  });
}

// Never use a path from bank metadata as a source to send to a provider.
export function reference(ws, id, { verify = true, archive = false } = {}) {
  const base = archive ? 'archive' : 'references';
  const record = read(ws.path(base, name(id), 'record.json'));
  check(record.schema === 1 && record.id === id, 'Invalid reference record for ' + id);
  oneOf(record.role, ROLES, 'Role');
  oneOf(record.rights, RIGHTS, 'Rights');
  const ext = oneOf(record.media?.ext, ['png', 'jpg', 'webp', 'mp4', 'mov', 'webm'], 'Media extension');
  const file = ws.path(base, id, 'media.' + ext);
  if (verify) {
    check(fileFormat(file) === ext && sha256(readFileSync(file)) === record.media.sha256,
      'Reference ' + id + ' changed. Recover the original or add a new id.');
  }
  return { ...record, file };
}

export function records(ws, options = {}, verify = false) {
  return entries(ws.path('references')).map(id => reference(ws, id, { verify }))
    .filter(r => (!options.role || r.role === options.role) && (!options.tag || r.tags.includes(options.tag)));
}

export function archiveReference(ws, id, restore) {
  reference(ws, id, { archive: restore });
  const from = restore ? 'archive' : 'references';
  const to = restore ? 'references' : 'archive';
  mkdirSync(ws.path(to), { recursive: true, mode: 0o700 });
  check(!existsSync(ws.path(to, id)), 'Target already exists.');
  renameSync(ws.path(from, id), ws.path(to, id));
  return { id, archived: !restore };
}
