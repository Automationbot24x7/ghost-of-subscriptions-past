import {mkdir, readFile, writeFile, rename, open, unlink} from 'node:fs/promises';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {advance, inspect, usd} from './ledger.mjs';
import {accepts} from './fixtures.mjs';
import {readSample} from './box.mjs';

export async function fromFile(file, allowed) {
  const sample = JSON.parse(await readFile(file, 'utf8'));
  if (!accepts(sample,allowed)) throw new Error('Unknown synthetic statement');
  return sample;
}

async function atomic(path, content) {
  const scratch = path + '.tmp';
  await writeFile(scratch, content, {mode:0o600});
  await rename(scratch, path);
}

// One polling step, with a single writer per input. Reconnect to the same
// evidence on disk after restart. A failed read cannot supersede valid evidence.
export async function tick({directory, allowed, boxId, file, render, boxReader = readSample}) {
  await mkdir(directory, {recursive:true});
  const lock = join(directory, 'writer.lock');
  const lease = await open(lock, 'wx');
  const saved = join(directory, 'state.json'), page = join(directory, 'current.html');
  try {
    let prior;
    try { prior = JSON.parse(await readFile(saved, 'utf8')); }
    catch(e) { if (e.code !== 'ENOENT') throw e; }
    const snapshot = boxId !== undefined ? await boxReader(boxId, allowed) : await fromFile(file, allowed);
    const next = advance(prior, snapshot);
    const html = await render({state:next, source:boxId !== undefined ? 'Box via Sprite' : 'Local file'});
    if (!isDeepStrictEqual(next, prior)) await atomic(saved, JSON.stringify(next, null, 2));
    await atomic(page, html);
    return {report:inspect(next), changed:!isDeepStrictEqual(prior,next)};
  } catch(e) {
    await atomic(page, '<!doctype html><meta charset="utf-8"><title>Check paused</title>' +
      '<h1>Check paused</h1><p>Could not verify this statement. No draft available. Retry with a valid synthetic file.</p>');
    throw e;
  } finally {
    await lease.close();
    await unlink(lock);
  }
}

export function summary(report) {
  if (report.hold) return report.hold.asOf + ' | HOLD | Changed evidence: ' +
    report.hold.issues.map(i=>i.id).join(', ') + ' | Last verified ' + report.asOf + ' | no draft';
  const actions = report.plans.map(p=>p.name + ' ' + p.action).join(' / ');
  return [report.asOf, report.count + ' rows', usd(report.gross) + ' after cancellation',
    usd(report.returned) + ' refunded', usd(report.open) + ' open', actions].join(' | ');
}
