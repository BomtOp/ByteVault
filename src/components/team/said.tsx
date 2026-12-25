import type { Note } from "@/app/team/actions";

/** What came of the last thing someone did. */
export const Said = ({ note }: { note: Note }) => <p role="status" className="desk-note" data-good={note?.good || undefined}>{note?.text}</p>;
