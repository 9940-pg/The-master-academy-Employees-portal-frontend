import { getApiUrl } from '../lib/api';

interface UserAvatarProps {
  name: string;
  photoUrl?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-7 h-7 text-[11px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-10 h-10 text-xs',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
};

const SIZE_PX = {
  xs: 28,
  sm: 36,
  md: 40,
  lg: 56,
  xl: 80,
};

export function UserAvatar({ name, photoUrl, size = 'md', className = '' }: UserAvatarProps) {
  const initials = (name || 'MA')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  if (photoUrl) {
    return (
      <img
        src={getApiUrl(photoUrl)}
        alt={name}
        width={SIZE_PX[size]}
        height={SIZE_PX[size]}
        className={`rounded-full object-cover border border-academy-border/80 shrink-0 ${SIZE_MAP[size]} ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`rounded-full bg-gradient-to-br from-academy-primary to-academy-primaryEnd flex items-center justify-center font-bold text-white shadow-glowSm shrink-0 ${SIZE_MAP[size]} ${className}`}
    >
      {initials}
    </div>
  );
}

