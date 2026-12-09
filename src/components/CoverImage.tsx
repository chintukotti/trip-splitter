import { useEffect, useState } from 'react';
import { gradientFor, normalizeImageUrl } from '../utils/cover';

interface Props {
  src?: string | null;
  /** Seed for picking a deterministic gradient fallback (e.g. room id). */
  seed?: string;
  alt?: string;
  className?: string;
  emoji?: string;
}

/**
 * Image with graceful fallback: broken / indirect URLs render
 * a gradient instead of a broken-image icon.
 */
export default function CoverImage({ src, seed = '', alt = 'Trip cover', className = '', emoji = '✈️' }: Props) {
  const clean = normalizeImageUrl(src);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [clean]);

  if (!clean || failed) {
    return (
      <div className={`flex items-center justify-center bg-gradient-to-br text-4xl ${gradientFor(seed || alt)} ${className}`}>
        <span role="img" aria-label="trip">{emoji}</span>
      </div>
    );
  }

  return (
    <img
      src={clean}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
