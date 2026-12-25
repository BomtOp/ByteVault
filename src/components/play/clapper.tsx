"use client";

import { useState } from "react";

/** Click it for another take. */
export function Clapper() {
  const [take, setTake] = useState(1);
  return (
    <button type="button" className="clapper" aria-label={`Clapperboard, take ${take}`} onClick={() => setTake((t) => (t % 99) + 1)}>
      <span className="clapper-slate hand">take {take}</span>
      <span className="clapper-bar" />
      <span key={take} className="clapper-arm" />
    </button>
  );
}
