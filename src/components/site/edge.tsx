/** The torn top of a section's paper, lying over the section before it. */
export function Edge({ color }: { color: string }) {
  return (
    <svg className="edge" viewBox="0 0 1440 44" preserveAspectRatio="none" aria-hidden="true">
      <path fill={color} d="M0 44V18L62 26L118 12L204 22L268 9L352 24L430 14L498 27L590 11L668 20L742 8L836 25L904 15L988 28L1066 12L1150 22L1222 10L1306 26L1376 13L1440 21V44Z" />
    </svg>
  );
}
