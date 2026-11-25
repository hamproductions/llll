import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createToonMaterial } from '../model-viewer/ToonMaterial';
import {
  resolveBackgroundUrl,
  resolveCostumeUrl,
  resolveExpressionUrl,
  resolveMotionUrl,
  resolvePropUrl,
} from './assetMap';
import { BG_CONFIG, CAMERA_CONFIG } from './calibration';
import type { StoryTimeline, Vec3 as TupleVec3 } from './types';
import {
  THREE_EULER_ORDER,
  easeProgress,
  lerpVec3,
  unityEulerDegToThreeRad,
  unityPosToThree,
  type Vec3,
} from './unityTransform';

export interface StoryFrameState {
  time: number;
  duration: number;
  dialogue: { character: string; text: string; voiceId: string } | null;
  fade: { opacity: number; color: [number, number, number]; wipeProgress?: number };
  dof: { active: boolean; focusDistance: number; aperture: number; focalLength: number } | null;
}

interface ExpressionEntry {
  name: string;
  shapes: Record<string, number>;
}

interface CharacterRuntime {
  name: string;
  costumeId: string;
  root: THREE.Group;
  model: THREE.Group;
  bodyPrefix: string;
  facePrefix: string;
  bonesSet: Set<string>;
  headBone: THREE.Object3D | null;
  headBaseRot: THREE.Euler;
  morphTargets: Map<string, { mesh: THREE.Mesh; index: number }>;
  expressions: Map<string, Record<string, number>>;
  mixer: THREE.AnimationMixer;
  retargetedCache: Map<string, {
    intro?: THREE.AnimationClip;
    action?: THREE.AnimationClip;
    loop?: THREE.AnimationClip;
  }>;
}

interface PropRuntime {
  instanceId: string;
  propId: string;
  root: THREE.Group;
}

function toVec3(v: TupleVec3): Vec3 {
  return { x: v[0], y: v[1], z: v[2] };
}

function deriveFacePrefix(bodyPfx: string): string {
  for (let i = 1; i < bodyPfx.length; i++) {
    if (bodyPfx[i] >= 'A' && bodyPfx[i] <= 'Z') return bodyPfx.slice(0, i);
  }
  return bodyPfx;
}

function applyCharacterMaterials(obj: THREE.Object3D): void {
  const meshes: THREE.Mesh[] = [];
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh && !child.name.includes('_outline')) {
      meshes.push(child);
    }
  });

  for (const child of meshes) {
    const meshName = child.name;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    const stdMat = mats[0] as THREE.MeshStandardMaterial | undefined;
    const origMatName = stdMat?.name || '';
    const embeddedMap = stdMat?.map ?? null;

    if (origMatName.includes('EyeHi') || origMatName.includes('Highlight')) {
      child.material = new THREE.MeshBasicMaterial({
        map: embeddedMap,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      child.renderOrder = 2;
      const lensMap = stdMat?.aoMap;
      if (lensMap) {
        const lensMesh = child.clone();
        lensMesh.material = new THREE.MeshBasicMaterial({
          map: lensMap,
          transparent: true,
          blending: THREE.AdditiveBlending,
          opacity: 0.6,
          depthWrite: false,
        });
        lensMesh.renderOrder = 3;
        child.parent?.add(lensMesh);
      }
      continue;
    }

    if (meshName === 'Eye' || meshName.startsWith('Eye_')) {
      if (embeddedMap) {
        embeddedMap.wrapS = THREE.RepeatWrapping;
        embeddedMap.wrapT = THREE.RepeatWrapping;
        child.material = new THREE.MeshBasicMaterial({ map: embeddedMap });
        child.renderOrder = 1;
      }
      continue;
    }

    if (meshName === 'EyeShadow' || meshName.includes('EyeShadow')) {
      child.material = new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.15,
        depthWrite: false,
      });
      child.renderOrder = 5;
      continue;
    }

    if (embeddedMap) {
      embeddedMap.wrapS = THREE.RepeatWrapping;
      embeddedMap.wrapT = THREE.RepeatWrapping;
      const shadowTex = stdMat?.aoMap ?? null;
      if (shadowTex) {
        shadowTex.wrapS = THREE.RepeatWrapping;
        shadowTex.wrapT = THREE.RepeatWrapping;
        child.material = createToonMaterial({ mainTex: embeddedMap, shadowTex });
      } else {
        child.material = new THREE.MeshBasicMaterial({ map: embeddedMap });
      }
    }
  }
}

export class StorySceneEngine {
  private container: HTMLElement;
  private timeline: StoryTimeline;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private gltfLoader = new GLTFLoader();
  private textureLoader = new THREE.TextureLoader();

  private bgMesh: THREE.Mesh;
  private bgMaterial: THREE.MeshBasicMaterial;
  private bgTextures = new Map<string, THREE.Texture>();
  private currentBgId: string | null = null;

  private characters = new Map<string, CharacterRuntime>();
  private motionCache = new Map<string, { animations: THREE.AnimationClip[]; bodyPrefix: string; facePrefix: string }>();
  private propModelCache = new Map<string, THREE.Group>();
  private props = new Map<string, PropRuntime>();

  private state: StoryFrameState;

  constructor(container: HTMLElement, timeline: StoryTimeline) {
    this.container = container;
    this.timeline = timeline;
    this.state = {
      time: 0,
      duration: timeline.duration,
      dialogue: null,
      fade: { opacity: 0, color: [0, 0, 0] },
      dof: null,
    };

    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.setClearColor(0x0b0e14, 1);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    const width = Math.max(1, container.clientWidth || 1280);
    const height = Math.max(1, container.clientHeight || 720);
    this.camera = new THREE.PerspectiveCamera(CAMERA_CONFIG.fov, width / height, CAMERA_CONFIG.near, CAMERA_CONFIG.far);
    this.camera.rotation.order = THREE_EULER_ORDER;
    this.renderer.setSize(width, height, false);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x99aabb, 1.35);
    this.scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xffffff, 0.9);
    dir.position.set(2, 4, 5);
    this.scene.add(dir);

    this.bgMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, alphaTest: 0.01 });
    this.bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(BG_CONFIG.baseWidth, BG_CONFIG.baseHeight), this.bgMaterial);
    this.bgMesh.visible = false;
    this.scene.add(this.bgMesh);
  }

  async init(): Promise<void> {
    const charDefs = new Map<string, { costumeId: string; expressionSet: string }>();
    for (const ev of this.timeline.events) {
      if (ev.type === 'characterShow' && !charDefs.has(ev.character)) {
        charDefs.set(ev.character, { costumeId: ev.costumeId, expressionSet: ev.expressionSet });
      }
    }

    await Promise.all(
      Array.from(charDefs.entries()).map(async ([name, def]) => {
        await this.loadCharacter(name, def.costumeId, def.expressionSet);
      })
    );
  }

  private async loadCharacter(name: string, costumeId: string, expressionSet: string): Promise<void> {
    const gltf = await this.gltfLoader.loadAsync(resolveCostumeUrl(costumeId));
    const root = new THREE.Group();
    root.name = `char_${name}`;
    root.rotation.order = THREE_EULER_ORDER;
    root.visible = false;

    const model = gltf.scene;
    applyCharacterMaterials(model);
    let bodyPrefix = '';
    const bonesSet = new Set<string>();
    const morphTargets = new Map<string, { mesh: THREE.Mesh; index: number }>();

    model.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) {
        bonesSet.add(obj.name);
        if (obj.name.endsWith('_Hips') && !bodyPrefix) {
          bodyPrefix = obj.name.slice(0, obj.name.indexOf('_Hips'));
        }
      }
      if (obj instanceof THREE.Mesh) {
        obj.frustumCulled = false;
        if (obj.morphTargetDictionary && obj.morphTargetInfluences) {
          for (const [mName, idx] of Object.entries(obj.morphTargetDictionary)) {
            morphTargets.set(mName, { mesh: obj, index: idx });
          }
        }
      }
    });

    const facePrefix = deriveFacePrefix(bodyPrefix);
    const headBone = model.getObjectByName(`${bodyPrefix}_Head`) ?? null;
    const headBaseRot = headBone ? headBone.rotation.clone() : new THREE.Euler();

    const expressions = new Map<string, Record<string, number>>();
    try {
      const res = await fetch(resolveExpressionUrl(expressionSet));
      if (res.ok) {
        const json = (await res.json()) as { expressions?: ExpressionEntry[] };
        for (const entry of json.expressions ?? []) {
          expressions.set(entry.name, entry.shapes);
        }
      }
    } catch {
      // ignore missing expression json
    }

    root.add(model);
    this.scene.add(root);

    this.characters.set(name, {
      name,
      costumeId,
      root,
      model,
      bodyPrefix,
      facePrefix,
      bonesSet,
      headBone,
      headBaseRot,
      morphTargets,
      expressions,
      mixer: new THREE.AnimationMixer(model),
      retargetedCache: new Map(),
    });
  }

  private async ensureBackground(backgroundId: string): Promise<THREE.Texture | null> {
    if (this.bgTextures.has(backgroundId)) return this.bgTextures.get(backgroundId)!;
    try {
      const tex = await this.textureLoader.loadAsync(resolveBackgroundUrl(backgroundId));
      tex.colorSpace = THREE.SRGBColorSpace;
      this.bgTextures.set(backgroundId, tex);
      return tex;
    } catch {
      return null;
    }
  }

  private async ensureProp(propId: string, instanceId: string): Promise<PropRuntime | null> {
    const existing = this.props.get(instanceId);
    if (existing) return existing;

    let template = this.propModelCache.get(propId);
    if (!template) {
      try {
        const gltf = await this.gltfLoader.loadAsync(resolvePropUrl(propId));
        template = gltf.scene;
        template.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.frustumCulled = false;
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            const stdMat = mats[0] as THREE.MeshStandardMaterial | undefined;
            if (stdMat?.map) {
              stdMat.map.wrapS = THREE.RepeatWrapping;
              stdMat.map.wrapT = THREE.RepeatWrapping;
              stdMat.map.colorSpace = THREE.SRGBColorSpace;
              obj.material = new THREE.MeshBasicMaterial({
                map: stdMat.map,
                side: THREE.DoubleSide,
              });
            } else if (stdMat) {
              stdMat.side = THREE.DoubleSide;
            }
          }
        });
        this.propModelCache.set(propId, template);
      } catch {
        return null;
      }
    }

    const root = new THREE.Group();
    root.rotation.order = THREE_EULER_ORDER;
    root.add(template.clone(true));
    this.scene.add(root);
    const runtime: PropRuntime = { instanceId, propId, root };
    this.props.set(instanceId, runtime);
    return runtime;
  }

  private async ensureMotion(motionId: string) {
    if (this.motionCache.has(motionId)) return this.motionCache.get(motionId)!;
    try {
      const gltf = await this.gltfLoader.loadAsync(resolveMotionUrl(motionId));
      let bodyPrefix = '';
      gltf.scene.traverse((n) => {
        if (n.name?.endsWith('_Hips') && !bodyPrefix) {
          bodyPrefix = n.name.slice(0, n.name.indexOf('_Hips'));
        }
      });
      const entry = {
        animations: gltf.animations,
        bodyPrefix,
        facePrefix: deriveFacePrefix(bodyPrefix),
      };
      this.motionCache.set(motionId, entry);
      return entry;
    } catch {
      return null;
    }
  }

  private retargetClip(char: CharacterRuntime, clip: THREE.AnimationClip, motionBodyPrefix: string, motionFacePrefix: string): THREE.AnimationClip {
    const tracks: THREE.KeyframeTrack[] = [];
    for (const track of clip.tracks) {
      const [nodeName, ...propParts] = track.name.split('.');
      const prop = `.${propParts.join('.')}`;
      let targetName = '';

      if (motionBodyPrefix && nodeName.startsWith(`${motionBodyPrefix}_`)) {
        const suffix = nodeName.substring(motionBodyPrefix.length + 1);
        if (motionBodyPrefix !== char.bodyPrefix && (suffix.startsWith('SP_') || suffix.startsWith('Hair'))) {
          continue;
        }
        targetName = char.bodyPrefix + nodeName.substring(motionBodyPrefix.length);
      } else if (motionFacePrefix && nodeName.startsWith(`${motionFacePrefix}_`)) {
        if (motionBodyPrefix === char.bodyPrefix) {
          targetName = char.facePrefix + nodeName.substring(motionFacePrefix.length);
        }
      }

      if (targetName && char.bonesSet.has(targetName)) {
        const Ctor = track.constructor as new (name: string, times: ArrayLike<number>, values: ArrayLike<number>) => THREE.KeyframeTrack;
        tracks.push(new Ctor(`${targetName}${prop}`, track.times, track.values));
      } else if (char.bonesSet.has(nodeName)) {
        tracks.push(track);
      }
    }
    return new THREE.AnimationClip(clip.name, clip.duration, tracks);
  }

  private async getRetargetedMotionPhases(char: CharacterRuntime, motionId: string) {
    const cached = char.retargetedCache.get(motionId);
    if (cached) return cached;
    const motion = await this.ensureMotion(motionId);
    if (!motion || motion.animations.length === 0) return null;

    const findPhase = (suffix: string) =>
      motion.animations.find((c) => c.name.endsWith(suffix) && !c.name.includes('breathing') && !c.name.includes('gripsize'));

    const rawI = findPhase('@i');
    const rawA = findPhase('@a');
    const rawL = findPhase('@l') ?? motion.animations[0];

    const phases = {
      intro: rawI ? this.retargetClip(char, rawI, motion.bodyPrefix, motion.facePrefix) : undefined,
      action: rawA ? this.retargetClip(char, rawA, motion.bodyPrefix, motion.facePrefix) : undefined,
      loop: rawL ? this.retargetClip(char, rawL, motion.bodyPrefix, motion.facePrefix) : undefined,
    };
    char.retargetedCache.set(motionId, phases);
    return phases;
  }

  private sampleMotionClip(
    phases: { intro?: THREE.AnimationClip; action?: THREE.AnimationClip; loop?: THREE.AnimationClip },
    elapsed: number
  ): { clip: THREE.AnimationClip; time: number; loop: boolean } | null {
    let rem = Math.max(0, elapsed);
    if (phases.intro && phases.intro.duration > 0.01) {
      if (rem < phases.intro.duration) return { clip: phases.intro, time: rem, loop: false };
      rem -= phases.intro.duration;
    }
    if (phases.action && phases.action.duration > 0.01) {
      if (rem < phases.action.duration) return { clip: phases.action, time: rem, loop: false };
      rem -= phases.action.duration;
    }
    if (phases.loop) {
      const dur = phases.loop.duration > 0.01 ? phases.loop.duration : 1;
      return { clip: phases.loop, time: rem % dur, loop: true };
    }
    return null;
  }

  private applyExpressionBlended(
    char: CharacterRuntime,
    prevId: string | null,
    currId: string | null,
    blend: number,
    timeSec: number,
    charIndex: number
  ): void {
    for (const target of char.morphTargets.values()) {
      if (target.mesh.morphTargetInfluences) {
        target.mesh.morphTargetInfluences[target.index] = 0;
      }
    }

    const resolveTarget = (shapeName: string) => {
      let target = char.morphTargets.get(shapeName);
      if (!target) {
        const suffix = shapeName.split('.').pop()?.toLowerCase() ?? shapeName.toLowerCase();
        for (const [k, v] of char.morphTargets.entries()) {
          if (k.toLowerCase().endsWith(suffix)) {
            target = v;
            break;
          }
        }
      }
      return target;
    };

    const weights = new Map<string, number>();
    const prevShapes = prevId ? char.expressions.get(prevId) : undefined;
    const currShapes = currId ? char.expressions.get(currId) : undefined;

    if (prevShapes && blend < 1) {
      for (const [k, v] of Object.entries(prevShapes)) {
        weights.set(k, (weights.get(k) ?? 0) + (v / 100) * (1 - blend));
      }
    }
    if (currShapes) {
      for (const [k, v] of Object.entries(currShapes)) {
        weights.set(k, (weights.get(k) ?? 0) + (v / 100) * blend);
      }
    }

    for (const [shapeName, w] of weights.entries()) {
      const target = resolveTarget(shapeName);
      if (target?.mesh.morphTargetInfluences) {
        target.mesh.morphTargetInfluences[target.index] = Math.min(1, Math.max(0, w));
      }
    }

    // Subtle periodic eye blink when eyes are not already closed by expression
    const alreadyClosed = Boolean(currId && currId.toLowerCase().includes('close'));
    if (!alreadyClosed) {
      const period = 3.7 + (charIndex % 3) * 0.65;
      const phase = (timeSec + charIndex * 1.3) % period;
      if (phase < 0.14) {
        const blink = Math.sin((phase / 0.14) * Math.PI);
        for (const [k, target] of char.morphTargets.entries()) {
          if ((k.endsWith('Eyelids_Close_L') || k.endsWith('Eyelids_Close_R')) && target.mesh.morphTargetInfluences) {
            target.mesh.morphTargetInfluences[target.index] = Math.max(
              target.mesh.morphTargetInfluences[target.index],
              blink
            );
          }
        }
      }
    }
  }

  async seekTo(timeSec: number): Promise<StoryFrameState> {
    const t = Math.max(0, Math.min(timeSec, this.timeline.duration));

    let camPos: Vec3 = { ...CAMERA_CONFIG.defaultPos };
    let camRot: Vec3 = { ...CAMERA_CONFIG.defaultRot };

    let bgId: string | null = null;
    let bgPos: Vec3 = { x: 0, y: 0, z: 50 };
    let bgScale: [number, number] = [1, 1];

    const charStates = new Map<string, {
      visible: boolean;
      pos: Vec3;
      rot: Vec3;
      prevMotionId: string | null;
      prevMotionStart: number;
      motionId: string | null;
      motionStart: number;
      prevExpressionId: string | null;
      expressionId: string | null;
      expressionStart: number;
      gaze: number | TupleVec3 | null;
    }>();

    const propStates = new Map<string, {
      propId: string;
      visible: boolean;
      pos: Vec3;
      scale: Vec3;
      rot: Vec3;
    }>();

    let fadeOpacity = 0;
    let fadeColor: [number, number, number] = [0, 0, 0];
    let wipeProgress: number | undefined = undefined;
    let dialogue: { character: string; text: string; voiceId: string } | null = null;
    let dialogueTime = -1;
    let dof: StoryFrameState['dof'] = null;

    const getCharState = (name: string) => {
      let s = charStates.get(name);
      if (!s) {
        s = {
          visible: false,
          pos: { x: 0, y: -1, z: -2 },
          rot: { x: 0, y: 180, z: 0 },
          prevMotionId: null,
          prevMotionStart: 0,
          motionId: null,
          motionStart: 0,
          prevExpressionId: null,
          expressionId: null,
          expressionStart: 0,
          gaze: null,
        };
        charStates.set(name, s);
      }
      return s;
    };

    for (const ev of this.timeline.events) {
      if (ev.time > t) break;

      switch (ev.type) {
        case 'cameraMove': {
          const target = toVec3(ev.position);
          if (ev.duration <= 0 || t >= ev.time + ev.duration) {
            camPos = target;
          } else {
            const p = easeProgress((t - ev.time) / ev.duration, ev.easing);
            camPos = lerpVec3(camPos, target, p);
          }
          break;
        }
        case 'cameraRotate': {
          const target = toVec3(ev.rotation);
          if (ev.duration <= 0 || t >= ev.time + ev.duration) {
            camRot = target;
          } else {
            const p = easeProgress((t - ev.time) / ev.duration);
            camRot = lerpVec3(camRot, target, p);
          }
          break;
        }
        case 'backgroundShow': {
          bgId = ev.backgroundId;
          if (ev.position) bgPos = toVec3(ev.position);
          if (ev.scale) bgScale = ev.scale;
          break;
        }
        case 'backgroundMove': {
          const target = toVec3(ev.position);
          if (ev.duration <= 0 || t >= ev.time + ev.duration) {
            bgPos = target;
          } else {
            const p = easeProgress((t - ev.time) / ev.duration);
            bgPos = lerpVec3(bgPos, target, p);
          }
          break;
        }
        case 'characterShow': {
          const s = getCharState(ev.character);
          s.visible = true;
          s.pos = toVec3(ev.position);
          s.rot = toVec3(ev.rotation);
          break;
        }
        case 'characterDrawEnable': {
          getCharState(ev.character).visible = true;
          break;
        }
        case 'characterDrawDisable': {
          getCharState(ev.character).visible = false;
          break;
        }
        case 'characterMove': {
          const s = getCharState(ev.character);
          const target = toVec3(ev.position);
          if (ev.duration <= 0 || t >= ev.time + ev.duration) {
            s.pos = target;
          } else {
            const p = easeProgress((t - ev.time) / ev.duration);
            s.pos = lerpVec3(s.pos, target, p);
          }
          break;
        }
        case 'characterRotate': {
          const s = getCharState(ev.character);
          const target = toVec3(ev.rotation);
          if (ev.duration <= 0 || t >= ev.time + ev.duration) {
            s.rot = target;
          } else {
            const p = easeProgress((t - ev.time) / ev.duration);
            s.rot = lerpVec3(s.rot, target, p);
          }
          break;
        }
        case 'characterMotion': {
          const s = getCharState(ev.character);
          if (s.motionId && s.motionId !== ev.motionId) {
            s.prevMotionId = s.motionId;
            s.prevMotionStart = s.motionStart;
          }
          s.motionId = ev.motionId;
          s.motionStart = ev.time;
          break;
        }
        case 'characterExpression': {
          const s = getCharState(ev.character);
          if (s.expressionId !== ev.expressionId) {
            s.prevExpressionId = s.expressionId;
            s.expressionId = ev.expressionId;
            s.expressionStart = ev.time;
          }
          break;
        }
        case 'characterGaze': {
          getCharState(ev.character).gaze = ev.target;
          break;
        }
        case 'propShow': {
          propStates.set(ev.instanceId, {
            propId: ev.propId,
            visible: true,
            pos: toVec3(ev.position),
            scale: ev.scale ? toVec3(ev.scale) : { x: 1, y: 1, z: 1 },
            rot: ev.rotation ? toVec3(ev.rotation) : { x: 0, y: 0, z: 0 },
          });
          break;
        }
        case 'propHide': {
          const p = propStates.get(ev.instanceId);
          if (p) p.visible = false;
          break;
        }
        case 'fadeIn': {
          fadeColor = ev.color;
          wipeProgress = undefined;
          if (ev.duration <= 0 || t >= ev.time + ev.duration) {
            fadeOpacity = 1;
          } else {
            fadeOpacity = Math.min(1, Math.max(0, (t - ev.time) / ev.duration));
          }
          dialogue = null;
          break;
        }
        case 'fadeOut': {
          fadeColor = ev.color;
          wipeProgress = undefined;
          if (ev.duration <= 0 || t >= ev.time + ev.duration) {
            fadeOpacity = 0;
          } else {
            fadeOpacity = 1 - Math.min(1, Math.max(0, (t - ev.time) / ev.duration));
          }
          break;
        }
        case 'wipeOut': {
          fadeColor = ev.color;
          if (ev.duration <= 0 || t >= ev.time + ev.duration) {
            fadeOpacity = 0;
            wipeProgress = undefined;
          } else {
            fadeOpacity = 1;
            wipeProgress = 1 - Math.min(1, Math.max(0, (t - ev.time) / ev.duration));
          }
          break;
        }
        case 'message': {
          dialogue = { character: ev.character, text: ev.text, voiceId: ev.voiceId };
          dialogueTime = ev.time;
          break;
        }
        case 'depthOfFieldStart': {
          dof = { active: true, focusDistance: ev.focusDistance, aperture: ev.aperture, focalLength: ev.focalLength };
          break;
        }
        case 'depthOfFieldEnd': {
          dof = null;
          break;
        }
      }
    }

    if (dialogue && dialogueTime >= 0 && t - dialogueTime > 12) {
      dialogue = null;
    }

    this.camera.position.set(...unityPosToThree(camPos));
    this.camera.rotation.set(...unityEulerDegToThreeRad(camRot));

    if (bgId) {
      if (this.currentBgId !== bgId) {
        const tex = await this.ensureBackground(bgId);
        if (tex) {
          this.bgMaterial.map = tex;
          this.bgMaterial.needsUpdate = true;
          this.currentBgId = bgId;
        }
      }
      const img = this.bgMaterial.map?.image as { width?: number; height?: number } | undefined;
      const wScale = img?.width ? (img.width / 100) / BG_CONFIG.baseWidth : 1;
      const hScale = img?.height ? (img.height / 100) / BG_CONFIG.baseHeight : 1;
      this.bgMesh.visible = true;
      this.bgMesh.position.set(...unityPosToThree(bgPos));
      this.bgMesh.scale.set(bgScale[0] * wScale, bgScale[1] * hScale, 1);
    } else {
      this.bgMesh.visible = false;
    }

    for (const [instanceId, pState] of propStates.entries()) {
      const runtime = await this.ensureProp(pState.propId, instanceId);
      if (!runtime) continue;
      runtime.root.visible = pState.visible;
      runtime.root.position.set(...unityPosToThree(pState.pos));
      runtime.root.scale.set(pState.scale.x, pState.scale.y, pState.scale.z);
      runtime.root.rotation.set(...unityEulerDegToThreeRad(pState.rot));
      if (pState.visible && pState.propId.includes('buswindow')) {
        runtime.root.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            const mat = obj.material as THREE.MeshBasicMaterial;
            if (mat?.map) {
              mat.map.offset.x = (t * 0.18) % 1;
            }
          }
        });
      }
    }

    let charIndex = 0;
    for (const [name, char] of this.characters.entries()) {
      const idx = charIndex++;
      const cState = charStates.get(name);
      if (!cState) {
        char.root.visible = false;
        continue;
      }
      char.root.visible = cState.visible;
      char.root.position.set(...unityPosToThree(cState.pos));
      const [rx, ry, rz] = unityEulerDegToThreeRad(cState.rot);
      char.root.rotation.set(rx, ry + Math.PI, rz);

      if (cState.visible && cState.motionId) {
        const currPhases = await this.getRetargetedMotionPhases(char, cState.motionId);
        char.mixer.stopAllAction();

        const currElapsed = Math.max(0, t - cState.motionStart);
        const crossfadeDur = 0.28;
        const currSample = currPhases ? this.sampleMotionClip(currPhases, currElapsed) : null;

        if (currSample) {
          const currAct = char.mixer.clipAction(currSample.clip);
          currAct.reset();
          currAct.setLoop(currSample.loop ? THREE.LoopRepeat : THREE.LoopOnce, currSample.loop ? Infinity : 1);
          currAct.clampWhenFinished = true;
          currAct.time = currSample.time;

          let blend = 1;
          if (cState.prevMotionId && currElapsed < crossfadeDur) {
            const prevPhases = await this.getRetargetedMotionPhases(char, cState.prevMotionId);
            const prevSample = prevPhases ? this.sampleMotionClip(prevPhases, Math.max(0, t - cState.prevMotionStart)) : null;
            if (prevSample && prevSample.clip !== currSample.clip) {
              blend = easeProgress(currElapsed / crossfadeDur, 4);
              const prevAct = char.mixer.clipAction(prevSample.clip);
              prevAct.reset();
              prevAct.setLoop(prevSample.loop ? THREE.LoopRepeat : THREE.LoopOnce, prevSample.loop ? Infinity : 1);
              prevAct.clampWhenFinished = true;
              prevAct.time = prevSample.time;
              prevAct.setEffectiveWeight(1 - blend);
              prevAct.play();
            }
          }

          currAct.setEffectiveWeight(blend);
          currAct.play();
          char.mixer.update(0);
        }
      }

      if (cState.visible) {
        const expBlend = cState.prevExpressionId ? Math.min(1, Math.max(0, (t - cState.expressionStart) / 0.15)) : 1;
        this.applyExpressionBlended(char, cState.prevExpressionId, cState.expressionId, expBlend, t, idx);
        if (dialogue && dialogue.character === name && dialogueTime >= 0) {
          const speakElapsed = t - dialogueTime;
          const approxSpeakDur = Math.min(8, Math.max(1.2, dialogue.text.length * 0.11));
          if (speakElapsed >= 0 && speakElapsed < approxSpeakDur) {
            const phase = speakElapsed * 9.5;
            const open = Math.max(0, Math.sin(phase) * 0.55 + Math.sin(phase * 1.7) * 0.35);
            const mouthKeys = ['Mouth_A', 'Mouth_O', 'Mouth_I'];
            const pick = mouthKeys[Math.floor(speakElapsed * 4.5) % mouthKeys.length];
            for (const [k, target] of char.morphTargets.entries()) {
              if (k.endsWith(pick) && target.mesh.morphTargetInfluences) {
                target.mesh.morphTargetInfluences[target.index] = Math.max(
                  target.mesh.morphTargetInfluences[target.index],
                  Math.min(1, open)
                );
              }
            }
          }
        }
        if (char.headBone && cState.gaze !== null) {
          if (typeof cState.gaze === 'number') {
            char.headBone.rotation.y = char.headBaseRot.y + cState.gaze * 0.25;
          } else {
            const dx = cState.gaze[0] - cState.pos.x;
            char.headBone.rotation.y = char.headBaseRot.y + Math.max(-0.35, Math.min(0.35, dx * 0.08));
          }
        }
      }
    }

    this.renderer.render(this.scene, this.camera);

    this.state = {
      time: t,
      duration: this.timeline.duration,
      dialogue,
      fade: { opacity: fadeOpacity, color: fadeColor, wipeProgress },
      dof,
    };
    return this.state;
  }

  getState(): StoryFrameState {
    return this.state;
  }

  resize(width: number, height: number): void {
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    for (const tex of this.bgTextures.values()) tex.dispose();
    this.bgTextures.clear();
    this.bgMaterial.dispose();
    this.bgMesh.geometry.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
