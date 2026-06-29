import { useData } from 'vike-react/useData';
import { Stack } from 'styled-system/jsx';
import { Metadata } from '~/components/layout/Metadata';
import { VisualAssetGrid } from '~/components/library/VisualAssetGrid';
import { Text } from '~/components/ui/text';
import type { PageData } from './+data';

export function Page() {
  const { sections, total } = useData<PageData>();

  return (
    <>
      <Metadata title="Card Assets" />
      <Stack gap="8" py="6">
        <Stack gap="2">
          <Text fontSize={{ base: '3xl', md: '4xl' }} fontWeight="black">
            Card Assets
          </Text>
          <Text color="fg.muted">Card bundle art, card-frame images, and rhythm card frame assets. {total.toLocaleString()} bundle rows.</Text>
        </Stack>
        {sections.map((section) => (
          <Stack key={section.key} gap="4">
            <Text fontSize="2xl" fontWeight="bold">
              {section.title} ({section.entries.length})
            </Text>
            <VisualAssetGrid entries={section.entries} />
          </Stack>
        ))}
      </Stack>
    </>
  );
}
