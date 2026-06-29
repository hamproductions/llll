import { getMediaAssetPage } from '~/utils/mediaAssetPages';

export { data };

async function data() {
  return getMediaAssetPage([
    { key: 'feslive', title: 'Fes Live Videos', pattern: 'feslive_movie_%', sourceExt: 'usm', outputExt: 'mp4', gcsDir: 'live/videos/feslive' },
    { key: 'tutorial', title: 'School Idol Stage Tutorial Videos', pattern: 'picture_schoolidolstage_tutorial_%', sourceExt: 'usm', outputExt: 'mp4', gcsDir: 'live/videos/tutorial' }
  ]);
}

export type PageData = Awaited<ReturnType<typeof data>>;
