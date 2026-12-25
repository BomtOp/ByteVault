/** The torn top of a section's paper, lying over the section before it. Takes a colour or a gradient. */
export const Edge = ({ paper }: { paper: string }) => <i className="edge" aria-hidden="true" style={{ background: paper }} />;
