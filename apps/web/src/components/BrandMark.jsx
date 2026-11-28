export function ApertureIcon({ className = 'w-10 h-10' }) {
  const blades = [0, 60, 120, 180, 240, 300];
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="agamGold" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>

      {/* Outer lens ring */}
      <circle cx="32" cy="32" r="27" stroke="url(#agamGold)" strokeWidth="2.75" />
      <circle cx="32" cy="32" r="22.5" stroke="url(#agamGold)" strokeWidth="1.25" strokeOpacity="0.45" />

      {/* 6 mathematically symmetrical shutter blades */}
      <g stroke="url(#agamGold)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        {blades.map((deg) => (
          <line
            key={deg}
            x1="36.5"
            y1="24.2"
            x2="49.5"
            y2="46.7"
            transform={`rotate(${deg} 32 32)`}
          />
        ))}
      </g>

      {/* Center lens iris */}
      <circle cx="32" cy="32" r="8.5" stroke="url(#agamGold)" strokeWidth="2" fill="#0F1115" fillOpacity="0.65" />
    </svg>
  );
}

export function CameraLoader({ size = 'md', label = '' }) {
  const sizeClass = size === 'sm' ? 'w-5 h-5' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9';
  return (
    <div className="inline-flex flex-col items-center justify-center gap-3">
      <ApertureIcon className={`${sizeClass} animate-[spin_1.6s_linear_infinite]`} />
      {label && <span className="text-xs text-zinc-400 tracking-wide">{label}</span>}
    </div>
  );
}

export function BrandHeaderLogo() {
  return (
    <div className="flex items-center gap-3.5 select-none">
      <ApertureIcon className="w-11 h-11 drop-shadow-[0_0_12px_rgba(245,158,11,0.45)]" />
      <div className="leading-tight">
        <div className="text-[22px] font-extrabold tracking-[0.06em] text-white">AGAM</div>
        <div className="text-[10px] font-medium tracking-[0.28em] text-zinc-400 uppercase">
          Wedding Studio
        </div>
      </div>
    </div>
  );
}

export function ViewfinderLogo() {
  return (
    <div className="relative inline-flex items-center justify-center w-14 h-12">
      <span className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-amber-400 rounded-tl-sm" />
      <span className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-amber-400 rounded-tr-sm" />
      <span className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-amber-400 rounded-bl-sm" />
      <span className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-amber-400 rounded-br-sm" />
      <ApertureIcon className="w-8 h-8 drop-shadow-[0_0_10px_rgba(245,158,11,0.5)]" />
    </div>
  );
}
