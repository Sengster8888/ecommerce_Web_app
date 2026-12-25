import React, { useState } from 'react';
import { useTheme } from '../../context/ThemeContext';

export const STORE_LOGO_URL =
  'https://res.cloudinary.com/twnsqgoa/image/upload/v1790070307/Untitled_design.png';

interface StoreLogoProps {
  className?: string;
  alt?: string;
}

export const StoreLogo: React.FC<StoreLogoProps> = ({
  className = 'h-24 w-auto object-contain',
  alt = 'Shop Smart E-Commerce',
}) => {
  const { resolvedTheme } = useTheme();
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <span className="inline-flex items-center gap-1 font-headline font-bold tracking-tight text-lg text-on-surface select-none">
        <span>SHOP</span>
        <span className="text-pink-500">SMART</span>
      </span>
    );
  }

  return (
    <img
      src={STORE_LOGO_URL}
      alt={alt}
      onError={() => setHasError(true)}
      className={`${className} transition-all duration-200 ${
        resolvedTheme === 'dark' ? 'store-logo-dark' : 'store-logo-light'
      }`}
    />
  );
};

export default StoreLogo;
