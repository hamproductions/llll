import { Database } from 'bun:sqlite';
import fs from 'fs';
import path from 'path';

export type VisualAssetFamily = {
  key: string;
  title: string;
  gcsDir: string;
  sourceExt: string;
  pattern?: string;
  categories?: string[];
};

export type VisualAssetEntry = {
  uid: number;
  label: string;
  ext: string;
  size: number;
  categories: string[];
  familyKey: string;
  familyTitle: string;
  assetPath: string;
};

function normalizeLabel(label: string, ext: string) {
  return label.endsWith(`.${ext}`) ? label.slice(0, -(ext.length + 1)) : label;
}

function normalizeGeneratedName(name: string) {
  return name.replace(/^_+/, '').toLowerCase();
}

function getGeneratedAssetMap(gcsDir: string) {
  const dir = path.join(import.meta.dirname, '../../data', gcsDir);

  try {
    return fs.readdirSync(dir).reduce((map, file) => {
      if (!file.endsWith('.webp')) return map;

      const baseName = path.basename(file, '.webp');
      const normalizedBaseName = normalizeGeneratedName(baseName);
      const sourceLabel = normalizedBaseName.replace(/@.*$/, '');

      map.set(sourceLabel, `${gcsDir}/${file}`);
      map.set(normalizedBaseName, `${gcsDir}/${file}`);
      return map;
    }, new Map<string, string>());
  } catch {
    return new Map<string, string>();
  }
}

function getRowsForFamily(db: Database, family: VisualAssetFamily) {
  const where = [
    family.pattern ? 'b.label LIKE $pattern' : '',
    family.sourceExt ? 'b.ext = $sourceExt' : '',
    family.categories?.length ? `c.category IN (${family.categories.map((_, index) => `$category${index}`).join(', ')})` : ''
  ].filter(Boolean);

  const params: Record<string, string> = {};
  if (family.pattern) params.$pattern = family.pattern;
  if (family.sourceExt) params.$sourceExt = family.sourceExt;
  family.categories?.forEach((category, index) => {
    params[`$category${index}`] = category;
  });

  return db
    .query(
      `SELECT b.uid, b.label, b.ext, b.size, GROUP_CONCAT(DISTINCT c2.category) AS categories
       FROM bundle b
       LEFT JOIN bundle_category c ON b.uid = c.uid
       LEFT JOIN bundle_category c2 ON b.uid = c2.uid
       ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
       GROUP BY b.uid
       ORDER BY b.label`
    )
    .all(params) as Array<{
      uid: number;
      label: string;
      ext: string;
      size: number;
      categories: string;
    }>;
}

export function getVisualAssetPage(families: VisualAssetFamily[]) {
  const db = new Database(path.join(import.meta.dirname, '../../../data/db.sqlite3'), { readonly: true });

  try {
    const sections = families.map((family) => {
      const generatedAssets = getGeneratedAssetMap(family.gcsDir);
      const entries: VisualAssetEntry[] = getRowsForFamily(db, family).map((row) => {
        const label = normalizeLabel(row.label, row.ext);
        const assetKey = normalizeGeneratedName(label);
        return {
          uid: row.uid,
          label,
          ext: row.ext,
          size: row.size,
          categories: row.categories ? row.categories.split(',').sort() : [],
          familyKey: family.key,
          familyTitle: family.title,
          assetPath: generatedAssets.get(assetKey) ?? `${family.gcsDir}/${label}.webp`
        };
      });

      return {
        key: family.key,
        title: family.title,
        entries
      };
    });

    return {
      sections,
      total: sections.reduce((sum, section) => sum + section.entries.length, 0)
    };
  } finally {
    db.close();
  }
}
