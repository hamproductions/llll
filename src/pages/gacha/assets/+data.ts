import { getVisualAssetPage } from '~/utils/visualAssetPages';

export { data };

async function data() {
  return getVisualAssetPage([
    { key: 'pack-turn', title: 'Gacha Pack Turn Art', pattern: 'image_gacha_pack_turn_%', sourceExt: 'png', gcsDir: 'gacha/pack-turn' },
    { key: 'pack-01', title: 'Gacha Pack 01 Art', pattern: 'image_gacha_pack_01_%', sourceExt: 'png', gcsDir: 'gacha/pack-01' },
    { key: 'pack-full', title: 'Gacha Pack Full Art', pattern: 'image_gacha_pack_full_%', sourceExt: 'png', gcsDir: 'gacha/pack-full' },
    { key: 'mini-banner-pop', title: 'Mini Banner Pop', pattern: 'image_mini_banner_pop_%', sourceExt: 'png', gcsDir: 'gacha/mini-banner-pop' },
    { key: 'effect-background', title: 'Gacha Effect Backgrounds', pattern: 'image_gacha_effect_bg_%', sourceExt: 'png', gcsDir: 'gacha/effect-background' },
    { key: 'effect-background-jpg', title: 'Gacha Effect Backgrounds JPG', pattern: 'image_gacha_effect_bg_%', sourceExt: 'jpg', gcsDir: 'gacha/effect-background' },
    { key: 'select-ticket-banner', title: 'Select Ticket Banners', pattern: 'image_selectticket_banner_%', sourceExt: 'png', gcsDir: 'gacha/select-ticket/banner' },
    { key: 'select-ticket-top', title: 'Select Ticket Top Art', pattern: 'image_selectticket_top_%', sourceExt: 'jpg', gcsDir: 'gacha/select-ticket/top' },
    { key: 'limited-paid-buttons', title: 'Limited Paid Buttons', pattern: 'image_limited_paid_gacha_button_%', sourceExt: 'png', gcsDir: 'gacha/limited-paid/buttons' },
    { key: 'main-card-free-base', title: 'Main Card Free Base', pattern: 'gacha_main_card_free_base', sourceExt: 'png', gcsDir: 'gacha/main-card' },
    { key: 'card-back', title: 'Gacha Card Back', pattern: 'image_gacha_card_back', sourceExt: 'png', gcsDir: 'gacha/card-back' },
    { key: 'unit-logo', title: 'Gacha Unit Logos', pattern: 'image_gacha_unit_logo_%', sourceExt: 'png', gcsDir: 'gacha/unit-logo' },
    { key: 'pop', title: 'Gacha Pop', pattern: 'image_gacha_pop_%', sourceExt: 'png', gcsDir: 'gacha/pop' },
    { key: 'limited-type', title: 'Limited Type', pattern: 'limited_type_%', sourceExt: 'png', gcsDir: 'gacha/limited-type' }
  ]);
}

export type PageData = Awaited<ReturnType<typeof data>>;
