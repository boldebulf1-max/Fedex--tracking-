import React from 'react';

interface FedexLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
}

export const FedexLogo: React.FC<FedexLogoProps> = ({
  className = '',
  size = 'md',
  inverted = false,
}) => {
  const iconDim = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-10 w-10' : 'h-8 w-8';
  const textSize = size === 'sm' ? 'text-xl' : size === 'lg' ? 'text-3xl' : 'text-2xl';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0 ${className}`}>
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconDim} shrink-0`}
        aria-hidden="true"
      >
        {/* Original interlocking parcel diamond + forward express chevron */}
        <rect x="2" y="2" width="36" height="36" rx="9" fill={inverted ? '#1E3A8A' : '#0B2A6F'} />
        <path
          d="M10 13.5L21 9L30 13.5V22.5L19 27L10 22.5V13.5Z"
          fill="#1D4ED8"
        />
        <path
          d="M19 18L30 13.5V22.5L19 27V18Z"
          fill="#0F172A"
          fillOpacity="0.28"
        />
        <path
          d="M11 24.5L21.5 19.5L18.5 14L31 19L19.5 31L21 24.5H11Z"
          fill="#F96302"
        />
      </svg>
      <span className={`font-display font-extrabold tracking-tight leading-none ${textSize}`}>
        <span className={inverted ? 'text-white' : 'text-[#0B2A6F]'}>Fed</span>
        <span className="text-[#F96302]">ex</span>
      </span>
    </span>
  );
};
