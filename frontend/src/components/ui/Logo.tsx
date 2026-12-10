import React from 'react';

export type LogoVariant = 'interlock' | 'frame' | 'orbit' | 'bridge' | 'split';

interface LogoProps {
  variant?: LogoVariant;
  size?: number;
  className?: string;
}

/**
 * TogetherSpace monochrome SVG logo mark with 5 selectable variants.
 * Default: 'interlock' (two connected spaces forming one shared room).
 */
export const Logo: React.FC<LogoProps> = ({
  variant = 'interlock',
  size = 24,
  className = '',
}) => {
  switch (variant) {
    case 'frame':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          <rect x="3" y="3" width="18" height="18" rx="4" stroke="currentColor" strokeWidth="1.75" />
          <path d="M9 12h6M12 9v6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case 'orbit':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          <circle cx="9.5" cy="12" r="5.5" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="14.5" cy="12" r="5.5" stroke="currentColor" strokeWidth="1.75" />
        </svg>
      );
    case 'bridge':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          <rect x="3" y="6" width="7" height="12" rx="2" stroke="currentColor" strokeWidth="1.75" />
          <rect x="14" y="6" width="7" height="12" rx="2" stroke="currentColor" strokeWidth="1.75" />
          <path d="M10 12h4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case 'split':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          <rect x="3" y="4" width="18" height="16" rx="3" stroke="currentColor" strokeWidth="1.75" />
          <path d="M12 4v16" stroke="currentColor" strokeWidth="1.75" />
        </svg>
      );
    case 'interlock':
    default:
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          <rect x="3" y="5" width="11" height="11" rx="2.5" stroke="currentColor" strokeWidth="1.75" />
          <rect x="10" y="8" width="11" height="11" rx="2.5" stroke="currentColor" strokeWidth="1.75" />
        </svg>
      );
  }
};
