import { getMediaAssetPage } from '~/utils/mediaAssetPages';

export { data };

async function data() {
  return getMediaAssetPage([
    { key: 'lyric-videos', title: 'Lyric Videos', pattern: 'music_lyric_video_%', sourceExt: 'usm', outputExt: 'mp4', gcsDir: 'music/lyric-videos' },
    { key: 'rc-videos', title: 'RC Videos', pattern: '__rc%', sourceExt: 'mp4', outputExt: 'mp4', gcsDir: 'music/lyric-videos' },
    { key: 'overture-videos', title: 'Overture Videos', pattern: '__%overture%', sourceExt: 'mp4', outputExt: 'mp4', gcsDir: 'music/lyric-videos' }
  ]);
}

export type PageData = Awaited<ReturnType<typeof data>>;
