import { useState, type ImgHTMLAttributes } from 'react';
import { ImageOff } from 'lucide-react';
import { useI18n } from '../../context/i18n';
import { imageDimensions, withImageSize } from '../../lib/imageSize';
import { cn } from '../ui/utils';

export function ImageWithFallback({ src, alt, style, className, loading = 'lazy', ...rest }: ImgHTMLAttributes<HTMLImageElement>) {
  const { t } = useI18n();
  const [failedSrc, setFailedSrc] = useState<string>();

  // A span, because images in articles are inside paragraphs.
  if (src && failedSrc === src) {
    return (
      <span
        role="img"
        aria-label={alt ? `${t.imageError}: ${alt}` : t.imageError}
        className={cn('relative block min-h-40 bg-muted text-muted-foreground', className)}
        style={style}
      >
        <ImageOff className="absolute inset-0 m-auto size-8" aria-hidden="true" />
      </span>
    );
  }

  return (
    <img
      src={withImageSize(src)}
      {...imageDimensions(src)}
      alt={alt}
      className={className}
      style={style}
      loading={loading}
      decoding="async"
      {...rest}
      onError={() => setFailedSrc(src)}
    />
  );
}
