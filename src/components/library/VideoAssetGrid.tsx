import { useState } from 'react';
import { Box, Grid, HStack, Stack } from 'styled-system/jsx';
import { Badge } from '~/components/ui/badge';
import { Text } from '~/components/ui/text';
import { getAppAssetUrl } from '~/utils/assets';
import type { MediaAssetEntry } from '~/utils/mediaAssetPages';

function formatSize(size: number) {
  if (size >= 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`;
  if (size >= 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${size} B`;
}

function VideoTile({ entry }: { entry: MediaAssetEntry }) {
  const [failed, setFailed] = useState(false);

  return (
    <Box borderWidth="1px" borderRadius="lg" overflow="hidden" bg="bg.default">
      <Box bg="bg.subtle" display="flex" alignItems="center" justifyContent="center">
        {failed ? (
          <Text p="4" textAlign="center" fontSize="xs" color="fg.muted" overflowWrap="anywhere">
            {entry.label}
          </Text>
        ) : (
          <video
            controls
            preload="none"
            src={getAppAssetUrl(entry.assetPath)}
            onError={() => setFailed(true)}
            style={{ width: '100%', aspectRatio: '16 / 9', display: 'block', background: '#000' }}
          />
        )}
      </Box>
      <Stack gap="2" p="3">
        <Text fontFamily="mono" fontSize="xs" fontWeight="bold" overflowWrap="anywhere">
          {entry.label}
        </Text>
        <HStack gap="2" flexWrap="wrap">
          <Badge colorPalette={failed ? 'red' : 'green'}>{failed ? 'not uploaded' : entry.outputExt}</Badge>
          <Badge colorPalette="gray">{formatSize(entry.size)}</Badge>
          {entry.categories.slice(0, 3).map((category) => (
            <Badge key={category} colorPalette="gray">
              {category}
            </Badge>
          ))}
        </HStack>
      </Stack>
    </Box>
  );
}

export function VideoAssetGrid({ entries }: { entries: MediaAssetEntry[] }) {
  return (
    <Grid gridTemplateColumns={{ base: '1fr', md: 'repeat(2, 1fr)', xl: 'repeat(3, 1fr)' }} gap="4">
      {entries.map((entry) => (
        <VideoTile key={`${entry.familyKey}-${entry.uid}`} entry={entry} />
      ))}
    </Grid>
  );
}
