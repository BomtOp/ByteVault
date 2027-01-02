"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { FaceAnswer, FoundPhoto } from "@/features/faces/answer";
import { theFace, together } from "@/features/faces/face";
import { faceReader } from "@/features/faces/reader";
import { Found } from "./found";

type Step = "start" | "camera" | "looking" | "found";
type Album = { slug: string; title: string };
type Still = HTMLCanvasElement;
type Result = { photos: FoundPhoto[]; unread: number };

const trouble = {
  none: "We couldn\u2019t see a face. Face the camera, with light in front of you.",
  small: "You\u2019re a little far away. Come closer and try again.",
  several: "There\u2019s more than one person in the picture. Take one with only you in it.",
  locked: "Your access has ended. Unlock the albums again, then come back.",
  enough: "That\u2019s 40 searches today. Come back tomorrow.",
  failed: "That didn\u2019t go through. Try again in a moment.",
};

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** A selfie is read on this device. Only the numbers that describe the face are sent, and they aren't kept. */
export function FindMe({ album }: { album: Album | null }) {
  const [step, setStep] = useState<Step>("start");
  const [agreed, setAgreed] = useState(false);
  const [problem, setProblem] = useState("");
  const [face, setFace] = useState<number[] | null>(null);
  const [everywhere, setEverywhere] = useState(!album);
  const [result, setResult] = useState<Result>({ photos: [], unread: 0 });
  const [snapping, setSnapping] = useState(false);
  const [loaded, setLoaded] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const stream = useRef<MediaStream | null>(null);

  const stop = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  };
  useEffect(() => stop, []);
  useEffect(() => {
    if (step !== "camera" || !video.current) return;
    video.current.srcObject = stream.current;
    video.current.play().catch(() => {});
  }, [step]);

  const open = async () => {
    setProblem("");
    // Starts downloading while the camera is being set up.
    faceReader(setLoaded).catch(() => {});
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 } }, audio: false });
      setStep("camera");
    } catch {
      setProblem("The camera didn\u2019t open. Allow it in your browser, or use your phone\u2019s camera below.");
    }
  };

  const search = async (wanted: number[], all: boolean) => {
    setStep("looking");
    setProblem("");
    const answer = await fetch("/api/faces", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ face: wanted, album: all ? null : album!.slug }) })
      .then((r) => r.json() as Promise<FaceAnswer>)
      .catch((): FaceAnswer => ({ state: "failed" }));
    if (answer.state === "done") {
      setResult(answer);
      setEverywhere(all);
      setStep("found");
    } else {
      setProblem(trouble[answer.state]);
      setStep(result.photos.length ? "found" : "start");
    }
  };

  const read = async (stills: Still[]) => {
    setStep("looking");
    try {
      const reader = await faceReader(setLoaded);
      const looks: number[][] = [];
      let why: keyof typeof trouble = "none";
      for (const still of stills) {
        const one = theFace(await reader.find(still, still.width, still.height, false), still.width);
        if (typeof one === "string") why = one;
        else looks.push(...(await reader.describe(still, still.width, still.height, [one])));
      }
      if (!looks.length || why === "several") {
        setProblem(trouble[why]);
        return setStep("start");
      }
      const numbers = together(looks);
      setFace(numbers);
      await search(numbers, everywhere);
    } catch {
      setProblem("The face finder didn\u2019t load. Check your connection and try again.");
      setStep("start");
    }
  };

  /** One tap takes three frames within a second. Together they describe the face better than one. */
  const snap = async () => {
    const stills: Still[] = [];
    setSnapping(true);
    for (let n = 0; n < 3; n++) {
      if (n) await wait(350);
      const v = video.current;
      if (!v?.videoWidth || !stream.current) return setSnapping(false);
      const still = Object.assign(document.createElement("canvas"), { width: v.videoWidth, height: v.videoHeight });
      still.getContext("2d")!.drawImage(v, 0, 0);
      stills.push(still);
    }
    setSnapping(false);
    stop();
    await read(stills);
  };

  const picked = async (file: File | undefined) => {
    if (!file) return;
    try {
      const whole = await createImageBitmap(file);
      const scale = Math.min(1, 1280 / Math.max(whole.width, whole.height));
      const still = Object.assign(document.createElement("canvas"), { width: Math.round(whole.width * scale), height: Math.round(whole.height * scale) });
      still.getContext("2d")!.drawImage(whole, 0, 0, still.width, still.height);
      whole.close();
      await read([still]);
    } catch {
      setProblem("That picture didn\u2019t open. Take another one.");
    }
  };

  const where = everywhere || !album ? "the whole vault" : album.title;
  return (
    <div className="find-in">
      {step === "start" && (
        <>
          <p className="lead">Take a selfie and we&rsquo;ll look for you in {where}.</p>
          <label className="find-agree">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            <span>This is my own face, and I agree to it being compared with the faces in the albums. The selfie stays on this device and nothing about my face is kept. <Link href="/privacy#faces">How it works</Link>. The first time downloads about 70 MB, so Wi-Fi is best.</span>
          </label>
          <div className="gate-actions">
            <button type="button" className="button" disabled={!agreed} onClick={open}>Open the camera</button>
            <button type="button" className="button is-plain" disabled={!agreed} onClick={() => picker.current?.click()}>Use the phone&rsquo;s camera</button>
          </div>
          <input ref={picker} type="file" accept="image/*" capture="user" hidden aria-label="Selfie" onChange={(e) => { picked(e.target.files?.[0]); e.target.value = ""; }} />
        </>
      )}
      {step === "camera" && (
        <div className="find-camera">
          <video ref={video} playsInline muted aria-label="Your camera" />
          <p className="lead" role="status">{snapping ? "Hold still." : "Look at the camera, with light on your face."}</p>
          <div className="gate-actions">
            <button type="button" className="button" disabled={snapping} onClick={snap}>Find me</button>
            <button type="button" className="button is-plain" onClick={() => { stop(); setStep("start"); }}>Cancel</button>
          </div>
        </div>
      )}
      {step === "looking" && <p className="lead" role="status">Looking for you in {where}. {loaded < 1 ? `Getting the face finder ready, ${Math.round(loaded * 100)}%. This happens once.` : "This takes a few seconds."}</p>}
      <p className="find-problem" role="alert">{problem}</p>
      {step === "found" && (
        <>
          <div className="gate-actions">
            {album && face && <button type="button" className="button" onClick={() => search(face, !everywhere)}>{everywhere ? `Only look in ${album.title}` : "Look in the whole vault"}</button>}
            <button type="button" className="button is-plain" onClick={() => { setFace(null); setResult({ photos: [], unread: 0 }); setStep("start"); }}>Take another selfie</button>
          </div>
          <Found photos={result.photos} unread={result.unread} where={where} />
        </>
      )}
    </div>
  );
}
