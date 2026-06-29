import fs from 'fs/promises';
import path from 'path';
import { getBundleCoverage } from '../src/utils/bundleCoverage';

async function walkFiles(root: string, files: string[] = []) {
  let entries;
  try {
    entries = await fs.readdir(root, { withFileTypes: true });
  } catch {
    return files;
  }

  for (const entry of entries) {
    if (entry.name === '.git' || entry.name === 'dbs' || entry.name === 'tmp_assets_processing') continue;

    const entryPath = path.join(root, entry.name);
    if (entry.isDirectory()) {
      await walkFiles(entryPath, files);
      continue;
    }

    files.push(entryPath);
  }

  return files;
}

async function getProcessedRoots() {
  const roots = [
    { key: 'asset-explorer', root: path.join(process.cwd(), 'data') },
    { key: 'root-data', root: path.join(process.cwd(), '..', 'data') }
  ];
  const counts = new Map<string, number>();

  for (const { key, root } of roots) {
    for (const file of await walkFiles(root)) {
      const relative = path.relative(root, file);
      const parts = relative.split(path.sep);
      const bucket = parts.length >= 2 ? `${key}/${parts[0]}/${parts[1]}` : `${key}/${parts[0]}`;
      counts.set(bucket, (counts.get(bucket) ?? 0) + 1);
    }
  }

  return [...counts.entries()]
    .map(([bucket, count]) => ({ bucket, count }))
    .sort((a, b) => b.count - a.count || a.bucket.localeCompare(b.bucket));
}

function isUiHudLike(row: { label: string; categories: string[] }) {
  const text = `${row.label} ${row.categories.join(' ')}`.toLowerCase();
  return /hud|ui_|button|frame|window|launcher|topdesign|watchdesign|iconframe|deckframe|profpartsiconframe|cardsellcharaframe|selectbutton|banner|background/.test(text);
}

function csvCell(value: string | number) {
  const text = String(value);
  if (!/[",\n]/.test(text)) return text;
  return `"${text.replace(/"/g, '""')}"`;
}

async function main() {
  const reportDir = path.join(process.cwd(), '..', 'reports', 'asset-explorer');
  const coverage = await getBundleCoverage({ cwd: process.cwd(), includeRows: true });
  const { summary, rows, missingRows } = coverage;
  const processedRoots = await getProcessedRoots();
  const missingUiHudRows = missingRows.filter(isUiHudLike);

  await fs.mkdir(reportDir, { recursive: true });
  await fs.writeFile(
    path.join(reportDir, 'bundle-coverage.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), summary, rows }, null, 2)
  );
  await fs.writeFile(
    path.join(reportDir, 'bundle-missing.csv'),
    [
      ['uid', 'label', 'ext', 'size', 'class', 'categories'].join(','),
      ...missingRows.map((row) =>
        [row.uid, row.label, row.ext, row.size, row.className, row.categories.join('|')].map(csvCell).join(',')
      )
    ].join('\n')
  );
  await fs.writeFile(
    path.join(reportDir, 'bundle-coverage.md'),
    [
      '# Asset Explorer Bundle Coverage',
      '',
      `Generated: ${new Date().toISOString()}`,
      '',
      `- Total bundle rows: ${summary.totalRows}`,
      `- Viewable/playable rows: ${summary.viewableRows}`,
      `- Processed rows: ${summary.processedRows}`,
      `- Missing viewable/playable rows: ${summary.missingRows}`,
      `- Excluded chart rows: ${summary.chartRows}`,
      `- Internal rows: ${summary.internalRows}`,
      '',
      '## Processed Output Roots',
      '',
      '| Root | Files |',
      '| --- | ---: |',
      ...processedRoots.slice(0, 120).map((row) => `| ${row.bucket} | ${row.count} |`),
      '',
      '## Missing Categories',
      '',
      '| Category | Missing | Processed | Viewable | Total |',
      '| --- | ---: | ---: | ---: | ---: |',
      ...summary.categories
        .filter((row) => row.missing > 0)
        .map((row) => `| ${row.category} | ${row.missing} | ${row.processed} | ${row.viewable} | ${row.total} |`)
    ].join('\n')
  );
  await fs.writeFile(
    path.join(reportDir, 'bundle-missing-ui-hud.csv'),
    [
      ['uid', 'label', 'ext', 'size', 'class', 'categories'].join(','),
      ...missingUiHudRows.map((row) =>
        [row.uid, row.label, row.ext, row.size, row.className, row.categories.join('|')].map(csvCell).join(',')
      )
    ].join('\n')
  );

  console.log(`Rows scanned: ${summary.totalRows}`);
  console.log(`Viewable/playable rows: ${summary.viewableRows}`);
  console.log(`Processed rows: ${summary.processedRows}`);
  console.log(`Missing viewable/playable rows: ${summary.missingRows}`);
  console.log(`Missing UI/HUD-like rows: ${missingUiHudRows.length}`);
  console.log(`Reports written: ${path.relative(process.cwd(), reportDir)}`);
}

await main();
