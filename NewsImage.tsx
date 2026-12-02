import React, { useState } from 'react';
import { Newspaper } from 'lucide-react';

interface NewsImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  aspectClass?: string;
  priority?: boolean;
  categoryLabel?: string;
}

export const NewsImage: React.FC<NewsImageProps> = ({
  src,
  alt,
  className = '',
  aspectClass = 'aspect-[16/10]',
  priority = false,
  categoryLabel,
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`relative overflow-hidden rounded-xl bg-neutral-100 dark:bg-neutral-800/80 flex flex-col items-center justify-center p-4 text-center ${aspectClass} ${className}`}
        role="img"
        aria-label={alt}
      >
        <Newspaper className="w-7 h-7 text-neutral-400 dark:text-neutral-500 mb-2" strokeWidth={1.4} />
        <span className="font-editorial text-xs font-semibold text-neutral-500 dark:text-neutral-400 line-clamp-2 max-w-[85%]">
          {categoryLabel || 'দৈনিক জাহান'}
        </span>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden rounded-xl bg-neutral-100 dark:bg-neutral-800 ${aspectClass} ${className}`}>
      <img
        src={src}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover object-[50%_20%] transition-transform duration-300 ease-out group-hover:scale-[1.02]"
      />
    </div>
  );
};
