import { getVisualAssetPage } from '~/utils/visualAssetPages';

export { data };

async function data() {
  return getVisualAssetPage([
    { key: 'middle-vertical', title: 'Middle Vertical Card Art', pattern: 'image_card_middle_vertical_%', sourceExt: 'png', gcsDir: 'cards/middle-vertical' },
    { key: 'half', title: 'Half Card Art', pattern: 'image_card_half_%', sourceExt: 'png', gcsDir: 'cards/half' },
    { key: 'get', title: 'Card Get Art', pattern: 'image_card_get_%', sourceExt: 'png', gcsDir: 'cards/get' },
    { key: 'noget', title: 'Card Not Owned Art', pattern: 'image_card_noget_%', sourceExt: 'png', gcsDir: 'cards/noget' },
    { key: 'rhythm-card-frame', title: 'Rhythm Card Frames', pattern: 'image_rhythm_card_frame_small_%', sourceExt: 'png', gcsDir: 'assets/rhythm-card-frame' },
    { key: 'deck-edit-backgrounds', title: 'Deck Edit Backgrounds', pattern: 'deck_edit_back_ground_stage_%', sourceExt: 'png', gcsDir: 'cards/deck-edit-backgrounds' },
    { key: 'view-numbers', title: 'Card View Numbers', pattern: 'card_view_num_card_ap_%', sourceExt: 'png', gcsDir: 'cards/view-numbers' }
  ]);
}

export type PageData = Awaited<ReturnType<typeof data>>;
