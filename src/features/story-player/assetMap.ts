const backupMotions = new Set([
  'mot_00_00040',
  'mot_00_00320',
  'mot_00_01060',
  'mot_00_01280',
  'mot_00_20110',
  'mot_00_20170',
  'mot_00_20180',
  'mot_00_20450',
  'mot_00_20550',
  'mot_00_20880',
  'mot_00_20900',
  'mot_00_21050',
  'mot_01_20720'
]);

const voiceSuffixByCharacter: Record<string, string> = {
  花帆: 'kaho',
  さやか: 'sayaka',
  寮母: 'ryoubo'
};

export function resolveCostumeUrl(costumeId: string): string {
  return `/data/3d/costume/${costumeId}/${costumeId}.glb`;
}

export function resolveMotionUrl(motionId: string): string {
  const directory = backupMotions.has(motionId) ? '_3d_backup' : '3d';
  return `/data/${directory}/motions/${motionId}.glb`;
}

export function resolveExpressionUrl(expressionSet: string): string {
  return `/data/3d/animations/${expressionSet.replace(/^emotion_/, '')}_expressions.json`;
}

export function resolvePropUrl(propId: string): string {
  return `/data/3d/ppadv/${propId}/${propId}.glb`;
}

export function resolveBackgroundUrl(backgroundId: string): string {
  return `/data/story/backgrounds/${backgroundId}.webp`;
}

export function resolveVoiceUrl(voiceId: string, character?: string): string {
  const suffix = character ? voiceSuffixByCharacter[character] : undefined;
  const id = voiceId.includes('@') || !suffix ? voiceId : `${voiceId}@${suffix}`;
  return `/data/story/voice/${id}.webm`;
}

export function resolveBgmUrl(trackId: string): string {
  const id = trackId.toLowerCase().replace(/^bgm_adv_/, '');
  return `/data/music/bgm-mp3/bgm_adv_${id}.mp3`;
}

export function resolveSeUrl(soundId: string): string {
  return `/data/sound/effects/${soundId}.webm`;
}
