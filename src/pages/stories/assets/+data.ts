import { getVisualAssetPage } from '~/utils/visualAssetPages';

export { data };

async function data() {
  return getVisualAssetPage([
    { key: 'digest-thumbnails', title: 'Story Digest Thumbnails', pattern: 'picture_story_digest_thumbnail_%', sourceExt: 'jpg', gcsDir: 'story/digest-thumbnails' },
    { key: 'segments', title: 'Story Segments', pattern: 'image_story_segment_%', sourceExt: 'png', gcsDir: 'story/segments' },
    { key: 'chapter-icons', title: 'Chapter Icons', pattern: 'icon_chapter_pt', sourceExt: 'png', gcsDir: 'story/chapter-icons' },
    { key: 'activity-record-album', title: 'Activity Record Album', pattern: '__activity_record_album_%', sourceExt: 'png', gcsDir: 'story/activity-record-album' }
  ]);
}

export type PageData = Awaited<ReturnType<typeof data>>;
