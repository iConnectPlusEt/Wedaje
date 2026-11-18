// A real profile photo when the viewer may see it (see src/lib/photos.ts), otherwise a coloured circle with the first letter.
export function Avatar({ name, hue, size = 64, blurred = false, src }: { name: string; hue: number; size?: number; blurred?: boolean; src?: string | null }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- private, access-checked image; next/image would cache it publicly
    return <img src={src} alt={`Photo of ${name}`} width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} data-testid="avatar-photo" />;
  }
  return (
    <div
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-full font-bold text-white"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        background: `linear-gradient(135deg, hsl(${hue} 55% 42%), hsl(${(hue + 40) % 360} 60% 55%))`,
        filter: blurred ? "blur(3px)" : undefined,
      }}
    >
      {name.slice(0, 1).toUpperCase()}
    </div>
  );
}
