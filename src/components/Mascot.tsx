const ALT = "Zippy, the Zippy Mechanics mascot";

/** Zippy the mascot. Uses small WebP files with a PNG fallback. */
export function Mascot({ size = 160, className = "", priority = false }: { size?: number; className?: string; priority?: boolean }) {
  const file = size <= 64 ? 128 : size <= 160 ? 256 : size <= 320 ? 512 : 1024;
  return (
    <picture>
      <source
        type="image/webp"
        srcSet={"/mascot/zippy-" + file + ".webp 1x, /mascot/zippy-" + Math.min(1024, file * 2) + ".webp 2x"}
      />
      <img
        className={"mascot " + className}
        src="/mascot/zippy-512.png"
        width={size}
        height={size}
        alt={ALT}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
      />
    </picture>
  );
}

export const MASCOT_ALT = ALT;
