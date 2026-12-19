import React, { useId } from 'react';

interface MiaLogoProps {
  size?: number;
  variant?: 'light' | 'dark';
  className?: string;
}

export const MiaLogo: React.FC<MiaLogoProps> = ({
  size = 24,
  variant = 'light',
  className = 'shrink-0',
}) => {
  const gradId = useId();
  const mColor = variant === 'light' ? '#FFFFFF' : '#111827';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={gradId} x1="30" y1="78" x2="90" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#585CE8" />
          <stop offset="100%" stopColor="#7679FF" />
        </linearGradient>
      </defs>

      {/* Left M pillar */}
      <path
        d="M10 22 H24 L43 48 L31 41 Q25 38 25 46 V84 H10 V22 Z"
        fill={mColor}
      />

      {/* Right M pillar */}
      <path d="M65 54 Q72 43 80 34 V84 H65 V54 Z" fill={mColor} />

      {/* Curved violet checkmark */}
      <path
        d="M31 46 C32.2 43.2 35.4 43.2 38 46.2 L47 58.5 C56.5 41.5 71 24.5 87 12 C89.2 10.3 91.8 12.2 89.8 14.8 C75.5 30.5 62 49.5 51 74 C48.8 78.8 44.2 78.8 42 74 L31.2 50.2 C30.2 48.2 30.3 47 31 46 Z"
        fill={`url(#${gradId})`}
      />
    </svg>
  );
};
