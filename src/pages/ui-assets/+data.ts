import { getVisualAssetPage } from '~/utils/visualAssetPages';

export { data };

async function data() {
  return getVisualAssetPage([
    { key: 'launcher', title: 'Launcher Banners', pattern: 'launcher_%', sourceExt: 'png', gcsDir: 'assets/launcher' },
    { key: 'icon-frame', title: 'Icon Frames', pattern: 'icon_frame_%', sourceExt: 'png', gcsDir: 'assets/icon-frame' },
    { key: 'profile-icon-frame', title: 'Profile Icon Frames', pattern: 'icon_prof_icon_frame_%', sourceExt: 'png', gcsDir: 'assets/profile-icon-frame' },
    { key: 'deck-frame-icon', title: 'Deck Frame Icons', pattern: 'image_deck_frame_icon_%', sourceExt: 'png', gcsDir: 'assets/deck-frame-icon' },
    { key: 'card-sell-chara-frame', title: 'Card Sell Frames', pattern: 'image_card_sell_chara_frame_%', sourceExt: 'png', gcsDir: 'assets/card-sell-chara-frame' },
    { key: 'select-button', title: 'Select Buttons', pattern: 'image_quest_live_area_button_%', sourceExt: 'png', gcsDir: 'assets/select-button' },
    { key: 'watch-design', title: 'Watch Design', pattern: 'ui_home_clock%', sourceExt: 'png', gcsDir: 'assets/watch-design' },
    { key: 'button', title: 'Buttons', sourceExt: 'png', categories: ['button'], gcsDir: 'assets/button' },
    { key: 'ui-map', title: 'UI Map Parts', pattern: '__ui_%', sourceExt: 'png', gcsDir: 'assets/ui-map' },
    { key: 'effects', title: 'UI Effects', pattern: '__effect_%', sourceExt: 'png', gcsDir: 'assets/effects' },
    { key: 'pt', title: 'Point Effects', pattern: '__pt_%', sourceExt: 'png', gcsDir: 'assets/pt' },
    { key: 'sis-rarity', title: 'School Idol Stage Rarity', pattern: 'ui_schoolidolstage_rarity_%', sourceExt: 'png', gcsDir: 'assets/rarity/schoolidolstage' },
    { key: 'sis2-rarity', title: 'School Idol Stage 2 Rarity', pattern: 'ui_schoolidolstage2_rarity_%', sourceExt: 'png', gcsDir: 'assets/rarity/schoolidolstage2' },
    { key: 'sc2-rarity', title: 'SC2 Rarity', pattern: 'ui_sc2_rarity_%', sourceExt: 'png', gcsDir: 'assets/rarity/sc2' },
    { key: 'ur-frame', title: 'UR Frame Parts', pattern: '__ur_frame_%', sourceExt: 'png', gcsDir: 'assets/card-decorations/ur-frame' },
    { key: 'shop-banner', title: 'Shop Banners', pattern: 'image_shop_banner_%', sourceExt: 'png', gcsDir: 'assets/shop/banner' },
    { key: 'shop-tabs', title: 'Shop Tabs', pattern: 'image_shop_tab_%', sourceExt: 'png', gcsDir: 'assets/shop/tabs' },
    { key: 'item-exchange-tabs', title: 'Item Exchange Tabs', pattern: 'image_item_exchange_tab_%', sourceExt: 'png', gcsDir: 'assets/item-exchange/tabs' },
    { key: 'membership', title: 'Membership Icons', pattern: 'icon_membership_item_%', sourceExt: 'png', gcsDir: 'assets/membership' },
    { key: 'wallpaper', title: 'Wallpapers', pattern: 'image_home_wallpaper_default', sourceExt: 'jpg', gcsDir: 'assets/wallpaper' },
    { key: 'box-event', title: 'Box Event Icons', pattern: 'box_event_%', sourceExt: 'png', gcsDir: 'assets/box-event' },
    { key: 'season-banner', title: 'Season Banners', pattern: 'image_season_banner_%', sourceExt: 'png', gcsDir: 'assets/season-banner' },
    { key: 'deck-frame-main', title: 'Deck Frame Main', pattern: 'image_deck_frame_main_%', sourceExt: 'png', gcsDir: 'assets/deck-frame/main' },
    { key: 'deck-frame-side', title: 'Deck Frame Side', pattern: 'image_deck_frame_side_%', sourceExt: 'png', gcsDir: 'assets/deck-frame/side' },
    { key: 'deck-frame-name', title: 'Deck Frame Name', pattern: 'image_deck_frame_name_%', sourceExt: 'png', gcsDir: 'assets/deck-frame/name' },
    { key: 'deck-frame-panel-base', title: 'Deck Frame Panel Base', pattern: 'image_deck_frame_panel_base_%', sourceExt: 'png', gcsDir: 'assets/deck-frame/panel-base' },
    { key: 'top-background', title: 'Top Backgrounds', pattern: 'top_background_%', sourceExt: 'png', gcsDir: 'assets/top-background' },
    { key: 'live-top-button', title: 'Live Top Buttons', pattern: 'live_top_button_%', sourceExt: 'png', gcsDir: 'assets/live-top-button' }
  ]);
}

export type PageData = Awaited<ReturnType<typeof data>>;
