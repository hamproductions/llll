import { useState } from 'react';
import { Box, Grid, HStack, Stack, styled } from 'styled-system/jsx';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Text } from '~/components/ui/text';
import { getAppAssetUrl } from '~/utils/assets';
import type { VisualAssetEntry } from '~/utils/visualAssetPages';

function formatSize(size: number) {
  if (size >= 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`;
  if (size >= 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${size} B`;
}

function AssetTile({ entry }: { entry: VisualAssetEntry }) {
  const [failed, setFailed] = useState(false);

  return (
    <Box borderWidth="1px" borderRadius="lg" overflow="hidden" bg="bg.default">
      <Box h="180px" bg="bg.subtle" display="flex" alignItems="center" justifyContent="center">
        {failed ? (
          <Text px="3" textAlign="center" fontSize="xs" color="fg.muted" overflowWrap="anywhere">
            {entry.label}
          </Text>
        ) : (
          <styled.img
            src={getAppAssetUrl(entry.assetPath)}
            alt={entry.label}
            loading="lazy"
            maxW="full"
            maxH="full"
            objectFit="contain"
            onError={() => setFailed(true)}
          />
        )}
      </Box>
      <Stack gap="2" p="3">
        <Text fontFamily="mono" fontSize="xs" fontWeight="bold" overflowWrap="anywhere">
          {entry.label}
        </Text>
        <HStack gap="2" flexWrap="wrap">
          <Badge colorPalette={failed ? 'red' : 'green'}>{failed ? 'not uploaded' : 'image'}</Badge>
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

const PAGE_SIZE = 120;

export function VisualAssetGrid({ entries }: { entries: VisualAssetEntry[] }) {
  const [limit, setLimit] = useState(PAGE_SIZE);
  const remaining = entries.length - limit;

  return (
    <Stack gap="4">
      <Grid gridTemplateColumns={{ base: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)', xl: 'repeat(6, 1fr)' }} gap="4">
        {entries.slice(0, limit).map((entry) => (
          <AssetTile key={`${entry.familyKey}-${entry.uid}`} entry={entry} />
        ))}
      </Grid>
      {remaining > 0 && (
        <Button variant="outline" alignSelf="center" onClick={() => setLimit(limit + PAGE_SIZE)}>
          Show more ({remaining.toLocaleString('en')} left)
        </Button>
      )}
    </Stack>
  );
}
