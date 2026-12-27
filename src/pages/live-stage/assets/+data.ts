import { getVisualAssetPage } from '~/utils/visualAssetPages';

export { data };

async function data() {
  return getVisualAssetPage([
    { key: 'quest-backgrounds', title: 'Quest Background Images', pattern: 'image_quest_bg_%', sourceExt: 'png', gcsDir: 'live/quest-bg-images' },
    { key: 'quest-area-select', title: 'Quest Area Select', pattern: 'image_quest_live_area_select_%', sourceExt: 'png', gcsDir: 'live/quest-area/select' },
    { key: 'quest-area-backgrounds', title: 'Quest Area Backgrounds', pattern: 'quest_live_area_bg_%', sourceExt: 'png', gcsDir: 'live/quest-area/backgrounds' },
    { key: 'quest-stage-level-numbers', title: 'Quest Stage Level Numbers', pattern: 'quest_live_num_stage_lv_%', sourceExt: 'png', gcsDir: 'live/quest-area/stage-level-numbers' },
    { key: 'school-idol-stage-top', title: 'School Idol Stage Top', pattern: 'top_%', sourceExt: 'png', gcsDir: 'live/top' },
    { key: 'rhythm-game-hints', title: 'Rhythm Game Hints', pattern: 'ui_rhythm_game_hint_%', sourceExt: 'png', gcsDir: 'live/rhythm-game/hints' },
    { key: 'rhythm-game-final-rewards', title: 'Rhythm Game Final Rewards', pattern: 'ui_rhythm_game_final_beginner_mission_reward_%', sourceExt: 'png', gcsDir: 'live/rhythm-game/final-rewards' },
    { key: 'rhythm-game-events', title: 'Rhythm Game Events', pattern: 'rhythm_game_event_%', sourceExt: 'png', gcsDir: 'live/rhythm-game/events' },
    { key: 'rhythm-card-view', title: 'Rhythm Card View', pattern: 'rhythm_card_view_%', sourceExt: 'png', gcsDir: 'live/rhythm-game/card-view' },
    { key: 'rhythm-card-limit-break', title: 'Rhythm Card Limit Break', pattern: 'rhythm_game_card_limit_break_%', sourceExt: 'png', gcsDir: 'live/rhythm-game/card-limit-break' },
    { key: 'rhythm-effects', title: 'Rhythm Effects', pattern: 'sc2_effect_%_texture', sourceExt: 'png', gcsDir: 'live/rhythm-game/effects' },
    { key: 'section-effects', title: 'Section Effects', pattern: 'section_effect_%', sourceExt: 'png', gcsDir: 'live/rhythm-game/section-effects' },
    { key: 'skill-effects', title: 'Skill Effects', pattern: 'skill_ui_effect_%', sourceExt: 'png', gcsDir: 'live/rhythm-game/skill-effects' },
    { key: 'skill-mode-icons', title: 'Skill Mode Icons', pattern: 'icon_mode_%', sourceExt: 'png', gcsDir: 'live/rhythm-game/skill-mode-icons' },
    { key: 'difficulty-backgrounds', title: 'Difficulty Backgrounds', pattern: 'in_game_difficulty_bg_%', sourceExt: 'png', gcsDir: 'live/rhythm-game/difficulty-backgrounds' },
    { key: 'out-game-backgrounds', title: 'Out Game Backgrounds', pattern: 'out_game_bg_image_%', sourceExt: 'jpg', gcsDir: 'live/rhythm-game/out-game-backgrounds' },
    { key: 'dream-series-banners', title: 'Dream Series Banners', pattern: 'dream_series_banner_%', sourceExt: 'png', gcsDir: 'live/dream-series/banners' },
    { key: 'grade-challenge-backgrounds', title: 'Grade Challenge Backgrounds', pattern: 'image_grade_challenge_background_%', sourceExt: 'png', gcsDir: 'live/grade-challenge/backgrounds' },
    { key: 'grade-challenge-stage-frames', title: 'Grade Challenge Stage Frames', pattern: 'image_grade_challenge_stage_frame_%', sourceExt: 'png', gcsDir: 'live/grade-challenge/stage-frames' },
    { key: 'raid-event', title: 'Raid Event UI', pattern: '__raid_event_%', sourceExt: 'png', gcsDir: 'live/raid-event' },
    { key: 'grade-live-backgrounds', title: 'Grade Live Backgrounds', pattern: 'image_grade_live_background_%', sourceExt: 'png', gcsDir: 'live/backgrounds' },
    { key: 'grade-live-square', title: 'Grade Live Squares', pattern: 'image_grade_live_square_%', sourceExt: 'png', gcsDir: 'live/grade/square' },
    { key: 'grade-live-stage', title: 'Grade Live Stages', pattern: 'image_grade_live_stage_%', sourceExt: 'png', gcsDir: 'live/grade/stage' },
    { key: 'grade-live-stage-lock', title: 'Grade Live Stage Locks', pattern: 'image_grade_live_stage_lock_%', sourceExt: 'png', gcsDir: 'live/grade/stage-lock' },
    { key: 'grade-live-area', title: 'Grade Live Areas', pattern: 'image_grade_live_area_%', sourceExt: 'png', gcsDir: 'live/grade/area' },
    { key: 'grade-live-area-lock', title: 'Grade Live Area Locks', pattern: 'image_grade_live_area_lock_%', sourceExt: 'png', gcsDir: 'live/grade/area-lock' },
    { key: 'grade-live-dot', title: 'Grade Live Dots', pattern: 'image_grade_live_dot_%', sourceExt: 'png', gcsDir: 'live/grade/dot' },
    { key: 'grade-live-pin', title: 'Grade Live Pins', pattern: 'image_grade_live_pin_%', sourceExt: 'png', gcsDir: 'live/grade/pin' },
    { key: 'quest-stage-select', title: 'Quest Stage Select', pattern: 'image_quest_live_stage_select_%', sourceExt: 'png', gcsDir: 'live/quest-stage/select' },
    { key: 'quest-stage-icon-off', title: 'Quest Stage Icons', pattern: 'image_quest_live_stage_icon_off_%', sourceExt: 'png', gcsDir: 'live/quest-stage/icons' },
    { key: 'quest-stage-icon-on', title: 'Quest Stage Active Icons', pattern: 'image_quest_live_stage_icon_on_%', sourceExt: 'png', gcsDir: 'live/quest-stage/icons' },
    { key: 'quest-stage-way', title: 'Quest Stage Ways', pattern: 'image_quest_live_stage_way_%', sourceExt: 'png', gcsDir: 'live/quest-stage/ways' },
    { key: 'daily-quest-area-select', title: 'Daily Quest Area Select', pattern: 'image_daily_quest_area_select_%', sourceExt: 'png', gcsDir: 'live/daily-quest/area-select' },
    { key: 'quest-item-source-icons', title: 'Quest Item Source Icons', pattern: 'image_item_source_icon_standard_quest_%', sourceExt: 'png', gcsDir: 'live/item-source-icons' },
    { key: 'daily-quest-item-source-icons', title: 'Daily Quest Item Source Icons', pattern: 'image_item_source_icon_daily_quest_%', sourceExt: 'png', gcsDir: 'live/item-source-icons' },
    { key: 'tutorial-thumbnails', title: 'Tutorial Thumbnails', pattern: 'picture_schoolidolstage_tutorial_thumbnail_%', sourceExt: 'jpg', gcsDir: 'live/videos/tutorial-thumbnails' },
    { key: 'grade-images', title: 'Grade Images', pattern: 'grade_%', sourceExt: 'png', gcsDir: 'live/grade/images' },
    { key: 'grade-extra-images', title: 'Grade Extra Images', pattern: 'image_grade_%', sourceExt: 'png', gcsDir: 'live/grade/images' }
  ]);
}

export type PageData = Awaited<ReturnType<typeof data>>;
