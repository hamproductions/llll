import { getMediaAssetPage } from '~/utils/mediaAssetPages';

export { data };

async function data() {
  return getMediaAssetPage([
    { key: 'story-digest', title: 'Story Digest Videos', pattern: 'picture_story_digest_%', sourceExt: 'usm', outputExt: 'mp4', gcsDir: 'story/digest-videos' },
    { key: 'ppadv-movie-textures', title: 'PPADV Movie Textures', pattern: '__sc_ppadv%', sourceExt: 'mp4', outputExt: 'mp4', gcsDir: 'story/ppadv-videos' },
    { key: 'movie-textures', title: 'Movie Textures', pattern: '__movtex%', sourceExt: 'mp4', outputExt: 'mp4', gcsDir: 'story/movie-textures' }
  ]);
}

export type PageData = Awaited<ReturnType<typeof data>>;
