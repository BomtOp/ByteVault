import { takes, type DoodleName } from "@/lib/doodle";

type Props = {
  name: DoodleName;
  className?: string;
  weight?: number;
  /** Lets a ring stretch around whatever it is marking. */
  stretch?: boolean;
  /** Draws itself once on arrival, before it starts to wobble. */
  drawn?: boolean;
};

export function Doodle({ name, className = "", weight = 4, stretch, drawn }: Props) {
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      className={`doodle ${drawn ? "is-drawn" : ""} ${className}`}
      strokeWidth={weight}
      preserveAspectRatio={stretch ? "none" : undefined}
    >
      {takes(name).map((paths, i) => (
        <g key={i}>
          {paths.map((d, j) => (
            <path key={j} d={d} pathLength={stretch ? undefined : 1} vectorEffect={stretch ? "non-scaling-stroke" : undefined} />
          ))}
        </g>
      ))}
    </svg>
  );
}
