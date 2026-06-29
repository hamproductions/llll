import { fetchAssets } from './fetch-assets';

const cardIds = process.argv.slice(2).map(Number).filter(n => !isNaN(n));
if (cardIds.length === 0) {
  console.error('Usage: bun run scripts/fetch-cards-targeted.ts <id1> <id2> ...');
  process.exit(1);
}

for (const id of cardIds) {
  try {
    await fetchAssets(id, false);
  } catch (e) {
    console.error(`Card ${id} failed:`, e);
  }
}
console.log('Done.');
