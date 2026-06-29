import { useState } from 'react';
import type { CrossVoice } from '../+data';
import { HStack, Stack, VStack } from 'styled-system/jsx';
import { Text } from '~/components/ui/text';
import { getCardAudioFile } from '~/utils/assets';

interface CrossVoicesDisplayProps {
  cardId: number;
  voices: CrossVoice[];
  title: string;
}

function CrossVoiceRow({ cardId, voice }: { cardId: number; voice: CrossVoice }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;

  return (
    <Stack
      borderRadius="md"
      borderWidth="1px"
      p="4"
      gap="3"
    >
      <Text fontWeight="semibold">{voice.partnerName}</Text>
      <VStack gap="2" alignItems="stretch">
        <HStack justifyContent="space-between" gap="3">
          <Text fontSize="sm" color="fg.muted" flexShrink={0}>Self</Text>
          <audio
            controls
            src={getCardAudioFile(cardId, voice.voiceFileName)}
            onError={() => setFailed(true)}
            style={{ width: '100%' }}
          >
            Audio not supported
          </audio>
        </HStack>
        {voice.partnerVoiceFileName && voice.partnerCardId && (
          <HStack justifyContent="space-between" gap="3">
            <Text fontSize="sm" color="fg.muted" flexShrink={0}>{voice.partnerName}</Text>
            <audio
              controls
              src={getCardAudioFile(voice.partnerCardId, voice.partnerVoiceFileName)}
              style={{ width: '100%' }}
            >
              Audio not supported
            </audio>
          </HStack>
        )}
      </VStack>
    </Stack>
  );
}

function CrossVoicesDisplay({ cardId, voices, title }: CrossVoicesDisplayProps) {
  if (!voices || voices.length === 0) {
    return null;
  }

  return (
    <Stack gap="4" w="full" mt="4">
      <Text fontSize="2xl" fontWeight="bold">
        {title}
      </Text>
      {voices.map((voice) => (
        <CrossVoiceRow
          key={`${voice.partnerMemberId}-${voice.voiceFileName}`}
          cardId={cardId}
          voice={voice}
        />
      ))}
    </Stack>
  );
}

export { CrossVoicesDisplay };
