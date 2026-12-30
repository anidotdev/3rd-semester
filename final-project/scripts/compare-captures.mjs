import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const leftDir = process.argv[2] ?? 'baseline/styles/run1';
const rightDir = process.argv[3] ?? 'baseline/styles/run2';
const reportFile = process.argv[4] ?? 'baseline/diff.json';
const leftNames = (await readdir(leftDir)).filter((f) => f.endsWith('.json')).sort();
const rightNames = (await readdir(rightDir)).filter((f) => f.endsWith('.json')).sort();
const diffs = [];
let elements = 0;
let identical = 0;
// Comparator rule: <astro-island> and <astro-slot> are React hydration wrappers,
// not site DOM. Both captures skip them at snapshot time; this also drops any
// legacy rows so old baselines stay comparable.
const wrappers = new Set(['astro-island', 'astro-slot']);
const real = (file) => file.elements.filter((row) => !wrappers.has(row.tag) && !['style', 'script'].includes(row.tag));
if (leftNames.join() !== rightNames.join()) diffs.push({ type: 'file-set', left: leftNames.length, right: rightNames.length });
for (const name of leftNames) {
  const a = real(JSON.parse(await readFile(path.join(leftDir, name), 'utf8')));
  const b = real(JSON.parse(await readFile(path.join(rightDir, name), 'utf8')));
  if (a.length !== b.length) {
    diffs.push({ file: name, type: 'element-count', left: a.length, right: b.length });
    continue;
  }
  a.forEach((row, i) => {
    elements += 1;
    const other = b[i];
    const changed = Object.keys(row).filter((key) => JSON.stringify(row[key]) !== JSON.stringify(other[key]));
    if (changed.length) diffs.push({ file: name, index: i, tag: row.tag, class: row.class, changed });
    else identical += 1;
  });
}
const report = { leftDir, rightDir, elementsCompared: elements, identical, differing: diffs.length, diffs: diffs.slice(0, 400) };
await writeFile(reportFile, JSON.stringify(report, null, 2));
console.log(JSON.stringify({ elementsCompared: elements, identical, differing: diffs.length, firstDiffs: diffs.slice(0, 8) }));
if (diffs.length) process.exitCode = 1;
