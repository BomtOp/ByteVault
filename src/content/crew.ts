import type { Member } from "@/three/toys";

/** The mascots. Snap, Mike and Watt come from the objects in the Byte Club logo. */
export const crew: { id: Member; name: string; line: string; bio: string; color: string }[] = [
  { id: "bit", name: "Bit", line: "Every fest.", bio: "Shows up early, leaves last, and has never once been in the group photo.", color: "yellow" },
  { id: "snap", name: "Snap", line: "Every frame.", bio: "Blinks for a living. If your eyes were closed, that one\u2019s on you.", color: "blue" },
  { id: "mike", name: "Mike", line: "Every shout.", bio: "Wears a crown because nobody has dared to say otherwise.", color: "purple" },
  { id: "watt", name: "Watt", line: "Every bright idea.", bio: "Lights the stage, then lights up whenever someone says \u201cwhat if\u201d.", color: "orange" },
];
