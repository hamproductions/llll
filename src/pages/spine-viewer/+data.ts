// Environment: server

import fs from 'fs/promises';
import path from 'path';

export { data };
export type { SpineAsset, PageData };

interface SpineAsset {
  id: string;
  category: string;
  label: string;
  skelPath: string;
  atlasPath: string;
  textures: string[];
  metadata: Record<string, string | number | null>;
}

interface Manifest {
  generatedAt: string;
  assets: SpineAsset[];
}

type PageData = Awaited<ReturnType<typeof data>>;

async function readManifest(): Promise<SpineAsset[]> {
  const manifestPath = path.join(process.cwd(), 'data/spine/manifest.json');
  try {
    const raw = await fs.readFile(manifestPath, 'utf-8');
    const manifest: Manifest = JSON.parse(raw);
    return manifest.assets;
  } catch {
    return [];
  }
}

// Some folders also hold the figures of other characters.
function withOwnFiles(asset: SpineAsset): SpineAsset {
  const name = String(asset.metadata.characterName ?? '').toLowerCase();
  const texture = asset.textures.find((file) => file.includes(`_${name}_`));
  if (asset.textures.length < 2 || !name || !texture) return asset;

  const base = texture.replace(/\.png$/, '');
  return { ...asset, skelPath: `${base}_json.skel.json`, atlasPath: `${base}.atlas`, textures: [texture] };
}

async function data() {
  const assets = (await readManifest()).map(withOwnFiles);
  const categories = [...new Set(assets.map((a) => a.category))].sort();

  return { assets, categories };
}
