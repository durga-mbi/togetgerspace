import React from 'react';
import { cn } from '@/utils/cn';
import { getInitials } from '@/utils/cn';
import type { UserStatus } from '@/types';

type AvatarSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl';

interface AvatarProps {
  name: string;
  src?: string | null;
  size?: AvatarSize;
  status?: UserStatus;
  showRing?: boolean;
  className?: string;
}

export const Avatar: React.FC<AvatarProps> = ({
  name,
  src,
  size = 'md',
  status,
  showRing = false,
  className,
}) => {
  const sizeClass = `avatar-${size}`;
  const ringClass =
    showRing && status === 'online'
      ? 'avatar-ring-online'
      : showRing && status === 'away'
      ? 'avatar-ring-away'
      : '';

  return (
    <div className={cn('avatar', sizeClass, ringClass, className)} aria-label={name}>
      {src ? (
        <img src={src} alt={name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : (
        <span>{getInitials(name)}</span>
      )}
    </div>
  );
};

interface PresenceDotProps {
  status: UserStatus;
  className?: string;
}

export const PresenceDot: React.FC<PresenceDotProps> = ({ status, className }) => {
  const dotClass = {
    online: 'presence-dot-online',
    away: 'presence-dot-away',
    offline: 'presence-dot-offline',
  }[status];

  return (
    <span
      className={cn('presence-dot', dotClass, className)}
      role="status"
      aria-label={`Status: ${status}`}
    />
  );
};
