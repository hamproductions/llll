import fs from 'fs/promises';
import path from 'path';
import { Database } from 'bun:sqlite';

export type BundleCoverageRow = {
  uid: number;
  label: string;
  ext: string;
  size: number;
  categories: string[];
  className: string;
  status: string;
  evidence: string;
};

export type BundleCoverageCategory = {
  category: string;
  total: number;
  viewable: number;
  processed: number;
  missing: number;
  chart: number;
  internal: number;
};

export type BundleCoverageSummary = {
  totalRows: number;
  viewableRows: number;
  processedRows: number;
  missingRows: number;
  chartRows: number;
  internalRows: number;
  categories: BundleCoverageCategory[];
};

type BundleRow = {
  uid: number;
  label: string;
  ext: string;
  resource_type: number;
  size: number;
  categories: string;
};

type BundleCoverageOptions = {
  cwd?: string;
  includeRows?: boolean;
};

const imageExts = new Set(['png', 'jpg', 'tga', 'exr']);
const videoExts = new Set(['usm', 'mp4']);
const audioExts = new Set(['acb', 'awb']);
const spineExts = new Set(['_bundle']);
const modelExts = new Set(['fbx', 'obj']);
const internalExts = new Set([
  'anim',
  'asset',
  'bytes',
  'compute',
  'controller',
  'csv',
  'lighting',
  'mask',
  'mat',
  'playable',
  'prefab',
  'renderTexture',
  'shader',
  'shadergraph',
  'shadervariants',
  'spriteatlas',
  'tsv',
  'txt',
  'unity'
]);

function isUncategorizedUnitySource(label: string, categories: string[]) {
  return categories.length === 0 && label.startsWith('__');
}

function classify(label: string, ext: string, categories: string[]) {
  if (categories.includes('chart')) return 'chart';
  if (isUncategorizedUnitySource(label, categories)) return 'internal';
  if (imageExts.has(ext)) return 'image';
  if (videoExts.has(ext)) return 'video';
  if (audioExts.has(ext)) return 'audio';
  if (spineExts.has(ext)) return 'spine';
  if (modelExts.has(ext)) return 'model';
  if (internalExts.has(ext)) return 'internal';
  return 'unknown';
}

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

function normalizeLookupKey(value: string) {
  return value
    .replace(/\.[^.]+$/, '')
    .replace(/@.*$/, '')
    .replace(/^_+/, '')
    .toLowerCase();
}

function normalizeReportLabel(label: string, ext: string) {
  const labelWithoutExt = label.endsWith(`.${ext}`) ? label.slice(0, -(ext.length + 1)) : label;
  const normalized = labelWithoutExt.replace(/@.*$/, '');
  return label.endsWith(`.${ext}`) ? `${normalized}.${ext}` : normalized;
}

function addStem(stems: Map<string, string[]>, stem: string, relative: string) {
  const stemEntries = stems.get(stem) ?? [];
  stemEntries.push(relative);
  stems.set(stem, stemEntries);
}

async function buildOutputIndex(cwd: string) {
  const stems = new Map<string, string[]>();
  const prefixes = new Map<string, string>();
  const outputRoots = [
    path.join(cwd, 'data'),
    path.join(cwd, '..', 'data')
  ];

  for (const root of outputRoots) {
    const addDirectoryEntries = async (dir: string) => {
      let entries;
      try {
        entries = await fs.readdir(dir, { withFileTypes: true });
      } catch {
        return;
      }

      for (const entry of entries) {
        const entryPath = path.join(dir, entry.name);
        if (!entry.isDirectory()) continue;

        const relative = path.relative(cwd, entryPath);
        const lookupStem = normalizeLookupKey(entry.name);
        addStem(stems, entry.name, relative);
        if (lookupStem !== entry.name) {
          addStem(stems, lookupStem, relative);
        }

        await addDirectoryEntries(entryPath);
      }
    };

    await addDirectoryEntries(root);

    for (const file of await walkFiles(root)) {
      const relative = path.relative(cwd, file);
      const basename = path.basename(file);
      const stem = basename.replace(/\.[^.]+$/, '');
      const lookupStem = normalizeLookupKey(stem);

      addStem(stems, stem, relative);
      if (lookupStem !== stem) {
        addStem(stems, lookupStem, relative);
      }

      const prefix = lookupStem.replace(/_\d{4}_.*$/, '');
      if (prefix !== stem && !prefixes.has(prefix)) {
        prefixes.set(prefix, relative);
      }

      const parts = lookupStem.split('_');
      for (let length = 2; length < parts.length; length++) {
        const partial = parts.slice(0, length).join('_');
        if (!prefixes.has(partial)) {
          prefixes.set(partial, relative);
        }
      }
    }
  }

  return { stems, prefixes };
}

function getEvidence(row: BundleRow, stems: Map<string, string[]>, prefixes: Map<string, string>) {
  const normalizedLabel = row.label.endsWith(`.${row.ext}`)
    ? row.label.slice(0, -(row.ext.length + 1))
    : row.label;
  const lookupLabel = normalizeLookupKey(normalizedLabel);
  const exact = stems.get(normalizedLabel) ?? stems.get(row.label) ?? stems.get(lookupLabel);
  if (exact?.length) return exact[0];

  if (row.ext === 'png' || row.ext === 'jpg') {
    const expanded = prefixes.get(lookupLabel) ?? prefixes.get(normalizedLabel);
    if (expanded) return expanded;
  }

  if (row.ext === 'acb' || row.ext === 'awb') {
    const expanded = prefixes.get(normalizedLabel) ?? prefixes.get(`se_${lookupLabel}`);
    if (expanded) return expanded;
  }

  if (row.ext === '_bundle') {
    const skel = stems.get(`${normalizedLabel}.skel`);
    if (skel?.length) return skel[0];
  }

  return '';
}

function toCoverageRow(row: BundleRow, stems: Map<string, string[]>, prefixes: Map<string, string>) {
  const categories = row.categories ? row.categories.split(',').sort() : [];
  const className = classify(row.label, row.ext, categories);
  const evidence = getEvidence(row, stems, prefixes);
  const status = (() => {
    if (className === 'chart') return 'excluded-chart';
    if (className === 'internal') return 'internal';
    if (evidence) return 'processed';
    return 'missing';
  })();

  return {
    uid: row.uid,
    label: normalizeReportLabel(row.label, row.ext),
    ext: row.ext,
    size: row.size,
    categories,
    className,
    status,
    evidence
  };
}

function summarize(rows: BundleCoverageRow[]): BundleCoverageSummary {
  const categories = new Map<string, Omit<BundleCoverageCategory, 'category'>>();

  for (const row of rows) {
    for (const category of row.categories.length ? row.categories : ['uncategorized']) {
      const entry = categories.get(category) ?? {
        total: 0,
        viewable: 0,
        processed: 0,
        missing: 0,
        chart: 0,
        internal: 0
      };

      entry.total++;
      if (!['chart', 'internal'].includes(row.className)) entry.viewable++;
      if (row.status === 'processed') entry.processed++;
      if (row.status === 'missing') entry.missing++;
      if (row.status === 'excluded-chart') entry.chart++;
      if (row.status === 'internal') entry.internal++;
      categories.set(category, entry);
    }
  }

  return {
    totalRows: rows.length,
    viewableRows: rows.filter((row) => !['chart', 'internal'].includes(row.className)).length,
    processedRows: rows.filter((row) => row.status === 'processed').length,
    missingRows: rows.filter((row) => row.status === 'missing').length,
    chartRows: rows.filter((row) => row.status === 'excluded-chart').length,
    internalRows: rows.filter((row) => row.status === 'internal').length,
    categories: [...categories.entries()]
      .map(([category, entry]) => ({ category, ...entry }))
      .sort((a, b) => b.missing - a.missing || b.viewable - a.viewable || a.category.localeCompare(b.category))
  };
}

export async function getBundleCoverage(options: BundleCoverageOptions = {}) {
  const cwd = options.cwd ?? process.cwd();
  const dbPath = path.join(cwd, '..', 'data', 'db.sqlite3');
  const db = new Database(dbPath, { readonly: true });
  const rows = db
    .query(
      `SELECT b.uid, b.label, b.ext, b.resource_type, b.size, GROUP_CONCAT(c.category) AS categories
       FROM bundle b
       LEFT JOIN bundle_category c ON b.uid = c.uid
       GROUP BY b.uid
       ORDER BY b.uid`
    )
    .all() as BundleRow[];

  db.close();

  const { stems, prefixes } = await buildOutputIndex(cwd);
  const coverageRows = rows.map((row) => toCoverageRow(row, stems, prefixes));
  const summary = summarize(coverageRows);

  return {
    summary,
    rows: options.includeRows ? coverageRows : [],
    missingRows: coverageRows.filter((row) => row.status === 'missing')
  };
}
