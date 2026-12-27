import { useEffect, useMemo, useRef, useState } from 'react';
import type React from 'react';
import { useData } from 'vike-react/useData';
import { Box, HStack, Stack, styled } from 'styled-system/jsx';
import { Metadata } from '~/components/layout/Metadata';
import { Input } from '~/components/ui/input';
import { Text } from '~/components/ui/text';
import { getAssetUrl, getBgmAudioUrl } from '~/utils/assets';
import type { PageData } from './+data';

type Track = {
  key: string;
  id: string;
  title: string;
  category: string;
  coverPath?: string | null;
  normalPath: string;
  loopPath?: string;
  source: 'v6' | 'old';
};

export function Page() {
  const { catalog, homeBgmSets, offlineBgms, sections } = useData<PageData>();
  const [source, setSource] = useState<'v6' | 'old'>('old');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [selectedKey, setSelectedKey] = useState('');
  const [mode, setMode] = useState<'loop' | 'normal'>('loop');
  const listRef = useRef<HTMLDivElement>(null);

  const v6Tracks = useMemo<Track[]>(
    () =>
      offlineBgms.map((bgm) => ({
        key: `v6-${bgm.id}`,
        id: String(bgm.id).padStart(3, '0'),
        title: bgm.title,
        category: bgm.tag || 'Other',
        coverPath: bgm.coverPath,
        normalPath: bgm.normalPath,
        loopPath: bgm.loopPath,
        source: 'v6'
      })),
    [offlineBgms]
  );

  const oldTracks = useMemo<Track[]>(() => {
    const homeTracks = homeBgmSets.flatMap((set) => [
      ...(set.daytimeAudioFile
        ? [{
            key: `old-home-${set.pairKey}-day`,
            id: set.daytimeAudioFile.replace(/\.(wav|mp3|webm)$/i, ''),
            title: `${set.name} Daytime`,
            category: 'Home',
            normalPath: set.daytimeAudioFile,
            source: 'old' as const
          }]
        : []),
      ...(set.nighttimeAudioFile
        ? [{
            key: `old-home-${set.pairKey}-night`,
            id: set.nighttimeAudioFile.replace(/\.(wav|mp3|webm)$/i, ''),
            title: `${set.name} Nighttime`,
            category: 'Home',
            normalPath: set.nighttimeAudioFile,
            source: 'old' as const
          }]
        : [])
    ]);

    const sectionTracks = sections.flatMap((section) =>
      section.bgms.map((bgm) => ({
        key: `old-${bgm.id}`,
        id: bgm.id.replace(/\.(wav|mp3|webm)$/i, ''),
        title: bgm.displayName,
        category: section.label,
        normalPath: bgm.audioFile,
        source: 'old' as const
      }))
    );

    return [...homeTracks, ...sectionTracks];
  }, [homeBgmSets, sections]);

  const library = source === 'v6' ? v6Tracks : oldTracks;
  const categories = useMemo(() => Array.from(new Set(library.map((track) => track.category))), [library]);

  const tracks = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return library.filter((track) => {
      return (
        (category === 'all' || track.category === category) &&
        (!normalized ||
          track.title.toLowerCase().includes(normalized) ||
          track.category.toLowerCase().includes(normalized) ||
          track.id.toLowerCase().includes(normalized))
      );
    });
  }, [category, library, query]);

  useEffect(() => {
    const first = tracks[0]?.key ?? library[0]?.key ?? '';
    if (!tracks.some((track) => track.key === selectedKey)) {
      setSelectedKey(first);
    }
  }, [library, selectedKey, tracks]);

  useEffect(() => {
    setCategory('all');
    setQuery('');
    setMode(source === 'v6' ? 'loop' : 'normal');
    setSelectedKey((source === 'v6' ? v6Tracks : oldTracks)[0]?.key ?? '');
  }, [oldTracks, source, v6Tracks]);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = 0;
    }
  }, [category, query, source]);

  const selected = library.find((track) => track.key === selectedKey) ?? tracks[0] ?? library[0];
  const selectedAudioPath = selected?.source === 'v6' && mode === 'loop' && selected.loopPath
    ? selected.loopPath
    : selected?.normalPath;
  const selectedAudioUrl = selected && selectedAudioPath
    ? selected.source === 'v6'
      ? getAssetUrl(selectedAudioPath)
      : getBgmAudioUrl(selectedAudioPath)
    : undefined;

  return (
    <>
      <Metadata title="BGM" />
      <Stack gap="4" maxW="7xl" mx="auto" py="4" h={{ base: 'auto', lg: 'calc(100dvh - 32px)' }} overflow={{ base: 'visible', lg: 'hidden' }}>
        <HStack justifyContent="space-between" gap="4" flexWrap="wrap">
          <Stack gap="0">
            <Text fontSize="2xl" fontWeight="black">BGM</Text>
            <Text color="fg.muted" fontSize="sm">
              {source === 'v6' ? 'Offline BGM' : 'BGM'} · {library.length} tracks
            </Text>
          </Stack>
          <Text color="fg.muted" fontSize="sm">
            V6: {catalog.bundleInserted.length} new bundles · {catalog.bundleChangedCount} changed
          </Text>
        </HStack>

        <HStack gap="2">
          <Tab active={source === 'old'} onClick={() => setSource('old')}>BGM</Tab>
          <Tab active={source === 'v6'} onClick={() => setSource('v6')}>Offline BGM</Tab>
        </HStack>

        {selected ? (
          <styled.div
            display="grid"
            gridTemplateColumns={{ base: 'minmax(0, 1fr)', md: 'minmax(240px, 320px) minmax(0, 1fr)' }}
            gap="16px"
            alignItems="start"
            h={{ base: 'auto', md: 'calc(100dvh - 164px)' }}
            minH="380px"
            minW="0"
          >
            <Box
              display={{ base: 'flex', md: 'block' }}
              alignItems="center"
              borderWidth="1px"
              borderColor="border.default"
              borderRadius="lg"
              overflow="hidden"
              bg="bg.subtle"
            >
              {selected.coverPath ? (
                <styled.img
                  src={getAssetUrl(selected.coverPath)}
                  alt={selected.title}
                  display="block"
                  w={{ base: '96px', md: 'full' }}
                  maxW="320px"
                  aspectRatio="1 / 1"
                  objectFit="cover"
                />
              ) : (
                <styled.div
                  display="grid"
                  placeItems="center"
                  flexShrink="0"
                  w={{ base: '96px', md: 'full' }}
                  maxW="320px"
                  aspectRatio="1 / 1"
                  bg="bg.emphasized"
                >
                  <Text fontSize={{ base: 'xl', md: '4xl' }} fontWeight="black">BGM</Text>
                </styled.div>
              )}
              <Stack gap="2" p="4" minW="0">
                <Text color="fg.muted" fontSize="sm" overflowWrap="anywhere">{selected.id} · {selected.category}</Text>
                <Text fontSize="xl" fontWeight="black" lineClamp="2">{selected.title}</Text>
              </Stack>
            </Box>

            <styled.div
              style={{
                display: 'grid',
                gridTemplateRows: 'auto minmax(0, 1fr)',
                gap: '16px',
                minWidth: 0,
                minHeight: 0,
                overflow: 'hidden'
              }}
              h={{ base: 'auto', md: 'full' }}
            >
              <Box borderWidth="1px" borderColor="border.default" borderRadius="lg" p="4" bg="bg.default">
                <Stack gap="4">
                  {selected.source === 'v6' ? (
                    <HStack gap="2">
                      <Tab active={mode === 'loop'} onClick={() => setMode('loop')}>Loop x2 fade</Tab>
                      <Tab active={mode === 'normal'} onClick={() => setMode('normal')}>Non-loop</Tab>
                    </HStack>
                  ) : null}
                  <styled.audio
                    key={`${selected.key}-${mode}`}
                    controls
                    loop={selected.source === 'old'}
                    preload="metadata"
                    src={selectedAudioUrl}
                    style={{ width: '100%' }}
                  />
                </Stack>
              </Box>

              <Box borderWidth="1px" borderColor="border.default" borderRadius="lg" p="3" minH={0} overflow="hidden" bg="bg.default">
                <Stack gap="3" h="full" minH={0}>
                  <HStack gap="3" alignItems="center" flexWrap={{ base: 'wrap', md: 'nowrap' }}>
                    <Box flex="1" minW={0}>
                      <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search BGM" />
                    </Box>
                    <styled.select
                      value={category}
                      onChange={(event) => setCategory(event.currentTarget.value)}
                      style={{
                        width: 'min(220px, 100%)',
                        height: '40px',
                        padding: '0 10px',
                        borderRadius: '6px',
                        border: '1px solid var(--colors-border-default)',
                        background: 'var(--colors-bg-default)'
                      }}
                    >
                      <option value="all">All categories</option>
                      {categories.map((item) => (
                        <option key={item} value={item}>{item}</option>
                      ))}
                    </styled.select>
                  </HStack>

                  <styled.div
                    ref={listRef}
                    maxH={{ base: '60dvh', md: 'none' }}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                      flex: 1,
                      minHeight: 0,
                      overflowY: 'auto',
                      paddingRight: '4px'
                    }}
                  >
                    {tracks.map((track) => (
                      <styled.button
                        key={track.key}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '40px minmax(0, 1fr) auto',
                          gap: '12px',
                          alignItems: 'center',
                          width: '100%',
                          padding: '8px',
                          border: 0,
                          borderRadius: '6px',
                          cursor: 'pointer',
                          textAlign: 'left',
                          background: track.key === selected.key ? 'var(--colors-bg-emphasized)' : 'transparent'
                        }}
                        onClick={() => setSelectedKey(track.key)}
                      >
                        {track.coverPath ? (
                          <styled.img
                            src={getAssetUrl(track.coverPath)}
                            alt=""
                            style={{ width: '40px', height: '40px', borderRadius: '4px', objectFit: 'cover' }}
                          />
                        ) : (
                          <Box w="40px" h="40px" borderRadius="md" bg="bg.subtle" />
                        )}
                        <Stack gap="0" minW={0}>
                          <Text fontSize="sm" fontWeight="bold" lineClamp="1">{track.title}</Text>
                          <Text fontSize="xs" color="fg.muted" lineClamp="1">{track.category}</Text>
                        </Stack>
                        <Text fontSize="xs" color="fg.muted" textAlign="right">{track.id}</Text>
                      </styled.button>
                    ))}
                  </styled.div>
                </Stack>
              </Box>
            </styled.div>
          </styled.div>
        ) : null}
      </Stack>
    </>
  );
}

function Tab({ active, children, onClick }: { active: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <styled.button
      style={{
        padding: '8px 12px',
        borderRadius: '6px',
        border: '1px solid var(--colors-border-default)',
        cursor: 'pointer',
        fontWeight: active ? 700 : 400,
        background: active ? 'var(--colors-bg-emphasized)' : 'transparent'
      }}
      onClick={onClick}
    >
      {children}
    </styled.button>
  );
}
