import { useData } from 'vike-react/useData';
import { Grid, Stack, styled } from 'styled-system/jsx';
import { Metadata } from '~/components/layout/Metadata';
import { Card } from '~/components/ui/card';
import { Text } from '~/components/ui/text';
import { getAppAssetUrl } from '~/utils/assets';
import type { PageData } from './+data';

export function Page() {
  const { files } = useData<PageData>();

  return (
    <>
      <Metadata title="Sound Effects" />
      <Stack gap="6" py="6">
        <Stack gap="2">
          <Text fontSize={{ base: '3xl', md: '4xl' }} fontWeight="black">
            Sound Effects
          </Text>
          <Text color="fg.muted">{files.length.toLocaleString()} extracted clips.</Text>
        </Stack>
        <Grid gridTemplateColumns={{ base: '1fr', md: 'repeat(2, 1fr)', xl: 'repeat(3, 1fr)' }} gap="3">
          {files.map((file) => (
            <Card.Root key={file.id}>
              <Card.Body p="4">
                <Stack gap="3">
                  <Text fontFamily="mono" fontSize="xs" fontWeight="bold" overflowWrap="anywhere">
                    {file.name}
                  </Text>
                  <styled.audio controls preload="none" src={getAppAssetUrl(file.assetPath)} style={{ width: '100%' }} />
                </Stack>
              </Card.Body>
            </Card.Root>
          ))}
        </Grid>
      </Stack>
    </>
  );
}
