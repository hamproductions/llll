import { useState } from 'react';
import type { ComponentProps } from 'react';
import { FaUser } from 'react-icons/fa6';
import { Center, styled } from 'styled-system/jsx';

export function CharacterImage({ src, alt, ...props }: ComponentProps<typeof styled.img>) {
  const [failedSrc, setFailedSrc] = useState<string>();

  if (src && failedSrc === src) {
    return (
      <Center
        {...props}
        role="img"
        aria-label={alt}
        aspectRatio="16 / 9"
        color="fg.muted"
        fontSize="3xl"
      >
        <FaUser />
      </Center>
    );
  }

  return (
    <styled.img
      ref={(image) => {
        if (image?.complete && image.naturalWidth === 0) setFailedSrc(src);
      }}
      src={src}
      alt={alt}
      onError={() => setFailedSrc(src)}
      {...props}
    />
  );
}
