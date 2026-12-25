import type { DoodleName } from "@/lib/doodle";
import { Doodle } from "./doodle";

/** left and top in percent, size in rem at full width, colour from the palette */
export type Mark = [name: DoodleName, left: number, top: number, size: number, color: string, turn?: number];

export function Scatter({ marks, className = "" }: { marks: Mark[]; className?: string }) {
  return (
    <div className={`scatter ${className}`} aria-hidden="true">
      {marks.map(([name, left, top, size, color, turn = 0], i) => (
        <span key={i} style={{ left: `${left}%`, top: `${top}%`, width: `clamp(${size * 0.5}rem, ${size * 1.15}vw, ${size}rem)`, color: `var(--color-${color})`, rotate: `${turn}deg` }}>
          <Doodle name={name} weight={5} />
        </span>
      ))}
    </div>
  );
}
