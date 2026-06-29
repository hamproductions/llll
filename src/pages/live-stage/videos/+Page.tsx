import { useData } from 'vike-react/useData';
import { Stack } from 'styled-system/jsx';
import { Metadata } from '~/components/layout/Metadata';
import { VideoAssetGrid } from '~/components/library/VideoAssetGrid';
import { Text } from '~/components/ui/text';
import type { PageData } from './+data';

export function Page() {
  const { sections, total } = useData<PageData>();

  return (
    <>
      <Metadata title="Live Stage Videos" />
      <Stack gap="8" py="6">
        <Stack gap="2">
          <Text fontSize={{ base: '3xl', md: '4xl' }} fontWeight="black">Live Stage Videos</Text>
          <Text color="fg.muted">Fes live and tutorial video bundles. {total.toLocaleString()} bundle rows.</Text>
        </Stack>
        {sections.map((section) => (
          <Stack key={section.key} gap="4">
            <Text fontSize="2xl" fontWeight="bold">{section.title} ({section.entries.length})</Text>
            <VideoAssetGrid entries={section.entries} />
          </Stack>
        ))}
      </Stack>
    </>
  );
}
