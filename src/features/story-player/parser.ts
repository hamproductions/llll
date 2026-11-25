import type { StoryAction, StoryEvent, StoryTimeline, Vec2, Vec3 } from './types';

function vec2(value: string): Vec2 {
  const [x, y] = value.split(',').map(Number);
  return [x, y];
}

function vec3(value: string): Vec3 {
  const [x, y, z] = value.split(',').map(Number);
  return [x, y, z];
}

function optionalNumber(value: string | undefined): number | undefined {
  return value === undefined ? undefined : Number(value);
}

function parseAction(command: string, args: string[]): StoryAction | undefined {
  const [a, b, c, d, e, f] = args;

  switch (command) {
    case '待機':
      return a === '秒数指定' ? { type: 'wait', duration: Number(b) } : undefined;
    case 'キャラモーション再生':
      return { type: 'characterMotion', character: a, motionId: b, mode: Number(c) };
    case 'キャラ表情変更':
      return { type: 'characterExpression', character: a, expressionId: b };
    case 'メッセージ表示': {
      const words = args.slice(2);
      const last = words[words.length - 1];
      const duration = words.length > 1 && /^\d+(?:\.\d+)?$/.test(last) ? Number(words.pop()) : undefined;
      return { type: 'message', character: a, voiceId: b, text: words.join(' ').replace(/\[r\]/g, '\n'), duration };
    }
    case 'カメラ移動':
      return { type: 'cameraMove', position: vec3(a), duration: Number(b), easing: optionalNumber(c) };
    case '背景移動':
      return { type: 'backgroundMove', position: vec3(a), duration: Number(b ?? 0) };
    case '被写界深度開始':
      return { type: 'depthOfFieldStart', focusDistance: Number(a), aperture: Number(b), focalLength: Number(c) };
    case '被写界深度終了':
      return { type: 'depthOfFieldEnd' };
    case 'キャラ視線変更':
      return { type: 'characterGaze', character: a, target: b === '座標指定' ? vec3(c) : Number(c) };
    case '背景表示':
      if (b?.includes(',')) {
        return { type: 'backgroundShow', backgroundId: a, position: vec3(b), scale: c ? vec2(c) : undefined };
      }
      return { type: 'backgroundShow', backgroundId: a, duration: optionalNumber(b) };
    case 'キャラ向き変更':
      return { type: 'characterRotate', character: a, rotation: vec3(c), duration: Number(d ?? 0) };
    case 'キャラ移動':
      if (c?.includes(',')) {
        return { type: 'characterMove', character: a, position: vec3(b), rotation: vec3(c), duration: Number(d ?? 0) };
      }
      return { type: 'characterMove', character: a, position: vec3(b), duration: Number(c ?? 0) };
    case 'カメラ回転':
      return { type: 'cameraRotate', rotation: vec3(a), duration: Number(b) };
    case '3Dオブジェクト表示':
      return { type: 'propShow', propId: a, instanceId: b, position: vec3(c), scale: d ? vec3(d) : undefined, rotation: e ? vec3(e) : undefined };
    case '3Dオブジェクト非表示':
      return { type: 'propHide', instanceId: a };
    case 'SE再生':
      return { type: 'sePlay', soundId: a, volume: Number(b), duration: optionalNumber(c) };
    case 'SE停止':
      return { type: 'seStop', soundId: a, duration: Number(b) };
    case 'キャラ描画無効':
      return { type: 'characterDrawDisable', character: a };
    case 'キャラ描画有効':
      return { type: 'characterDrawEnable', character: a };
    case 'キャラ表示':
      return { type: 'characterShow', character: a, costumeId: b, expressionSet: c, position: vec3(d), rotation: vec3(e) };
    case '暗転_イン':
    case '暗転_アウト':
    case 'ブラックアウトフロムレフト_アウト': {
      const type = command === '暗転_イン' ? 'fadeIn' : command === '暗転_アウト' ? 'fadeOut' : 'wipeOut';
      return { type, imageId: a, duration: Number(b), color: [Number(c), Number(d), Number(e)], wait: f === '完了待ち' };
    }
    case 'BGM停止':
      return { type: 'bgmStop', cueId: a, trackId: b, duration: optionalNumber(c), parameter: optionalNumber(d) };
    case 'BGM再生':
    case 'BGMクロスフェード再生':
      return { type: command === 'BGM再生' ? 'bgmPlay' : 'bgmCrossfade', cueId: a, trackId: b, volume: Number(c), duration: Number(d) };
    default:
      return undefined;
  }
}

export function parseStoryTimeline(script: string): StoryTimeline {
  const events: StoryEvent[] = [];
  let commandsTotal = 0;
  let time = 0;

  for (const [index, source] of script.split(/\r?\n/).entries()) {
    const line = source.trim();
    if (!line.startsWith('[')) continue;

    commandsTotal++;
    const match = /^\[([^\s\]]+)(?:\s+(.*?))?\]\s*(?:#.*)?$/.exec(line);
    if (!match) continue;

    const command = match[1];
    const args = match[2]?.trim().split(/\s+/) ?? [];
    const action = parseAction(command, args);
    if (!action) continue;

    events.push({ ...action, time, command, args, line: index + 1 });
    if (action.type === 'wait' || ((action.type === 'fadeIn' || action.type === 'fadeOut') && action.wait)) {
      time = Number((time + action.duration).toFixed(9));
    }
  }

  return { duration: time, events, commandsTotal, commandsParsed: events.length };
}
