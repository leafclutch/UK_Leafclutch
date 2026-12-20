import type { HeroData } from "@/types/content";
import Image from "next/image";
import Button from "../ui/Button";
import { Reveal } from "../ui/Reveal";

const IMAGE_POSITIONS = [
  { top: "-30%", left: "-15%", width: "24%", rotate: "-15deg", zIndex: 1 },
  { top: "-30%", right: "-15%", width: "24%", rotate: "15deg", zIndex: 1 },
  { top: "-10%", left: "-5%", width: "28%", rotate: "-10deg", zIndex: 2 },
  { top: "-10%", right: "-5%", width: "28%", rotate: "10deg", zIndex: 2 },
  { top: "10%", left: "5%", width: "34%", rotate: "-5deg", zIndex: 3 },
  { top: "10%", right: "5%", width: "34%", rotate: "5deg", zIndex: 3 },
  { top: "25%", left: "15%", width: "42%", rotate: "-2deg", zIndex: 4 },
  { top: "25%", right: "15%", width: "42%", rotate: "2deg", zIndex: 4 },
  { top: "40%", left: "24%", width: "52%", rotate: "0deg", zIndex: 10 },
  { top: "15%", left: "38%", width: "24%", rotate: "0deg", zIndex: 0 },
];

const STATS = [
  "You own the code",
  "UK-hours contact",
  "Reply within 1 UK working day",
];

const HERO_IMAGES = Array.from(
  { length: 10 },
  (_, i) => `/hero/hero-${String(i + 1).padStart(2, "0")}.webp`,
);

const Hero = ({ data }: { data: HeroData }) => {
  const { heading, body, primary_cta, secondary_cta } = data;
  const stats = STATS;

  return (
    <section
      aria-labelledby="hero-heading"
      className="section-padding relative overflow-x-clip"
    >
      {/* Dot grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,0,0,0.06)_1px,transparent_1px)] bg-size-[24px_24px]"
      />

      {/* Glow behind heading */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-100 w-150 max-w-full -translate-x-1/2 translate-y-[-60%] rounded-full bg-primary/10 blur-3xl"
      />

      {/* Technical borders (large screens only) */}
      <div aria-hidden="true" className="pointer-events-none hidden lg:block">
        <div className="absolute inset-x-0 top-16 h-px bg-primary/10" />
        <div className="absolute inset-x-0 bottom-24 h-px bg-primary/10" />
        <div className="absolute inset-y-0 left-8 w-px bg-primary/10 md:left-16" />
        <div className="absolute inset-y-0 right-8 w-px bg-primary/10 md:right-16" />

        {/* Crosshairs */}
        {[
          "top-16 left-8 md:left-16 -translate-x-1/2 -translate-y-1/2",
          "top-16 right-8 md:right-16 translate-x-1/2 -translate-y-1/2",
          "bottom-24 left-8 md:left-16 -translate-x-1/2 translate-y-1/2",
          "bottom-24 right-8 md:right-16 translate-x-1/2 translate-y-1/2",
        ].map((pos) => (
          <div key={pos} className={`absolute h-4 w-4 ${pos}`}>
            <div className="absolute inset-x-0 top-1/2 h-px bg-primary/40" />
            <div className="absolute inset-y-0 left-1/2 w-px bg-primary/40" />
          </div>
        ))}
      </div>

      <div className="section-inner relative z-10 flex flex-col items-center text-center">
        <Reveal>
          <div className="mx-auto flex max-w-4xl flex-col items-center pt-12">
            <h1
              id="hero-heading"
              data-split
              className="hero-heading-text max-w-4xl text-primary"
            >
              {heading}
            </h1>

            <p
              data-reveal
              className="mt-5 max-w-2xl text-pretty text-lg leading-relaxed text-text-medium"
            >
              {body}
            </p>

            <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
              <Button
                href={primary_cta?.href ?? "#contact"}
                label={primary_cta?.label ?? "Get in touch"}
                variant="primary"
                showArrow
                className="text-background"
              />
              <Button
                href={secondary_cta?.href ?? "#services"}
                label={secondary_cta?.label ?? "Explore services"}
                variant="outline"
                showArrow
              />
            </div>

            {stats && stats.length > 0 && (
              <ul className="mt-12 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
                {stats.map((stat) => (
                  <li
                    key={stat}
                    className="border border-primary/10 bg-white/30 px-4 py-2 text-xs font-bold uppercase tracking-wider text-text-medium"
                  >
                    {stat}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Reveal>

        {/* Image collage */}
        {HERO_IMAGES.length > 0 && (
          <div
            aria-hidden="true"
            className="relative mx-auto mt-16 h-75 w-full max-w-6xl sm:mt-24 sm:h-125 md:h-175"
          >
            {HERO_IMAGES.map((src, i) => (
              <div
                key={`${src}-${i}`}
                className={`absolute shadow-2xl transition-transform duration-300 hover:z-50! hover:scale-105 ${
                  i > 3 ? "hidden sm:block" : ""
                }`}
                style={{ ...IMAGE_POSITIONS[i], transformOrigin: "center" }}
              >
                <div className="glass-blur overflow-hidden rounded-xl border border-white/40 p-1.5 shadow-xl">
                  <div className="relative aspect-4/3 overflow-hidden rounded-lg">
                    <Image
                      src={src}
                      alt=""
                      fill
                      sizes="(min-width: 1024px) 30vw, 50vw"
                      className="object-cover"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default Hero;
