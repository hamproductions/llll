import { Database } from 'bun:sqlite';
import fs from 'fs';
import path from 'path';

export type MediaAssetFamily = {
  key: string;
  title: string;
  gcsDir: string;
  sourceExt: string;
  outputExt: string;
  pattern: string;
};

export type MediaAssetEntry = {
  uid: number;
  label: string;
  ext: string;
  size: number;
  categories: string[];
  familyKey: string;
  familyTitle: string;
  assetPath: string;
  outputExt: string;
};

function normalizeLabel(label: string, ext: string) {
  return label.endsWith(`.${ext}`) ? label.slice(0, -(ext.length + 1)) : label;
}

function getGeneratedAssetMap(gcsDir: string, outputExt: string) {
  const dir = path.join(import.meta.dirname, '../../data', gcsDir);

  try {
    return fs.readdirSync(dir).reduce((map, file) => {
      if (!file.endsWith(`.${outputExt}`)) return map;
      const baseName = path.basename(file, `.${outputExt}`);
      map.set(baseName.toLowerCase(), `${gcsDir}/${file}`);
      return map;
    }, new Map<string, string>());
  } catch {
    return new Map<string, string>();
  }
}

function getRowsForFamily(db: Database, family: MediaAssetFamily) {
  return db
    .query(
      `SELECT b.uid, b.label, b.ext, b.size, GROUP_CONCAT(DISTINCT c.category) AS categories
       FROM bundle b
       LEFT JOIN bundle_category c ON b.uid = c.uid
       WHERE b.label LIKE $pattern AND b.ext = $sourceExt
       GROUP BY b.uid
       ORDER BY b.label`
    )
    .all({ $pattern: family.pattern, $sourceExt: family.sourceExt }) as Array<{
      uid: number;
      label: string;
      ext: string;
      size: number;
      categories: string;
    }>;
}

export function getMediaAssetPage(families: MediaAssetFamily[]) {
  const db = new Database(path.join(import.meta.dirname, '../../../data/db.sqlite3'), { readonly: true });

  try {
    const sections = families.map((family) => {
      const generatedAssets = getGeneratedAssetMap(family.gcsDir, family.outputExt);
      const entries: MediaAssetEntry[] = getRowsForFamily(db, family)
        .map((row) => {
          const label = normalizeLabel(row.label, row.ext);
          const assetPath = generatedAssets.get(label.toLowerCase());
          if (!assetPath) return null;

          return {
            uid: row.uid,
            label,
            ext: row.ext,
            size: row.size,
            categories: row.categories ? row.categories.split(',').sort() : [],
            familyKey: family.key,
            familyTitle: family.title,
            assetPath,
            outputExt: family.outputExt
          };
        })
        .filter((entry): entry is MediaAssetEntry => entry !== null);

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
