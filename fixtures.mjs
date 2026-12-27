import {readFile} from 'node:fs/promises';

export async function fixtures() {
  const file = new URL('case.json', import.meta.url);
  const {currency, plans, entries, cutoffs, challenge} = JSON.parse(await readFile(file, 'utf8'));
  const snapshots = cutoffs.map(asOf => ({asOf, currency, plans,
    entries: entries.filter(e => e.date <= asOf)}));
  const disputed = structuredClone(snapshots.at(-1));
  disputed.asOf = challenge.asOf;
  disputed.entries.find(e => e.id === challenge.id).refundOf = challenge.refundOf;
  return [...snapshots, disputed];
}
export const names = ['01-open', '02-partial', '03-settled', '04-conflict'];

// Permit only the demo family. The requested amount can vary, but not names,
// free text, plans or arbitrary other fields. The original order is immaterial.
import {isDeepStrictEqual} from 'node:util';
import {comparisonFiles} from './ledger.mjs';

export function accepts(data, allowed) {
  if (!Array.isArray(allowed)) return isDeepStrictEqual(data,allowed);
  if (allowed.some(sample=>isDeepStrictEqual(sample,data))) return true;
  if (!Array.isArray(data?.entries) || data.entries.length > 17) return false;
  const refund = data.entries.find(e=>e?.id==='AR-01');
  const first = data.entries.find(e=>e?.id==='AR-12');
  const value = refund ? -refund.cents : 1800 + (first?.cents || 0);
  if (!Number.isInteger(value) || value <= 0 || value > 1800) return false;
  const {revised, base, changed, fresh} = comparisonFiles(allowed,value);
  const sorted = data => ({...data, entries:[...data.entries].sort((a,b)=>String(a?.id).localeCompare(String(b?.id)))});
  const input = sorted(data);
  return [allowed[0], revised, base, changed, fresh].some(s=>isDeepStrictEqual(sorted(s),input));
}
