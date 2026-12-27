import type { TFunction } from 'i18next';
import type {
  CrossVoice,
  LimitBreakMaterial,
  StyleMovie,
  StyleVoice,
  LimitBreakMaterialRate
} from '../+data';
import { HStack, Stack } from 'styled-system/jsx';
import { Text } from '~/components/ui/text';
import { getCardAudioFile } from '~/utils/assets';
import { StyleMoviesDisplay } from './StyleMoviesDisplay';
import { StyleVoicesDisplay } from './StyleVoicesDisplay';
import { CrossVoicesDisplay } from './CrossVoicesDisplay';
import { LimitBreakMaterialRatesTable } from './LimitBreakMaterialRatesTable';

interface AdditionalInfoSectionProps {
  cardId: number;
  limitBreakMaterials?: LimitBreakMaterial[];
  styleMovies?: StyleMovie[];
  styleVoices?: StyleVoice[];
  crossVoices?: CrossVoice[];
  limitBreakMaterialRates?: LimitBreakMaterialRate[];
  allVoiceFiles?: { name: string; category: string }[];
  t: TFunction;
}

export function AdditionalInfoSection(props: AdditionalInfoSectionProps) {
  const { cardId, styleMovies, styleVoices, crossVoices, limitBreakMaterialRates, allVoiceFiles, t } = props;

  return (
    <>
      {(styleMovies?.length ?? 0) > 0 && (
        <StyleMoviesDisplay cardId={cardId} movies={styleMovies!} title={t('style_movies')} />
      )}

      {(styleVoices?.length ?? 0) > 0 && (
        <StyleVoicesDisplay cardId={cardId} voices={styleVoices!} title={t('style_voices')} />
      )}

      {(crossVoices?.length ?? 0) > 0 && (
        <CrossVoicesDisplay cardId={cardId} voices={crossVoices!} title={t('cross_voices')} />
      )}

      {(allVoiceFiles?.length ?? 0) > 0 && (
        <Stack gap="4" w="full" mt="4">
          <Text fontSize="2xl" fontWeight="bold">
            {t('voices', 'Voices')}
          </Text>
          {allVoiceFiles!.map((voice) => (
            <HStack
              key={voice.name}
              borderRadius="md"
              borderWidth="1px"
              p="3"
              gap="3"
              justifyContent="space-between"
              flexWrap="wrap"
            >
              <Text fontSize="sm" fontWeight="medium" minW="0" overflow="hidden" textOverflow="ellipsis" whiteSpace="nowrap">
                {voice.name.replace(/^vo_card_\d+_/, '')}
              </Text>
              <audio controls src={getCardAudioFile(cardId, voice.name)} style={{ flexShrink: 0, maxWidth: '100%' }}>
                Audio not supported
              </audio>
            </HStack>
          ))}
        </Stack>
      )}

      {(limitBreakMaterialRates?.length ?? 0) > 0 && (
        <LimitBreakMaterialRatesTable
          rates={limitBreakMaterialRates!}
          title={t('limit_break_material_rates')}
        />
      )}
    </>
  );
}
