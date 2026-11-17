// Placeholder illustration: a coloured circle with the first letter. No real photos in the demo.
export function Avatar({ name, hue, size = 64, blurred = false }: { name: string; hue: number; size?: number; blurred?: boolean }) {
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
