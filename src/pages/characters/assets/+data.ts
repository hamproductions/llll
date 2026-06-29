import { getVisualAssetPage } from '~/utils/visualAssetPages';

export { data };

async function data() {
  return getVisualAssetPage([
    { key: 'stands', title: 'Character Stands', pattern: 'image_chara_stand_%', sourceExt: 'png', gcsDir: 'characters/stands' },
    { key: 'face-icons', title: 'Face Icons', pattern: 'image_chara_face_%', sourceExt: 'png', gcsDir: 'characters/faces' },
    { key: 'introduction-thumbnails', title: 'Introduction Thumbnails', pattern: 'picture_introduction_thumbnail_%', sourceExt: 'jpg', gcsDir: 'characters/introduction-thumbnails' },
    { key: 'profile-sprite-base', title: 'Profile Sprite Assets', pattern: 'spriteasset_image_prof_data_chara_%', sourceExt: 'png', gcsDir: 'characters/profile-sprites/base' },
    { key: 'profile-sprite-season', title: 'Profile Season Sprite Assets', pattern: 'spriteasset_image_prof_data_chara_season_%', sourceExt: 'png', gcsDir: 'characters/profile-sprites/season' },
    { key: 'profile-shapes', title: 'Profile Shapes', pattern: 'icon_prof_shape_%', sourceExt: 'png', gcsDir: 'characters/profile-shapes' },
    { key: 'profile-effects', title: 'Profile Effects', pattern: 'icon_prof_effect_%', sourceExt: 'png', gcsDir: 'characters/profile-effects' },
    { key: 'learning-member-names', title: 'Learning Member Names', pattern: 'learning_member_name_%', sourceExt: 'png', gcsDir: 'characters/learning-member-names' },
    { key: 'quest-profile', title: 'Quest Profile Icons', pattern: 'image_prof_data_quest_%', sourceExt: 'png', gcsDir: 'characters/profile-quest' },
    { key: 'school-teaser', title: 'School Teaser', pattern: 'school_teaser', sourceExt: 'png', gcsDir: 'characters/profile-etc' },
    { key: 'collection-backgrounds', title: 'Collection Backgrounds', pattern: 'image_collection_schoolidol_bg_%', sourceExt: 'png', gcsDir: 'characters/collection-backgrounds' }
  ]);
}

export type PageData = Awaited<ReturnType<typeof data>>;
