interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
}

export function BrandMark({ size = 'md' }: BrandMarkProps) {
  const dimensions =
    size === 'sm' ? 'w-7 h-7 rounded-lg' : size === 'lg' ? 'w-12 h-12 rounded-2xl' : 'w-9 h-9 rounded-xl';
  const iconSize = size === 'sm' ? 16 : size === 'lg' ? 26 : 20;

  return (
    <div
      className={`${dimensions} bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shrink-0 shadow-sm shadow-blue-950/50 border border-white/15`}
      aria-hidden="true"
    >
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M12 3L19.5 7.25V16.75L12 21L4.5 16.75V7.25L12 3Z"
          stroke="white"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path
          d="M9.5 13.75C9.5 15.1307 10.6193 16.25 12 16.25C13.3807 16.25 14.5 15.1307 14.5 13.75V8.5"
          stroke="white"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <circle cx="14.5" cy="8.5" r="1" fill="white" />
      </svg>
    </div>
  );
}
