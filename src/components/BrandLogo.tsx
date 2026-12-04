interface BrandLogoProps {
  size?: 'sm' | 'mobile' | 'lg';
  collapsed?: boolean;
}

export function BrandLogo({ size = 'sm', collapsed = false }: BrandLogoProps) {
  if (collapsed) {
    return (
      <div className="flex items-center justify-start select-none overflow-hidden w-9 h-9 mx-auto bg-transparent">
        <img
          src="/logo.png"
          alt="The Master Academy"
          className="h-9 w-auto max-w-none object-left object-contain bg-transparent"
        />
      </div>
    );
  }

  const heightClass =
    size === 'lg' ? 'h-[76px]' : size === 'mobile' ? 'h-10' : 'h-12';

  return (
    <div className="inline-flex items-center select-none bg-transparent">
      <img
        src="/logo.png"
        alt="The Master Academy"
        className={`${heightClass} w-auto object-contain bg-transparent`}
      />
    </div>
  );
}
