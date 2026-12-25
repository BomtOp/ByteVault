import { Campus } from "@/components/home/campus";
import { Darkroom } from "@/components/home/darkroom";
import { FilmStrip } from "@/components/home/film-strip";
import { Hero } from "@/components/home/hero";
import { Ribbons } from "@/components/home/ribbons";
import { SignOff } from "@/components/home/sign-off";
import { UnlockSteps } from "@/components/home/unlock-steps";
import { YearStacks } from "@/components/home/year-stacks";
import { MotionSettings } from "@/components/motion/motion-settings";
import { Companion } from "@/components/play/companion";
import { Sparks } from "@/components/play/sparks";
import { Covers } from "@/components/site/cover";
import { Nav } from "@/components/site/nav";
import { covers } from "@/server/covers";

/** Covers are set on the server, so the page looks for changes every five minutes. */
export const revalidate = 300;

export default function Home() {
  return (
    <MotionSettings>
      <a href="#latest" className="skip">
        Skip to the albums
      </a>
      <Nav />
      <main>
        <Hero />
        <Ribbons />
        <Covers ready={[...covers().keys()]}>
          <FilmStrip />
          <YearStacks />
        </Covers>
        <Darkroom />
        <UnlockSteps />
        <Campus />
      </main>
      <SignOff />
      <Companion />
      <Sparks />
    </MotionSettings>
  );
}
