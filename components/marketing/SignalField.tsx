/** The product's promise, written as bars: one column per bit of the text. */
const TEXT = "answers from your docs, people when it matters";
const BITS = Array.from(TEXT).flatMap((char) =>
  Array.from({ length: 7 }, (_, bit) => (char.charCodeAt(0) >> (6 - bit)) & 1),
);

/** Full-bleed decorative band. It carries no data, so it is hidden from readers. */
export function SignalField({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${BITS.length} 100`}
      preserveAspectRatio="none"
      fill="currentColor"
      className={className}
    >
      {BITS.map((bit, i) => {
        if (!bit) return null;
        const inCharacter = i % 7;
        const height = inCharacter < 2 ? 100 : 30 + ((i * 37) % 60);
        return (
          <rect
            key={i}
            x={i}
            y={100 - height}
            width={inCharacter < 2 ? 0.3 : 0.6}
            height={height}
          />
        );
      })}
    </svg>
  );
}
