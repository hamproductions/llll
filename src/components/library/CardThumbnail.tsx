import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import { styled } from 'styled-system/jsx';
import { getCardImageUrl, getCardThumbnailUrl } from '~/utils/assets';

interface CardThumbnailProps extends ComponentProps<typeof styled.img> {
  cardSeriesId: number;
  variant: 0 | 1;
}

export function CardThumbnail({ cardSeriesId, variant, alt, ...props }: CardThumbnailProps) {
  const ref = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState<string[]>([]);
  const otherVariant = variant === 1 ? 0 : 1;
  const sources = [
    getCardThumbnailUrl(cardSeriesId, variant),
    getCardImageUrl(cardSeriesId, variant),
    getCardThumbnailUrl(cardSeriesId, otherVariant),
    getCardImageUrl(cardSeriesId, otherVariant)
  ];
  const src = sources.find((source) => !failed.includes(source)) ?? sources[0];

  // A picture that failed before hydration never reaches onError, so it is requested once more.
  useEffect(() => {
    const image = ref.current;
    if (image?.complete && image.naturalWidth === 0) image.src = image.currentSrc || image.src;
  }, []);

  return (
    <styled.img
      ref={ref}
      loading="lazy"
      src={src}
      alt={alt}
      onError={() => setFailed((urls) => (urls.includes(src) ? urls : [...urls, src]))}
      display="block"
      aspectRatio="auto 1728 / 1120"
      w="full"
      {...props}
    />
  );
}
