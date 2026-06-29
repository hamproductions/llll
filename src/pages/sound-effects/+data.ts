import fs from 'fs/promises';
import path from 'path';

export { data };

async function data() {
  const root = path.join(process.cwd(), 'data/sound/effects');
  const entries = await fs.readdir(root, { recursive: true }).catch(() => [] as string[]);
  const files = entries
    .filter((entry) => typeof entry === 'string' && entry.endsWith('.webm'))
    .map((entry) => ({
      id: entry,
      name: path.basename(entry, '.webm'),
      assetPath: `sound/effects/${entry}`
    }))
    .sort((a, b) => a.id.localeCompare(b.id));

  return { files };
}

export type PageData = Awaited<ReturnType<typeof data>>;
