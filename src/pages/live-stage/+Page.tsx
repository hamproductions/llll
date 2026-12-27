import { useData } from 'vike-react/useData';
import type { LiveStageData } from './+data';
import { LiveStageStudio } from '~/features/live-stage/LiveStageStudio';
import { Stack } from 'styled-system/jsx';
import { Link } from '~/components/ui/link';
import { Metadata } from '~/components/layout/Metadata';

export function Page() {
  const data = useData<LiveStageData>();
  return (
    <Stack gap="3">
      <Metadata title="Live Stage" />
      <Link href="/live-stage/assets" fontWeight="bold">
        Live stage asset bundles
      </Link>
      <Link href="/live-stage/videos" fontWeight="bold">
        Live stage video bundles
      </Link>
      <LiveStageStudio {...data} />
    </Stack>
  );
}
