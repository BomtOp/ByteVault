import type { Sample } from "@/content/home";

type Props = { frame: Sample; alt?: string; className?: string; sizes?: string; eager?: "first" | "later" };

/**
 * One picture, already saved at the two sizes the site uses, so it skips the
 * image optimiser and its monthly allowance.
 */
export function Frame({ frame, alt = "", className, sizes = "33vw", eager }: Props) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/samples/${frame}.webp`}
      srcSet={`/samples/${frame}-s.webp 640w, /samples/${frame}.webp 1600w`}
      sizes={sizes}
      width={1600}
      height={1000}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager === "first" ? "high" : eager === "later" ? "low" : undefined}
      decoding="async"
      draggable={false}
      className={className}
    />
  );
}
