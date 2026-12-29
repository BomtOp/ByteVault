"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { collect, getCode, leave } from "@/app/unlock/actions";
import { Doodle } from "@/components/doodles/doodle";
import { Scatter, type Mark } from "@/components/doodles/scatter";
import { Title } from "@/components/motion/title";
import { Cover } from "@/components/site/cover";
import { InstagramLink, useInsideInstagram, usePhone } from "@/components/site/instagram-link";
import { site } from "@/content/site";
import { profileInApp } from "@/features/unlock/instagram-links";
import type { Mode, State } from "@/features/unlock/unlock";
import { thrown } from "@/lib/motion";

const marks: Mark[] = [["heart", 90, 14, 5, "red", 10], ["plane", 4, 78, 5, "purple", -4], ["spark", 52, 8, 3.6, "purple"], ["crown", 94, 74, 4.6, "red", 12]];

type Props = {
  mode: Mode;
  /** How an unlock started earlier on this device is doing, if there is one. */
  pending: State | null;
  viewer: { username: string; expiresAt: string } | null;
  prints: { id: string }[];
  back: { href: string; label: string };
};

export function Unlock({ mode, pending, viewer, prints, back }: Props) {
  const router = useRouter();
  const phone = usePhone();
  const inside = useInsideInstagram();
  const [busy, run] = useTransition();
  const [code, setCode] = useState<{ code: string; until: number } | null>(null);
  const [state, setState] = useState<State | null>(pending);
  const [problem, setProblem] = useState("");
  const [copied, setCopied] = useState(false);
  const [done, setDone] = useState(false);
  const started = code !== null || pending !== null;
  const waiting = started && !done && !["rejected", "expired"].includes(state ?? "");

  // Asks how the code is doing, but only while the page is being looked at.
  const collecting = useRef(false);
  useEffect(() => {
    if (!waiting) return;
    const ask = async () => {
      if (document.hidden || collecting.current) return;
      try {
        const { state } = (await (await fetch("/api/unlock", { cache: "no-store" })).json()) as { state: State | null };
        setState(state ?? "expired");
        if (state !== "approved") return;
        collecting.current = true;
        if (await collect()) setDone(true);
        collecting.current = false;
      } catch {
        // Offline for a moment. The next round tries again.
      }
    };
    ask();
    const timer = setInterval(ask, mode === "admin" ? 10_000 : 3000);
    document.addEventListener("visibilitychange", ask);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", ask);
    };
  }, [waiting, mode]);

  const start = () => run(async () => {
    setProblem("");
    setCopied(false);
    const got = await getCode();
    if ("problem" in got) return setProblem(got.problem);
    setState("waiting");
    setCode(got);
  });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code!.code);
      setCopied(true);
    } catch {
      setProblem("Your browser didn\u2019t allow copying. Press and hold the code instead.");
    }
  };

  // Leaving for Instagram takes the code along, ready to paste.
  const take = () => void navigator.clipboard?.writeText(code!.code).then(() => setCopied(true), () => {});

  const open = done || viewer;
  return (
    <section className="gate" data-open={open ? "" : undefined}>
      <Scatter marks={marks} />
      <div className="wrap gate-in">
        <div className="gate-copy">
          {open ? (
            <>
              <Title key="in" id="gate-title" as="h1" mark="in!">You&rsquo;re in!</Title>
              <p className="lead">Every album is open on this device{viewer && !done ? ` until ${new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" }).format(new Date(viewer.expiresAt))}` : " for 30 days"}. </p>
              <div className="gate-actions">
                <Link href={back.href} className="button">{back.label}</Link>
                {!done && <button type="button" className="gate-quiet" onClick={() => run(async () => { await leave(); router.refresh(); })} disabled={busy}>Lock this device</button>}
              </div>
            </>
          ) : (
            <>
              <Title key="out" id="gate-title" as="h1" mark="everything.">Follow once, see everything.</Title>
              {mode === "off" ? (
                <p className="lead">Unlocking isn&rsquo;t open yet: the club still has to connect Instagram. Covers are open to everyone in the meantime.</p>
              ) : !started ? (
                <>
                  <p className="lead">Follow @{site.instagram.handle}, then send the club a one-time code. {mode === "instagram" ? "We check the follow with Instagram and open every album." : "Automatic checking is off right now, so someone from the club checks each code by hand. It can take a while."}</p>
                  <div className="gate-actions"><button type="button" className="button" onClick={start} disabled={busy}>{busy ? "Making a code" : "Get my code"}</button></div>
                </>
              ) : (
                <Progress inside={inside} mode={mode} state={state} again={start} busy={busy} shown={code !== null} />
              )}
            </>
          )}
          {problem && <p role="alert" className="gate-problem">{problem}</p>}
          {!open && mode !== "off" && <p className="gate-fine">We keep your Instagram username and whether you follow the club. {mode === "instagram" ? "We check again each week, and unfollowing ends access." : "Access lasts 30 days."} <Link href="/privacy">Privacy</Link></p>}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {open ? (
            <motion.ul key="prints" className="gate-prints" aria-hidden="true" initial="hide" animate="show" transition={{ staggerChildren: 0.09 }}>
              {prints.map((p, i) => (
                <motion.li key={p.id} style={{ rotate: `${[-4, 3, -2, 5, -3, 2][i]}deg` }} variants={{ hide: { opacity: 0, y: 60, scale: 0.7 }, show: { opacity: 1, y: 0, scale: 1 } }} transition={thrown}>
                  <Cover album={p} sizes="(max-width: 760px) 40vw, 18vw" />
                </motion.li>
              ))}
            </motion.ul>
          ) : code && waiting ? (
            <motion.div key="ticket" className="ticket" initial={{ y: 80, rotate: 10, opacity: 0 }} animate={{ y: 0, rotate: -2.5, opacity: 1 }} exit={{ y: -80, rotate: -12, opacity: 0 }} transition={thrown}>
              <span className="tape" aria-hidden="true" />
              <p>Your one-time code</p>
              <strong translate="no">{code.code}</strong>
              <Left until={code.until} onEnd={() => setState((s) => (s === "waiting" ? "expired" : s))} />
              {inside ? (
                <>
                  <InstagramLink to="chat" className="button ticket-copy" orElse={phone ? profileInApp(phone) : undefined} onPress={take}>{phone === "android" ? "Open Byte Club chat" : "Message Byte Club"}</InstagramLink>
                  <ol className="ticket-steps">
                    <li>Tap the button. It copies your code and opens {phone === "android" ? "the chat" : <>@{site.instagram.handle} in the app. Tap Message there</>}.</li>
                    <li>Paste the code and send it.</li>
                    <li>Open the link in the club&rsquo;s bio again and tap Unlock. If you follow the club, the albums open.</li>
                  </ol>
                  <p className="ticket-hint">Nothing opened? <button type="button" onClick={copy}>{copied ? "Code copied" : "Copy the code"}</button>, close this page and tap Message on the club&rsquo;s profile.</p>
                </>
              ) : (<>
              <div className="ticket-actions">
                <button type="button" className="button line" onClick={copy}>{copied ? "Copied" : "Copy code"}</button>
                <InstagramLink to="chat" className="button" onPress={take}>{phone === "iphone" ? "Open Instagram" : "Open Instagram chat"}</InstagramLink>
              </div>
              {phone === "iphone" && <p className="ticket-hint">Tap Message on the club&rsquo;s page and paste the code. Nothing opened? <InstagramLink to="chat" web onPress={take}>Open the chat in this browser</InstagramLink></p>}
              {phone === "android" && <p className="ticket-hint">Nothing opened? <InstagramLink to="chat" web onPress={take}>Open the chat in this browser</InstagramLink> <a href={profileInApp(phone)} onClick={take}>Open the club in the app</a> and tap Message.</p>}
              </>)}
            </motion.div>
          ) : (
            <motion.div key="crew" className="gate-crew" aria-hidden="true" initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 60, opacity: 0 }} transition={thrown}>
              {["bit", "mike", "watt"].map((who) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={who} src={`/crew/${who}.webp`} width={400} height={500} alt="" />
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}

const news: Record<Exclude<State, "approved" | "claimed">, [title: string, body: string]> = {
  waiting: ["Waiting for your message", "Send the code to the club, then come back here. This page opens by itself."],
  checking: ["Got it. Checking your follow", "Instagram is taking its time. Keep this page open."],
  not_following: ["You\u2019re not following yet", `Follow @${site.instagram.handle} and come back. No need to send the code again.`],
  rejected: ["The club couldn\u2019t find your follow", `Check that you follow @${site.instagram.handle}, then get a fresh code.`],
  expired: ["That code ran out", "Codes work once and only for a short while. Get a fresh one."],
};

function Progress({ inside, mode, state, again, busy, shown }: { inside: boolean; mode: Mode; state: State | null; again: () => void; busy: boolean; shown: boolean }) {
  const [title, body] = state === "approved" || state === "claimed" ? ["You follow the club", "Opening the albums."] : news[state ?? "waiting"];
  const over = state === "expired" || state === "rejected";
  const lostCode = !shown && state === "waiting";
  return (
    <div className="gate-news" role="status">
      {!over && <Doodle name={state === "not_following" ? "heart" : "spiral"} weight={7} />}
      <div>
        <h2>{title}</h2>
        <p>{state === "waiting" && mode === "admin" ? "Send the code to the club. Someone checks it by hand, so you can close this page and come back within a day." : state === "waiting" && inside ? "Send the code to the club, then open the bio link again and tap Unlock." : body}</p>
        {state === "not_following" && <InstagramLink to="profile" className="button">Follow @{site.instagram.handle}</InstagramLink>}
        {(over || lostCode) && <button type="button" className="button" onClick={again} disabled={busy}>Get a fresh code</button>}
      </div>
    </div>
  );
}

function Left({ until, onEnd }: { until: number; onEnd: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  const end = useRef(onEnd);
  useEffect(() => { end.current = onEnd; });
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= until) end.current();
    }, 1000);
    return () => clearInterval(timer);
  }, [until]);
  const s = Math.max(0, Math.round((until - now) / 1000));
  return <p className="ticket-left">{s > 3600 ? `Good for ${Math.round(s / 3600)} hours` : `Good for ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`}</p>;
}
