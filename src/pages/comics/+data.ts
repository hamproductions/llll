import { getVisualAssetPage } from '~/utils/visualAssetPages';

export { data };

async function data() {
  return getVisualAssetPage([
    { key: 'comic-images', title: 'Comic Images', pattern: 'image_comic_%', sourceExt: 'png', gcsDir: 'comic/images' }
  ]);
}

export type PageData = Awaited<ReturnType<typeof data>>;
