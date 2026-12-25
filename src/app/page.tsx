import { Campus } from "@/components/home/campus";
import { Darkroom } from "@/components/home/darkroom";
import { FilmStrip } from "@/components/home/film-strip";
import { Hero } from "@/components/home/hero";
import { MeetTheCrew } from "@/components/home/meet-the-crew";
import { Ribbons } from "@/components/home/ribbons";
import { SignOff } from "@/components/home/sign-off";
import { UnlockSteps } from "@/components/home/unlock-steps";
import { YearStacks } from "@/components/home/year-stacks";
import { MotionSettings } from "@/components/motion/motion-settings";
import { Companion } from "@/components/play/companion";
import { Sparks } from "@/components/play/sparks";
import { Nav } from "@/components/site/nav";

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
        <MeetTheCrew />
        <FilmStrip />
        <YearStacks />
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
