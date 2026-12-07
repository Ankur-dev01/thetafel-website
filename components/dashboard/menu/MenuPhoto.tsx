'use client';

import { useState } from 'react';
import Icon from '@/components/dashboard/kit/Icon';

/**
 * MenuPhoto — a dish photo that never shows a broken image.
 *
 * If the URL is missing, or the file behind it can't be loaded (deleted from
 * storage, network error), it shows the cloche placeholder instead of the
 * browser's broken-image icon and alt text.
 */
type MenuPhotoProps = {
  src: string | null;
  alt?: string;
  className?: string;
  iconSize?: number;
  lazy?: boolean;
  testId?: string;
};

export default function MenuPhoto({ src, alt = '', className = '', iconSize = 24, lazy = false, testId }: MenuPhotoProps) {
  // Remember which URL failed, so a new photo gets a fresh chance to load.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = src !== null && failedSrc === src;

  return (
    <div className={`flex items-center justify-center overflow-hidden ${className}`}>
      {src && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          loading={lazy ? 'lazy' : undefined}
          decoding="async"
          onError={() => setFailedSrc(src)}
          data-testid={testId}
          className="h-full w-full object-cover"
        />
      ) : (
        <Icon name="orders" size={iconSize} className="text-muted/60" aria-hidden="true" />
      )}
    </div>
  );
}
