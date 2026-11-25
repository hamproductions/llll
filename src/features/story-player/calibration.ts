import type { Vec3 } from './unityTransform';

export const CAMERA_CONFIG = {
  // story_main_10300101.txt:70,80 put the subject 2 m and 5.2 m away.
  // At 10.5° vertical FOV, the frame spans 0.37 m and 0.96 m at those depths.
  fov: 10.5,
  near: 0.01,
  far: 1000,
  defaultPos: { x: 0, y: 0, z: -10 } satisfies Vec3,
  defaultRot: { x: 0, y: 0, z: 0 } satisfies Vec3,
};

export const BG_CONFIG = {
  // Standard story sprites such as story_bg_image_050: 1940 × 1100 at 100 px/unit.
  // Panoramic sprites can have different native dimensions.
  baseWidth: 19.4,
  baseHeight: 11,
};
