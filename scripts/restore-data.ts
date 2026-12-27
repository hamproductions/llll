import { Database } from 'bun:sqlite';
import { is } from 'drizzle-orm';
import { getTableConfig, SQLiteTable } from 'drizzle-orm/sqlite-core';
import { existsSync } from 'fs';
import { mkdir, readdir, writeFile } from 'fs/promises';
import { dirname, join } from 'path';
import * as schema from '../drizzle/schema';

const APP_DATA_DIR = join(import.meta.dirname, '../data');
const ROOT_DATA_DIR = join(import.meta.dirname, '../../data');
const DB_PATH = join(ROOT_DATA_DIR, 'db.sqlite3');
const [MASTER_DIR, SITE_DIR] = process.argv.slice(2);

type Row = Record<string, string | number>;

interface AssetEntry {
  uid: number;
  label: string;
  ext: string;
  size: number;
  categories: string[];
  assetPath: string;
}

const readPage = async (route: string) =>
  (await Bun.file(join(SITE_DIR, route, 'index.pageContext.json')).json()).data;

const listPages = async (route: string) =>
  (await readdir(join(SITE_DIR, route), { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() && /^\d+$/.test(entry.name))
    .map((entry) => `${route}/${entry.name}`);

async function writeData(path: string, content = '') {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content);
}

const toSqlValue = (value: string | number | undefined) =>
  typeof value === 'string'
    ? value.replace(/^(\d{4}-\d\d-\d\d)T(\d\d:\d\d:\d\d)Z$/, '$1 $2')
    : (value ?? null);

const getTables = () =>
  Object.values(schema)
    .filter((value) => is(value, SQLiteTable))
    .map((table) => getTableConfig(table as SQLiteTable));

async function restoreMasterTables(db: Database) {
  const masterFiles = new Map(
    (await readdir(MASTER_DIR))
      .filter((file) => file.endsWith('.yaml'))
      .map((file) => [file.replace('.yaml', '').toLowerCase(), file])
  );

  for (const { name, columns } of getTables()) {
    db.run(
      `CREATE TABLE "${name}" (${columns.map((column) => `"${column.name}" ${column.getSQLType()}`).join(', ')})`
    );

    const file = masterFiles.get(name.toLowerCase().replace('.tsv', ''));
    if (!file) continue;

    const rows = Bun.YAML.parse(await Bun.file(join(MASTER_DIR, file)).text()) as Row[];
    if (!rows.length) continue;

    const columnNames = new Set(columns.map((column) => column.name));
    const unnamedFields = Object.keys(rows[0]).filter((field) => !columnNames.has(field));
    const fields = columns.map((column) =>
      /^F[0-9a-f]{8}$/.test(column.name) ? unnamedFields.shift() : column.name
    );

    const insert = db.prepare(
      `INSERT INTO "${name}" VALUES (${columns.map(() => '?').join(', ')})`
    );
    db.transaction(() => {
      for (const row of rows) insert.run(...fields.map((field) => toSqlValue(row[field ?? ''])));
    })();

    for (const column of columns.filter(({ name }) => name.endsWith('Id'))) {
      db.run(`CREATE INDEX "${name}_${column.name}" ON "${name}" ("${column.name}")`);
    }
  }
}

async function readAssetEntries() {
  const routes = (await readdir(SITE_DIR, { recursive: true }))
    .filter((file) => /(^|\/)(assets|comics|visual-assets|ui-assets)\/index\.pageContext\.json$/.test(file))
    .map(dirname);
  const entries = new Map<string, AssetEntry>();

  for (const route of routes) {
    const { sections = [] } = await readPage(route);
    for (const entry of sections.flatMap((section: { entries: AssetEntry[] }) => section.entries)) {
      entries.set(`${route}/${entry.assetPath}`, entry);
    }
  }

  return [...entries.values()];
}

// The published asset lists leave out some pictures that other pages look up by name.
async function readUnlistedEntries(entries: AssetEntry[]): Promise<AssetEntry[]> {
  const listed = new Set(entries.map((entry) => entry.label));
  const { sections } = await readPage('gallery');
  const { events } = await readPage('grand-prix');
  const labels: string[] = [
    ...sections
      .find((section: { key: string }) => section.key === 'profile-custom')
      .files.map((file: string) => file.replace(/\.webp$/, '')),
    ...events.map((event: { logoId: string }) => `image_grand_prix_logo_${event.logoId}`)
  ];
  return labels
    .filter((label) => !listed.has(label))
    .map((label, index) => ({ uid: -1 - index, label, ext: 'png', size: 0, categories: [], assetPath: '' }));
}

async function restoreBundles(db: Database, entries: AssetEntry[]) {
  const bundles = new Map(entries.map((entry) => [entry.uid, entry]));
  const insertBundle = db.prepare('INSERT INTO bundle (uid, label, ext, size) VALUES (?, ?, ?, ?)');
  const insertCategory = db.prepare('INSERT INTO bundle_category (uid, category) VALUES (?, ?)');

  db.transaction(() => {
    for (const { uid, label, ext, size, categories } of bundles.values()) {
      insertBundle.run(uid, label, ext, size);
      for (const category of categories) insertCategory.run(uid, category);
    }
  })();
}

async function restoreVoices() {
  for (const route of await listPages('cards')) {
    const { crossVoices = [], allVoiceFiles = [] } = await readPage(route);
    const cardVoice = (id: string | number, name: string) =>
      writeData(join(APP_DATA_DIR, 'cards', String(id), 'voice', `${name}.webm`));

    for (const { name } of allVoiceFiles) await cardVoice(route.replace('cards/', ''), name);
    for (const voice of crossVoices) {
      await cardVoice(route.replace('cards/', ''), voice.voiceFileName);
      if (voice.partnerCardId) await cardVoice(voice.partnerCardId, voice.partnerVoiceFileName);
    }
  }

  for (const route of await listPages('characters')) {
    const { voiceFiles = [] } = await readPage(route);
    for (const { name } of voiceFiles) {
      await writeData(join(APP_DATA_DIR, route, 'voice', `${name}.webm`));
    }
  }
}

async function restoreStories() {
  for (const series of await listPages('stories')) {
    for (const chapter of await listPages(series)) {
      const { chapter: details, parsedScript } = await readPage(chapter);
      if (!details || !parsedScript.length) continue;
      await writeData(
        join(ROOT_DATA_DIR, 'story', `story_main_${details.scriptId}.txt`),
        parsedScript.map((line: { raw: string }) => line.raw).join('\n')
      );
    }
  }
}

async function restoreMedia() {
  const { homeBgmSets, sections } = await readPage('bgm');
  const bgmFiles = [
    ...homeBgmSets.flatMap((set: Record<string, string | null>) => [
      set.daytimeAudioFile,
      set.nighttimeAudioFile
    ]),
    ...sections.flatMap((section: { bgms: { audioFile: string }[] }) =>
      section.bgms.map((bgm) => bgm.audioFile)
    )
  ].filter(Boolean);
  for (const file of bgmFiles) await writeData(join(ROOT_DATA_DIR, 'music/out', file));

  const { files } = await readPage('sound-effects');
  for (const { assetPath } of files) await writeData(join(APP_DATA_DIR, assetPath));

  const galleryDirs: Record<string, string> = {
    illustrations: join(APP_DATA_DIR, 'characters/profile/etc'),
    photos: join(ROOT_DATA_DIR, 'assets/photo_10512/final'),
    'profile-base': join(APP_DATA_DIR, 'characters/profile/base'),
    'profile-season': join(APP_DATA_DIR, 'characters/profile/season'),
    'profile-custom': join(APP_DATA_DIR, 'characters/profile/custom')
  };
  for (const section of (await readPage('gallery')).sections) {
    for (const file of section.files) await writeData(join(galleryDirs[section.key], file));
  }
}

async function restoreManifests() {
  const writeJson = (path: string, value: unknown) =>
    writeData(join(APP_DATA_DIR, path), JSON.stringify(value));

  await writeJson('spine/manifest.json', { assets: (await readPage('spine-viewer')).assets });
  await writeJson('3d/manifest.json', { assets: (await readPage('model-viewer')).assets });

  const { families } = await readPage('spine-timelines');
  for (const [family, timelines] of Object.entries(families)) {
    await writeJson(`live/spine-timelines/${family}/index.json`, timelines);
  }

  const { stageBgIds, stageBgByMusicId } = await readPage('live-stage');
  await writeJson('live/stage_bg_map.json', stageBgByMusicId);
  for (const id of stageBgIds) await writeData(join(APP_DATA_DIR, 'live/quest-bg', `${id}.webp`));
}

async function main() {
  if (!MASTER_DIR || !SITE_DIR) {
    throw new Error('Usage: bun restore-data <master data checkout> <published site checkout>');
  }
  if (existsSync(DB_PATH)) {
    throw new Error(`${DB_PATH} already exists`);
  }

  await mkdir(ROOT_DATA_DIR, { recursive: true });
  const entries = await readAssetEntries();
  for (const { assetPath } of entries) await writeData(join(APP_DATA_DIR, assetPath));

  const db = new Database(DB_PATH);
  await restoreMasterTables(db);
  await restoreBundles(db, [...entries, ...(await readUnlistedEntries(entries))]);
  db.close();

  await restoreVoices();
  await restoreStories();
  await restoreMedia();
  await restoreManifests();
  console.log(`Restored ${DB_PATH}`);
}

await main();
