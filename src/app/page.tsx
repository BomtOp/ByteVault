import { ContactSheet } from "@/components/home/contact-sheet";
import { FilmStrip } from "@/components/home/film-strip";
import { SignOff } from "@/components/home/sign-off";
import { UnlockSteps } from "@/components/home/unlock-steps";
import { YearStacks } from "@/components/home/year-stacks";
import { MotionSettings } from "@/components/motion/motion-settings";
import { Nav } from "@/components/site/nav";

export default function Home() {
  return (
    <MotionSettings>
      <a href="#latest" className="skip">
        Skip to the albums
      </a>
      <Nav />
      <main>
        <ContactSheet />
        <FilmStrip />
        <YearStacks />
        <UnlockSteps />
      </main>
      <SignOff />
    </MotionSettings>
  );
}
