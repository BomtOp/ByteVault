import { Campus } from "@/components/home/campus";
import { Darkroom } from "@/components/home/darkroom";
import { FilmStrip } from "@/components/home/film-strip";
import { Glimpses } from "@/components/home/glimpses";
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
import { getAlbums } from "@/features/gallery/repository";
import { unlockMode } from "@/server/session";

export default async function Home() {
  const [albums, mode] = await Promise.all([getAlbums(), unlockMode()]);
  return (
    <MotionSettings>
      <Covers ready={albums.filter((a) => a.cover).map((a) => a.slug)}>
        <a href="#latest" className="skip">
          Skip to the albums
        </a>
        <Nav />
        <main>
          <Hero />
          <Ribbons />
          <FilmStrip />
          <YearStacks />
          <Glimpses />
          <Darkroom />
          <UnlockSteps open={mode !== "off"} />
          <Campus />
        </main>
        <SignOff />
        <Companion />
        <Sparks />
      </Covers>
    </MotionSettings>
  );
}
