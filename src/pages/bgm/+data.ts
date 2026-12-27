// Environment: server

import { Database } from 'bun:sqlite';
import fs from 'fs/promises';
import { existsSync } from 'fs';
import { join, relative } from 'path';

export { data };

const repoRoot = join(import.meta.dirname, '../../../..');
const reportsRoot = join(repoRoot, 'reports');
const v6BgmRoot = join(reportsRoot, 'current_v6_bgm');
const v6CatalogRoot = join(reportsRoot, 'current_v6_catalog_music');

const homeSetNames: Record<string, string> = {
  '3010011-3010012': 'Spring',
  '3010021-3010022': 'Summer',
  '3010031-3010032': 'Autumn',
  '3010041-3010042': 'Winter'
};

const CATEGORY_ORDER = ['home', 'preview', 'story', 'quest', 'gacha', 'collection', 'with', 'fes', 'rhythm', 'title', 'other'] as const;
const CATEGORY_LABELS: Record<string, string> = {
  home: 'Home',
  preview: 'Preview',
  story: 'Story',
  quest: 'Quest',
  gacha: 'Gacha',
  collection: 'Collection',
  with: 'With×Meets',
  fes: 'Fes×Live',
  rhythm: 'Rhythm Game',
  title: 'Title',
  other: 'Other',
};

type CsvRow = Record<string, string>;

function parseCsvLine(line: string) {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === ',' && !quoted) {
      cells.push(cell);
      cell = '';
    } else {
      cell += char;
    }
  }
  cells.push(cell);
  return cells;
}

async function readCsv(path: string): Promise<CsvRow[]> {
  if (!existsSync(path)) return [];
  const text = await fs.readFile(path, 'utf-8');
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]);
  return lines.slice(1).map((line) => {
    const cells = parseCsvLine(line);
    return Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? '']));
  });
}

function toReportPath(path: string) {
  return relative(reportsRoot, path).replace(/\\/g, '/');
}

function classifyBgm(filename: string): string {
  if (filename.startsWith('bgm_home_')) return 'home';
  if (filename.startsWith('bgm_preview_')) return 'preview';
  if (filename.startsWith('bgm_adv_')) return 'story';
  if (filename.startsWith('bgm_quest_')) return 'quest';
  if (filename.startsWith('bgm_gacha_')) return 'gacha';
  if (filename.startsWith('bgm_collection_')) return 'collection';
  if (filename.startsWith('bgm_with_')) return 'with';
  if (filename.startsWith('bgm_fes_')) return 'fes';
  if (filename.startsWith('bgm_rhythm_')) return 'rhythm';
  if (filename.startsWith('bgm_title_')) return 'title';
  return 'other';
}

function formatAudioName(value: string): string {
  return value
    .replace(/\.wav$/i, '')
    .replace(/^bgm_(adv|home|quest|collection|gacha|with|fes|rhythm|title)_/, '')
    .replace(/^\d+@/, '')
    .replace(/@/g, ' — ')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (part) => part.toUpperCase())
    .trim() || value;
}

async function getLegacyBgm() {
  const dbPath = join(repoRoot, 'data/db.sqlite3');
  const audioDir = join(repoRoot, 'data/music/out');
  if (!existsSync(dbPath) || !existsSync(audioDir)) {
    return { homeBgmSets: [], sections: [] };
  }

  const sqlite = new Database(dbPath);
  const audioFiles = await fs.readdir(audioDir);
  const findAudioFile = (key: string) =>
    audioFiles.find((file) => file === `${key}.wav` || file.startsWith(`${key}@`)) ?? null;

  try {
    const homeBgms = sqlite
      .query(
        `SELECT Id as id, DaytimeBgmId as daytimeBgmId, NighttimeBgmId as nighttimeBgmId, StartTime as startTime, EndTime as endTime
         FROM HomeBgms
         ORDER BY StartTime DESC`
      )
      .all() as {
        id: number;
        daytimeBgmId: number;
        nighttimeBgmId: number;
        startTime: string;
        endTime: string;
      }[];

    const seenPairs = new Set<string>();
    const homeBgmSets = homeBgms
      .map((bgm) => {
        const pairKey = `${bgm.daytimeBgmId}-${bgm.nighttimeBgmId}`;
        if (seenPairs.has(pairKey)) return null;
        seenPairs.add(pairKey);

        return {
          pairKey,
          name: homeSetNames[pairKey] ?? `Set ${seenPairs.size}`,
          daytimeAudioFile: findAudioFile(`bgm_home_${bgm.daytimeBgmId}`),
          nighttimeAudioFile: findAudioFile(`bgm_home_${bgm.nighttimeBgmId}`)
        };
      })
      .filter(Boolean) as {
        pairKey: string;
        name: string;
        daytimeAudioFile: string | null;
        nighttimeAudioFile: string | null;
      }[];

    const allBgmFiles = audioFiles
      .filter((file) => file.endsWith('.wav') && !file.startsWith('bgm_live_') && !file.startsWith('bgm_home_'))
      .sort();

    const categorizedBgms: Record<string, { id: string; audioFile: string; displayName: string }[]> = {};

    for (const file of allBgmFiles) {
      const category = classifyBgm(file);
      if (!categorizedBgms[category]) categorizedBgms[category] = [];
      categorizedBgms[category].push({
        id: file,
        audioFile: file,
        displayName: formatAudioName(file)
      });
    }

    const sections = CATEGORY_ORDER
      .filter((cat) => cat !== 'home' && categorizedBgms[cat]?.length)
      .map((cat) => ({
        key: cat,
        label: CATEGORY_LABELS[cat] ?? cat,
        bgms: categorizedBgms[cat]!
      }));

    return { homeBgmSets, sections };
  } finally {
    sqlite.close();
  }
}

async function getOfflineBgms() {
  const processed = await readCsv(join(v6BgmRoot, 'processed.csv'));
  const artRows = await readCsv(join(v6BgmRoot, 'art_attached.csv'));
  const artById = new Map(artRows.map((row) => [row.id, row]));

  return Promise.all(
    processed.map(async (row) => {
      const loopJsonPath = join(repoRoot, row.loop_json);
      const loop = existsSync(loopJsonPath)
        ? JSON.parse(await fs.readFile(loopJsonPath, 'utf-8')) as {
            tag: string;
            loop_cue: string;
            non_loop_cue: string;
            loop_start_sample: number;
            loop_end_sample: number;
            sample_rate: number;
            rendered_loop_count: number;
            loop_enabled: boolean;
          }
        : null;
      const art = artById.get(row.id);

      return {
        id: Number(row.id),
        title: row.title,
        tag: loop?.tag ?? '',
        normalPath: toReportPath(join(repoRoot, row.normal)),
        loopPath: toReportPath(join(repoRoot, row.loop)),
        coverPath: art?.cover ? toReportPath(join(repoRoot, art.cover)) : null,
        artStatus: art?.status ?? 'missing',
        loopCueName: loop?.loop_cue ?? '',
        nonLoopCueName: loop?.non_loop_cue ?? '',
        loopStartSample: loop?.loop_start_sample ?? 0,
        loopEndSample: loop?.loop_end_sample ?? 0,
        sampleRate: loop?.sample_rate ?? 0,
        renderedLoopCount: loop?.rendered_loop_count ?? 2,
        loopEnabled: loop?.loop_enabled ?? false
      };
    })
  );
}

async function getCatalogSummary() {
  const summaryPath = join(v6CatalogRoot, 'summary.md');
  const diff = await readCsv(join(v6CatalogRoot, 'catalog_diff_vs_frozen.csv'));
  const categoryDiff = await readCsv(join(v6CatalogRoot, 'catalog_category_diff_vs_frozen.csv'));
  const summary = existsSync(summaryPath) ? await fs.readFile(summaryPath, 'utf-8') : '';

  return {
    bundleInserted: diff.filter((row) => row.status === 'inserted'),
    bundleChangedCount: diff.filter((row) => row.status === 'changed').length,
    bundleDeletedCount: diff.filter((row) => row.status === 'deleted').length,
    categoryInsertedCount: categoryDiff.filter((row) => row.status === 'inserted').length,
    categoryDeletedCount: categoryDiff.filter((row) => row.status === 'deleted').length,
    summary
  };
}

async function data() {
  const legacy = await getLegacyBgm();
  const offlineBgms = await getOfflineBgms();
  const catalog = await getCatalogSummary();

  return {
    ...legacy,
    offlineBgms,
    catalog
  };
}

export type PageData = Awaited<ReturnType<typeof data>>;
