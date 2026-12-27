import { Component, Suspense, useEffect, useMemo, useRef, useState, useCallback, type ReactNode } from 'react';
import * as THREE from 'three';
import { useLoader } from '@react-three/fiber';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Box, HStack, Stack } from 'styled-system/jsx';
import { Button } from '~/components/ui/button';
import { Text } from '~/components/ui/text';
import { Viewport } from './Viewport';
import { ViewerMessage } from './ViewerMessage';
import { CharacterModel, type CharacterModelHandle } from './CharacterModel';
import { createToonMaterial } from './ToonMaterial';
import type { Asset3D } from '~/pages/model-viewer/+data';
import { get3dAssetUrl } from '~/utils/assets';

class ModelErrorBoundary extends Component<{ children: ReactNode; resetKey?: string; onError: () => void }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() { return { hasError: true }; }
  componentDidCatch() { this.props.onError(); }
  componentDidUpdate(prevProps: { resetKey?: string }) {
    if (prevProps.resetKey !== this.props.resetKey) this.setState({ hasError: false });
  }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

type BgMode = 'dark' | 'light' | 'transparent';
type CameraMode = 'orbit' | 'fps' | 'turntable';

const CAMERA_MODE_LABELS: Record<CameraMode, string> = {
  orbit: 'Orbit',
  fps: 'WASD',
  turntable: 'Spin'
};


const CATEGORY_LABELS: Record<string, string> = {
  all: 'All',
  costume: 'Costume',
  stage: 'Stage',
  prop: 'Prop',
  item: 'Item',
  ppadv: 'Story Prop',
  unknown: 'Other'
};

interface ViewerUIProps {
  assets: Asset3D[];
  categories: string[];
}


function getDisplayName(asset: Asset3D): string {
  const meta = asset.metadata;
  if (asset.category === 'costume') {
    const charName = meta.characterName || meta.characterNameJp || '';
    const costumeName = meta.costumeName || '';
    if (charName && costumeName) return `${charName} - ${costumeName}`;
    if (charName) return `${charName}`;
  }
  if (meta.assetName && typeof meta.assetName === 'string') {
    return meta.assetName;
  }
  return asset.label.replace(/^3d_(costume|stage|prop|item)_/, '').replace(/[_-]+/g, ' ');
}

function resolveModelUrl(asset: Asset3D): string {
  if (asset.category === 'unknown') {
    return `/3d/${asset.glbPath}`;
  }
  return get3dAssetUrl(asset.glbPath);
}

function EnvironmentRoom() {
  const envAssetUrl = get3dAssetUrl('stage/3d_stage_03/3d_stage_03.glb');
  const envTextureDir = get3dAssetUrl('stage/3d_stage_03/');
  const [envTexMap, setEnvTexMap] = useState<Record<string, Record<string, string>> | null>(null);

  useEffect(() => {
    const texJsonUrl = get3dAssetUrl('stage/3d_stage_03/textures.json');
    fetch(texJsonUrl)
      .then((r) => r.json())
      .then(setEnvTexMap)
      .catch(() => setEnvTexMap({}));
  }, []);

  if (!envTexMap) return null;

  return (
    <CharacterModel
      url={envAssetUrl}
      textureDir={envTextureDir}
      textureMap={envTexMap}
    />
  );
}

function getInitialAssetId(assets: Asset3D[]): string {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');
    if (id && assets.find(a => a.id === id)) return id;
    const search = params.get('q');
    if (search) {
      const q = search.toLowerCase();
      const match = assets.find(a =>
        a.label.toLowerCase().includes(q) ||
        (a.metadata.characterName && String(a.metadata.characterName).toLowerCase().includes(q)) ||
        (a.metadata.costumeName && String(a.metadata.costumeName).toLowerCase().includes(q))
      );
      if (match) return match.id;
    }
  }
  const kaho = assets.find(a => a.id === '3d_costume_1001103101');
  return kaho?.id ?? assets[0]?.id ?? '';
}

export function ViewerUI({ assets, categories }: ViewerUIProps) {
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAssetId, setSelectedAssetId] = useState(() => getInitialAssetId(assets));
  const [bgMode, setBgMode] = useState<BgMode>('dark');
  const [showGrid, setShowGrid] = useState(true);
  const modelRef = useRef<CharacterModelHandle>(null);
  const [failedAssetId, setFailedAssetId] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [canLockPointer, setCanLockPointer] = useState(true);

  useEffect(() => setCanLockPointer('requestPointerLock' in HTMLElement.prototype), []);

  const filteredAssets = useMemo(() => {
    let filtered = assets;
    if (activeCategory !== 'all') {
      filtered = filtered.filter((a) => a.category === activeCategory);
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (a) =>
          a.label.toLowerCase().includes(q) ||
          getDisplayName(a).toLowerCase().includes(q) ||
          (a.metadata.characterName && String(a.metadata.characterName).toLowerCase().includes(q)) ||
          (a.metadata.costumeName && String(a.metadata.costumeName).toLowerCase().includes(q)) ||
          (a.metadata.stageName && String(a.metadata.stageName).toLowerCase().includes(q))
      );
    }
    return filtered;
  }, [assets, activeCategory, searchQuery]);

  const selectedAsset = useMemo(
    () => assets.find((a) => a.id === selectedAssetId) ?? filteredAssets[0] ?? null,
    [assets, filteredAssets, selectedAssetId]
  );

  const modelUrl = selectedAsset ? resolveModelUrl(selectedAsset) : null;

  const textureDir = selectedAsset
    ? selectedAsset.category === 'unknown'
      ? `/3d/${selectedAsset.textureDir}`
      : get3dAssetUrl(selectedAsset.textureDir)
    : undefined;

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: assets.length };
    for (const a of assets) {
      counts[a.category] = (counts[a.category] || 0) + 1;
    }
    return counts;
  }, [assets]);


  const [meshToggles, setMeshToggles] = useState<Record<string, boolean>>({});
  const TOGGLEABLE = ['Loafer', 'IndoorShoes'];
  const DEFAULT_HIDDEN = ['IndoorShoes'];

  useEffect(() => {
    const handle = modelRef.current;
    if (!handle) return;
    const timeout = window.setTimeout(() => {
      const names = handle.getMeshNames?.() ?? [];
      const toggleable = names.filter(n => TOGGLEABLE.includes(n));
      if (toggleable.length > 0) {
        const state: Record<string, boolean> = {};
        for (const n of toggleable) {
          state[n] = !DEFAULT_HIDDEN.includes(n);
          handle.setMeshVisible(n, state[n]);
        }
        setMeshToggles(state);
      } else {
        setMeshToggles({});
      }
    }, 200);
    return () => window.clearTimeout(timeout);
  }, [selectedAssetId]);

  const [fitTarget, setFitTarget] = useState<{ center: THREE.Vector3; size: THREE.Vector3 } | null>(null);

  useEffect(() => {
    setFitTarget(null);
    const timeout = window.setTimeout(() => {
      const bounds = modelRef.current?.getBounds?.();
      if (bounds) setFitTarget(bounds);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [selectedAssetId]);


  interface ExpressionDef { name: string; description?: string; shapes: Record<string, number> }
  const [expressionDefs, setExpressionDefs] = useState<ExpressionDef[]>([]);
  const [activeExpressionDef, setActiveExpressionDef] = useState<string | null>(null);

  useEffect(() => {
    setExpressionDefs([]);
    setActiveExpressionDef(null);
    if (selectedAsset?.category !== 'costume') return;
    const charName = selectedAsset.metadata.characterName;
    if (!charName) return;
    const url = get3dAssetUrl(`animations/${String(charName).toLowerCase()}_expressions.json`);
    fetch(url)
      .then(r => r.json())
      .then((data: { expressions: ExpressionDef[] }) => {
        setExpressionDefs(data.expressions);
      })
      .catch(() => {});
  }, [selectedAsset]);


  interface MotionDef { id: string; description: string | null }
  const [motionDefs, setMotionDefs] = useState<MotionDef[]>([]);
  const [activeMotion, setActiveMotion] = useState<string | null>(null);

  useEffect(() => {
    setMotionDefs([]);
    setActiveMotion(null);
    if (selectedAsset?.category !== 'costume') return;

    // Load both: metadata (descriptions) + available manifest (what's exported)
    const metaUrl = get3dAssetUrl('metadata/motions.json');
    const availUrl = get3dAssetUrl('motions/manifest.json');

    Promise.all([
      fetch(metaUrl).then(r => r.ok ? r.json() : []),
      fetch(availUrl).then(r => r.ok ? r.json() : []).catch(() => []),
    ]).then(([meta, available]: [Array<{ id: string; description: string | null; count?: number }>, string[]]) => {
      const availSet = new Set(available);
      const list = availSet.size > 0
        ? meta.filter(m => availSet.has(m.id))
        : meta;
      const sorted = list.sort((a, b) => (b.count ?? 0) - (a.count ?? 0));
      setMotionDefs(sorted);

      // Auto-play motion from URL param or default to 通常立ち
      const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
      const motParam = params?.get('mot');
      const autoMot = motParam
        ? sorted.find(m => m.id === motParam || m.description === motParam)
        : sorted.find(m => m.description === '通常立ち');
      if (autoMot) {
        let retries = 0;
        const tryPlay = () => {
          if (modelRef.current?.loadMotionGlb) {
            const motUrl = get3dAssetUrl(`motions/${autoMot.id}.glb`);
            modelRef.current.loadMotionGlb(motUrl);
            setActiveMotion(autoMot.id);
          } else if (retries++ < 20) {
            setTimeout(tryPlay, 300);
          }
        };
        setTimeout(tryPlay, 300);
      }
    }).catch(() => {});
  }, [selectedAsset?.category]);

  const defaultCameraMode = useCallback((): CameraMode => {
    if (selectedAsset?.category === 'stage') return canLockPointer ? 'fps' : 'orbit';
    if (selectedAsset?.category === 'prop' || selectedAsset?.category === 'item') return 'turntable';
    return 'orbit';
  }, [selectedAsset?.category, canLockPointer]);
  const [cameraMode, setCameraMode] = useState<CameraMode>(defaultCameraMode());

  useEffect(() => {
    setCameraMode(defaultCameraMode());
  }, [selectedAsset?.category, defaultCameraMode]);

  return (
    <HStack w="full" h={{ base: 'auto', lg: 'calc(100vh - 64px)' }} minH={{ lg: 'calc(100vh - 64px)' }} gap="0" alignItems="stretch" flexDirection={{ base: 'column', lg: 'row' }}>
      <Box flex={{ base: 'none', lg: '1' }} position="relative" h={{ base: '35vh', lg: 'auto' }}>
        <Viewport bgMode={bgMode} showGrid={showGrid} cameraMode={cameraMode} resetKey={selectedAssetId} fitTarget={selectedAsset?.category !== 'stage' ? fitTarget : null}>
          <Suspense fallback={null}>
            {/* TODO: environment room disabled until scale matching is resolved
            {selectedAsset?.category !== 'stage' && (
              <ModelErrorBoundary resetKey="env">
                <EnvironmentRoom />
              </ModelErrorBoundary>
            )}
            */}
            <ModelErrorBoundary
              resetKey={`${selectedAssetId}-${attempt}`}
              onError={() => setFailedAssetId(selectedAssetId)}
            >
              {modelUrl ? (
                <CharacterModel
                  ref={modelRef}
                  url={modelUrl}
                  extraUrls={selectedAsset?.extraGlbs?.map(g =>
                    selectedAsset.category === 'unknown' ? `/3d/${g}` : get3dAssetUrl(g)
                  )}
                  textureDir={textureDir}
                  textureFiles={selectedAsset?.textures}
                  textureMap={selectedAsset?.textureMap}
                />
              ) : null}
            </ModelErrorBoundary>
          </Suspense>
        </Viewport>
        {modelUrl && failedAssetId === selectedAssetId && (
          <ViewerMessage
            text="This model did not load. Check your connection."
            onRetry={() => {
              useLoader.clear(GLTFLoader, modelUrl);
              setFailedAssetId(null);
              setAttempt((count) => count + 1);
            }}
          />
        )}
      </Box>

      <Stack
        w={{ base: 'full', lg: '360px' }}
        p="4"
        gap="3"
        borderLeftWidth={{ base: '0', lg: '1px' }}
        borderTopWidth={{ base: '1px', lg: '0' }}
        borderColor="border.default"
        overflowY="auto"
        bg="bg.default"
        display="flex"
        flex={{ base: '1', lg: 'none' }}
        maxH={{ base: 'calc(65vh - 64px)', lg: 'none' }}
      >
        <Text fontWeight="bold" fontSize="lg">
          {selectedAsset ? getDisplayName(selectedAsset) : 'No model'}
        </Text>

        {/* Category tabs */}
        <HStack gap="1" flexWrap="wrap">
          {['all', ...categories].map((cat) => (
            <Button
              key={cat}
              size="xs"
              variant={activeCategory === cat ? 'solid' : 'ghost'}
              onClick={() => setActiveCategory(cat)}
            >
              {CATEGORY_LABELS[cat] || cat} ({categoryCounts[cat] || 0})
            </Button>
          ))}
        </HStack>

        {/* Search */}
        <input
          type="text"
          placeholder="Search models..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{
            padding: '6px 10px',
            fontSize: '13px',
            borderRadius: '6px',
            border: '1px solid var(--colors-border-default)',
            background: 'var(--colors-bg-subtle)',
            color: 'var(--colors-fg-default)',
            outline: 'none',
            width: '100%',
            minWidth: 0,
            boxSizing: 'border-box' as const
          }}
        />

        {/* Model list */}
        <Stack gap="1" maxH={{ base: '40vh', lg: '300px' }} minH="150px" overflowY="auto">
          {filteredAssets.length === 0 && (
            <Text fontSize="sm" color="fg.muted">No models found</Text>
          )}
          {[...filteredAssets].sort((a, b) => a.category.localeCompare(b.category) || a.id.localeCompare(b.id)).map((asset) => (
            <Button
              key={asset.id}
              size="xs"
              variant={selectedAsset?.id === asset.id ? 'solid' : 'ghost'}
              justifyContent="flex-start"
              textAlign="left"
              overflow="hidden"
              whiteSpace="nowrap"
              onClick={() => {
                setSelectedAssetId(asset.id);
                setActiveExpressionDef(null);
                setActiveMotion(null);
                const url = new URL(window.location.href);
                url.searchParams.set('id', asset.id);
                url.searchParams.delete('mot');
                window.history.replaceState({}, '', url.toString());
              }}
            >
              <Text fontSize="xs" truncate>{getDisplayName(asset)}</Text>
            </Button>
          ))}
        </Stack>


        {expressionDefs.length > 0 && (
          <Stack gap="2">
            <Text fontWeight="semibold" fontSize="sm">Expressions ({expressionDefs.length})</Text>
            <Stack gap="1" maxH="200px" overflowY="auto">
              {expressionDefs.map((expr) => {
                const label = expr.description
                  ? `${expr.description} (${expr.name})`
                  : expr.name.replace(/^.*?_/, '').replace(/_/g, ' ');
                return (
                  <Button
                    key={expr.name}
                    size="xs"
                    variant={activeExpressionDef === expr.name ? 'solid' : 'outline'}
                    justifyContent="flex-start"
                    title={expr.name}
                    onClick={() => {
                      const controller = modelRef.current?.expressionController;
                      if (!controller) return;
                      controller.reset();
                      if (activeExpressionDef === expr.name) {
                        setActiveExpressionDef(null);
                        return;
                      }
                      for (const [shapeName, weight] of Object.entries(expr.shapes)) {
                        controller.setBlendShape(shapeName, weight);
                      }
                      setActiveExpressionDef(expr.name);
                    }}
                  >
                    <Text fontSize="xs" truncate>{label}</Text>
                  </Button>
                );
              })}
            </Stack>
          </Stack>
        )}

        {Object.keys(meshToggles).length > 0 && (
          <Stack gap="2">
            <Text fontWeight="semibold" fontSize="sm">Parts</Text>
            <HStack gap="2" flexWrap="wrap">
              {Object.entries(meshToggles).map(([name, visible]) => (
                <Button
                  key={name}
                  size="xs"
                  variant={visible ? 'solid' : 'outline'}
                  onClick={() => {
                    const next = !visible;
                    modelRef.current?.setMeshVisible(name, next);
                    setMeshToggles(prev => ({ ...prev, [name]: next }));
                  }}
                >
                  {name}
                </Button>
              ))}
            </HStack>
          </Stack>
        )}



        {motionDefs.length > 0 && selectedAsset?.category === 'costume' && (
          <Stack gap="2">
            <Text fontWeight="semibold" fontSize="sm">Motion ({motionDefs.length})</Text>
            <Stack gap="1" maxH="200px" overflowY="auto">
              {motionDefs.map((mot) => (
                <Button
                  key={mot.id}
                  size="xs"
                  variant={activeMotion === mot.id ? 'solid' : 'outline'}
                  justifyContent="flex-start"
                  onClick={() => {
                    if (activeMotion === mot.id) {
                      modelRef.current?.stopAnimation();
                      setActiveMotion(null);
                      const u = new URL(window.location.href); u.searchParams.delete('mot'); window.history.replaceState({}, '', u.toString());
                      return;
                    }
                    const motUrl = get3dAssetUrl(`motions/${mot.id}.glb`);
                    modelRef.current?.loadMotionGlb(motUrl);
                    setActiveMotion(mot.id);
                    const u = new URL(window.location.href); u.searchParams.set('mot', mot.id); window.history.replaceState({}, '', u.toString());
                  }}
                >
                  <Text fontSize="xs" truncate>{mot.description || mot.id}</Text>
                </Button>
              ))}
            </Stack>
          </Stack>
        )}


        <Stack gap="2">
          <Text fontWeight="semibold" fontSize="sm">Camera</Text>
          <HStack gap="2" flexWrap="wrap">
            {(['orbit', 'turntable', ...(canLockPointer ? ['fps'] : [])] as CameraMode[]).map((mode) => (
              <Button
                key={mode}
                size="xs"
                variant={cameraMode === mode ? 'solid' : 'outline'}
                onClick={() => setCameraMode(mode)}
              >
                {CAMERA_MODE_LABELS[mode]}
              </Button>
            ))}
          </HStack>
          {cameraMode === 'fps' && (
            <Text fontSize="xs" color="fg.muted">
              Click to look. WASD move. Space/Q up/down. Shift sprint.
            </Text>
          )}
        </Stack>

        <Stack gap="2">
          <Text fontWeight="semibold" fontSize="sm">Background</Text>
          <HStack gap="2" flexWrap="wrap">
            {(['dark', 'light', 'transparent'] as BgMode[]).map((mode) => (
              <Button
                key={mode}
                size="xs"
                variant={bgMode === mode ? 'solid' : 'outline'}
                onClick={() => setBgMode(mode)}
              >
                {mode}
              </Button>
            ))}
            <Button size="xs" variant={showGrid ? 'solid' : 'outline'} onClick={() => setShowGrid(!showGrid)}>
              Grid
            </Button>
          </HStack>
        </Stack>

        <Stack gap="2">
          <Text fontWeight="semibold" fontSize="sm">Shader</Text>
          <HStack gap="2" flexWrap="wrap">
            <Button size="xs" variant="outline" onClick={() => {
              const group = modelRef.current?.group;
              if (!group) return;
              group.traverse((child) => {
                if (!(child instanceof THREE.Mesh)) return;
                const ud = child.material?.userData;
                if (!ud?.toonShadowTex) return;
                if (ud.isToon) {
                  const flat = new THREE.MeshBasicMaterial({ map: ud.toonMainTex });
                  flat.userData = { ...ud, isToon: false };
                  child.material = flat;
                } else {
                  const toon = createToonMaterial({ mainTex: ud.toonMainTex, shadowTex: ud.toonShadowTex });
                  toon.userData = { ...ud, isToon: true };
                  child.material = toon;
                }
              });
            }}>
              Toggle Toon
            </Button>
          </HStack>
        </Stack>
      </Stack>
    </HStack>
  );
}
