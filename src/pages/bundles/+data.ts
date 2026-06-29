// Environment: server

import { getBundleCoverage } from '~/utils/bundleCoverage';

export { data };

async function data() {
  const { summary, missingRows } = await getBundleCoverage();
  return { summary, rows: missingRows };
}

export type PageData = Awaited<ReturnType<typeof data>>;
