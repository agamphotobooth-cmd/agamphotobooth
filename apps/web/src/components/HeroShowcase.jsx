export function HeroShowcase() {
  return (
    <div className="flex flex-col items-center justify-center w-full lg:pb-14 select-none">
      {/* Overlapping Wedding Photo Frames */}
      <div className="group relative w-[clamp(260px,35vw,480px)] max-h-[45vh] aspect-[3/2]">
        {/* Back subtly rotated frame */}
        <div
          className="absolute inset-0 rounded-2xl bg-[#14110E]/90 border border-[#F59E0B]/40 -rotate-[3deg] scale-[0.99] translate-y-1.5 transition-transform duration-500 group-hover:-rotate-[2deg]"
          aria-hidden="true"
        />

        {/* Front primary frame */}
        <div className="relative w-full h-full rounded-2xl overflow-hidden studio-frame-border bg-[#14110E] -rotate-[0.75deg] transition-transform duration-500 group-hover:rotate-0">
          <img
            src="/hero-couple.jpg"
            alt="Joyful South Indian wedding couple"
            className="w-full h-full object-cover object-[center_20%] transition-transform duration-700 group-hover:scale-[1.02]"
          />
          <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-white/10 rounded-2xl" />
        </div>
      </div>

      {/* Subtle Gold Hairline Accent */}
      <div
        className="w-16 h-px bg-gradient-to-r from-transparent via-[#F59E0B]/70 to-transparent mt-[clamp(0.85rem,2vh,1.35rem)]"
        aria-hidden="true"
      />

      {/* Centered Headline (positioned cleanly above the bottom-left DSLR) */}
      <div className="text-center mt-2.5 px-4 py-1.5 rounded-2xl bg-[#0D0B09]/45 backdrop-blur-[2px]">
        <h1 className="text-[clamp(1.2rem,1.95vw,1.75rem)] leading-snug tracking-[-0.02em]">
          <span className="block font-medium text-[#F8FAFC]">From Shutter to</span>
          <span className="block font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#FDE68A] via-[#F59E0B] to-[#D97706] mt-0.5">
            Guest Phone in Seconds.
          </span>
        </h1>
      </div>
    </div>
  );
}
