import { Database } from 'bun:sqlite';
import { readFile, writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { parseStoryScript } from '../src/utils/storyParser';
import { storyToMarkdown } from '../src/utils/storyMarkdown';

const DB_PATH = join(import.meta.dirname, '../data/db.sqlite3');
const STORY_DIR = join(import.meta.dirname, '../../data/story');
const OUT_DIR = join(import.meta.dirname, '../../data/stories-export');

interface AdvSeries {
  Id: number;
  SeasonsId: number;
  Name: string;
}

interface AdvData {
  Id: number;
  AdvSeriesId: number;
  Name: string;
  SubTitleName: string;
  ScriptId: number;
  OrderId: number;
}

const SEASON_LABELS: Record<string, string> = {
  '102': '102期 ～Shades of Stars～',
  '103': '103期',
  '104': '104期',
  '105': '105期',
};

async function main() {
  const db = new Database(DB_PATH, { readonly: true });

  const allSeries = db.query<AdvSeries, []>(
    'SELECT Id, SeasonsId, Name FROM AdvSeries ORDER BY Id'
  ).all();

  const allChapters = db.query<AdvData, []>(
    'SELECT Id, AdvSeriesId, Name, SubTitleName, ScriptId, OrderId FROM AdvDatas ORDER BY Id'
  ).all();

  db.close();

  const chaptersBySeries = new Map<number, AdvData[]>();
  for (const ch of allChapters) {
    const list = chaptersBySeries.get(ch.AdvSeriesId) ?? [];
    list.push(ch);
    chaptersBySeries.set(ch.AdvSeriesId, list);
  }

  await mkdir(OUT_DIR, { recursive: true });

  const seasonGroups = new Map<string, { series: AdvSeries; chapters: AdvData[] }[]>();
  for (const s of allSeries) {
    const seasonKey = String(s.Id).slice(0, 3);
    const list = seasonGroups.get(seasonKey) ?? [];
    list.push({ series: s, chapters: chaptersBySeries.get(s.Id) ?? [] });
    seasonGroups.set(seasonKey, list);
  }

  let fullMarkdown = '';

  for (const [seasonKey, arcs] of seasonGroups) {
    const label = SEASON_LABELS[seasonKey] ?? `Season ${seasonKey}`;
    console.log(`\n=== ${label} ===`);

    let seasonMarkdown = `# ${label}\n\n`;

    for (const { series, chapters } of arcs) {
      seasonMarkdown += `## ${series.Name}\n\n`;

      for (const ch of chapters) {
        const scriptFile = join(STORY_DIR, `story_main_${ch.ScriptId}.txt`);
        let scriptContent: string;
        try {
          scriptContent = await readFile(scriptFile, 'utf-8');
        } catch {
          console.warn(`  SKIP ${ch.ScriptId} (file missing)`);
          continue;
        }

        const parsed = parseStoryScript(scriptContent);
        const title = ch.SubTitleName ? `${series.Name} — ${ch.SubTitleName}` : series.Name;
        const md = storyToMarkdown(parsed, undefined);

        seasonMarkdown += `### ${ch.SubTitleName || `Part ${ch.OrderId}`}\n\n`;
        seasonMarkdown += md + '\n\n';

        console.log(`  ${ch.ScriptId} → ${title} (${parsed.filter(l => l.type === 'dialogue' || l.type === 'narration').length} lines)`);
      }
    }

    const seasonFile = join(OUT_DIR, `stories-${seasonKey}.md`);
    await writeFile(seasonFile, seasonMarkdown, 'utf-8');
    console.log(`Wrote ${seasonFile}`);

    fullMarkdown += seasonMarkdown + '\n\n';
  }

  const fullFile = join(OUT_DIR, 'stories-complete.md');
  await writeFile(fullFile, fullMarkdown, 'utf-8');
  console.log(`\nWrote ${fullFile}`);

  console.log('\nMarkdown done. Generating PDFs via fpdf2...');
  const pdfScript = join(import.meta.dirname, 'compile-stories-pdf.py');
  const pdfResult = Bun.spawnSync(['python3', pdfScript, OUT_DIR], { stdio: ['inherit', 'inherit', 'inherit'] });
  if (pdfResult.exitCode !== 0) {
    console.error('PDF generation failed (exit ' + pdfResult.exitCode + '). Markdown files still available.');
  }
}


main().catch(err => {
  console.error(err);
  process.exit(1);
});
