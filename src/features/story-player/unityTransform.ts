export type Vec3 = { x: number; y: number; z: number };

const DEG_TO_RAD = Math.PI / 180;

export const THREE_EULER_ORDER = 'YXZ';

export function unityPosToThree({ x, y, z }: Vec3): [number, number, number] {
  return [x, y, -z];
}

// Unity applies Z, X, Y in extrinsic order. Three uses intrinsic YXZ.
export function unityEulerDegToThreeRad({ x, y, z }: Vec3): [number, number, number] {
  return [-x * DEG_TO_RAD, -y * DEG_TO_RAD, z * DEG_TO_RAD];
}

export function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

export function lerpVec3(from: Vec3, to: Vec3, t: number): Vec3 {
  return {
    x: lerp(from.x, to.x, t),
    y: lerp(from.y, to.y, t),
    z: lerp(from.z, to.z, t),
  };
}

export function easeProgress(t: number, easeType?: number): number {
  const progress = Math.min(1, Math.max(0, t));

  // Story move commands default to DG.Tweening.Ease.Linear (1).
  switch (easeType) {
    case 2: return 1 - Math.cos(progress * Math.PI / 2);
    case 3: return Math.sin(progress * Math.PI / 2);
    case 4: return (1 - Math.cos(progress * Math.PI)) / 2;
    default: return progress;
  }
}
