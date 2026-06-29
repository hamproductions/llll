import { getVisualAssetPage } from '~/utils/visualAssetPages';

export { data };

async function data() {
  return getVisualAssetPage([
    { key: 'lyric-video-thumbnails', title: 'Lyric Video Thumbnails', pattern: 'image_music_lyric_video_thumbnail_%', sourceExt: 'jpg', gcsDir: 'music/lyric-video-thumbnails' }
  ]);
}

export type PageData = Awaited<ReturnType<typeof data>>;
