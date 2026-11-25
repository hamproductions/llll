export type Vec2 = [number, number];
export type Vec3 = [number, number, number];

export type StoryAction =
  | { type: 'wait'; duration: number }
  | { type: 'characterMotion'; character: string; motionId: string; mode: number }
  | { type: 'characterExpression'; character: string; expressionId: string }
  | { type: 'message'; character: string; voiceId: string; text: string; duration?: number }
  | { type: 'cameraMove'; position: Vec3; duration: number; easing?: number }
  | { type: 'backgroundMove'; position: Vec3; duration: number }
  | { type: 'depthOfFieldStart'; focusDistance: number; aperture: number; focalLength: number }
  | { type: 'depthOfFieldEnd' }
  | { type: 'characterGaze'; character: string; target: number | Vec3 }
  | { type: 'backgroundShow'; backgroundId: string; position?: Vec3; scale?: Vec2; duration?: number }
  | { type: 'characterRotate'; character: string; rotation: Vec3; duration: number }
  | { type: 'characterMove'; character: string; position: Vec3; duration: number; rotation?: Vec3 }
  | { type: 'cameraRotate'; rotation: Vec3; duration: number }
  | { type: 'propShow'; propId: string; instanceId: string; position: Vec3; scale?: Vec3; rotation?: Vec3 }
  | { type: 'propHide'; instanceId: string }
  | { type: 'sePlay'; soundId: string; volume: number; duration?: number }
  | { type: 'seStop'; soundId: string; duration: number }
  | { type: 'characterDrawDisable' | 'characterDrawEnable'; character: string }
  | { type: 'characterShow'; character: string; costumeId: string; expressionSet: string; position: Vec3; rotation: Vec3 }
  | { type: 'fadeIn' | 'fadeOut' | 'wipeOut'; imageId: string; duration: number; color: Vec3; wait: boolean }
  | { type: 'bgmStop'; cueId?: string; trackId?: string; duration?: number; parameter?: number }
  | { type: 'bgmPlay' | 'bgmCrossfade'; cueId: string; trackId: string; volume: number; duration: number };

export type StoryEvent = StoryAction & {
  time: number;
  line: number;
  command: string;
  args: string[];
};

export interface StoryTimeline {
  duration: number;
  events: StoryEvent[];
  commandsTotal: number;
  commandsParsed: number;
}
