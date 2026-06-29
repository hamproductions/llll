import { getMediaAssetPage } from '~/utils/mediaAssetPages';

export { data };

async function data() {
  return getMediaAssetPage([
    { key: 'top-anime', title: 'Gacha Top Anime', pattern: 'picture_gacha_top_%', sourceExt: 'usm', outputExt: 'mp4', gcsDir: 'gacha/videos/top-anime' },
    { key: 'select-ticket-top', title: 'Select Ticket Top Anime', pattern: 'picture_selectticket_top_%', sourceExt: 'usm', outputExt: 'mp4', gcsDir: 'gacha/videos/top-anime' }
  ]);
}

export type PageData = Awaited<ReturnType<typeof data>>;
