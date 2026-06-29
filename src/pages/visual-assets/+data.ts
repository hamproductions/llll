import { getVisualAssetPage } from '~/utils/visualAssetPages';

export { data };

async function data() {
  return getVisualAssetPage([
    { key: 'login-bonus-png', title: 'Login Bonus PNG', pattern: 'image_login_bonus_%', sourceExt: 'png', gcsDir: 'assets/login-bonus' },
    { key: 'login-bonus-jpg', title: 'Login Bonus JPG', pattern: 'image_login_bonus_%', sourceExt: 'jpg', gcsDir: 'assets/login-bonus' },
    { key: 'help', title: 'Help Images', pattern: 'image_help_%', sourceExt: 'png', gcsDir: 'assets/help' },
    { key: 'beginner-mission-hints', title: 'Beginner Mission Hints', pattern: 'beginner_mission_hint_%', sourceExt: 'png', gcsDir: 'assets/beginner-mission-hints' },
    { key: 'campaign', title: 'Campaign Images', pattern: 'campaign_image_%', sourceExt: 'png', gcsDir: 'assets/campaign' },
    { key: 'unit-logo', title: 'Unit Logos', pattern: 'image_unit_logo_%', sourceExt: 'png', gcsDir: 'assets/unit-logo' }
  ]);
}

export type PageData = Awaited<ReturnType<typeof data>>;
