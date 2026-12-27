import { Stack } from 'styled-system/jsx';
import { Button } from '~/components/ui/button';
import { Text } from '~/components/ui/text';

interface ViewerMessageProps {
  text: string;
  onRetry?: () => void;
}

export function ViewerMessage({ text, onRetry }: ViewerMessageProps) {
  return (
    <Stack position="absolute" inset="0" alignItems="center" justifyContent="center" gap="3" p="6" bg="bg.subtle" role="alert">
      <Text textAlign="center">{text}</Text>
      {onRetry && <Button onClick={onRetry}>Try again</Button>}
    </Stack>
  );
}
