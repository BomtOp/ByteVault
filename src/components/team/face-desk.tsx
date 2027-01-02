"use client";

import { useEffect, useRef, useState } from "react";
import { storeFaces, unreadFaces } from "@/app/team/albums/faces";
import { faceReader } from "@/features/faces/reader";

/** Reads an album's faces on this computer, a few photographs at a time. Closing the page only pauses it. */
export function FaceDesk({ slug }: { slug: string }) {
  const [left, setLeft] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [said, setSaid] = useState("");
  const going = useRef(false);

  useEffect(() => {
    let here = true;
    unreadFaces(slug).then((w) => here && setLeft(w?.left ?? null), () => {});
    return () => { here = false; going.current = false; };
  }, [slug]);

  const readOne = async (id: string) => {
    const answer = await fetch(`/team/photos/${id}?w=1600`);
    if (!answer.ok) throw new Error();
    const picture = await createImageBitmap(await answer.blob());
    const reader = await faceReader();
    // A face much smaller than this says more about the camera than the person.
    const faces = (await reader.find(picture, picture.width, picture.height, true)).filter((f) => f.width >= 24).slice(0, 200);
    const described = await reader.describe(picture, picture.width, picture.height, faces);
    picture.close();
    if (!(await storeFaces(id, described))) throw new Error();
  };

  const start = async () => {
    going.current = true;
    setRunning(true);
    setSaid("");
    try {
      await faceReader();
      const lost = new Set<string>();
      while (going.current) {
        const waiting = await unreadFaces(slug);
        if (!waiting) throw new Error();
        setLeft(waiting.left);
        const ids = waiting.ids.filter((id) => !lost.has(id));
        if (!ids.length) {
          setSaid(waiting.left ? `${waiting.left} photos didn\u2019t open. Try those again later.` : "Done. People can find themselves in every photo here.");
          break;
        }
        for (const id of ids) {
          if (!going.current) break;
          await readOne(id).then(() => setLeft((n) => (n ? n - 1 : n)), () => lost.add(id));
        }
      }
    } catch {
      setSaid("That stopped. Check your connection and start again. What was read is kept.");
    }
    going.current = false;
    setRunning(false);
  };

  if (left === null) return null;
  return (
    <section aria-labelledby="faces">
      <h2 id="faces">Find by face</h2>
      <p>{left ? `${left.toLocaleString("en-IN")} photos still to read before people can find themselves in them. Keep this page open while it works.` : "Every photo in this album has been read."}</p>
      {(left > 0 || running) && <button type="button" className="button" onClick={running ? () => { going.current = false; } : start}>{running ? "Pause" : "Read faces"}</button>}
      <p role="status">{said}</p>
    </section>
  );
}
