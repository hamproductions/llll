import { getMediaAssetPage } from '~/utils/mediaAssetPages';

export { data };

async function data() {
  return getMediaAssetPage([
    { key: 'introduction-videos', title: 'Introduction Videos', pattern: 'picture_introduction_%', sourceExt: 'usm', outputExt: 'mp4', gcsDir: 'characters/introduction-videos' },
    { key: 'special-textures', title: 'Special Texture Videos', pattern: '__sp_%', sourceExt: 'mp4', outputExt: 'mp4', gcsDir: 'characters/videos/special-textures' }
  ]);
}

export type PageData = Awaited<ReturnType<typeof data>>;
