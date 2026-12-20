"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import type { ServicesData } from "@/types/content";

type Props = {
  groups: ServicesData["groups"];
};

const ServiceList = ({ groups }: Props) => {
  const listRef = useRef<HTMLOListElement>(null);

  useGSAP(
    () => {
      const list = listRef.current;
      if (!list || groups.length < 2) return;

      const media = gsap.matchMedia();

      media.add("(prefers-reduced-motion: no-preference)", () => {
        const rows = Array.from(
          list.querySelectorAll<HTMLElement>("[data-service-row]"),
        );

        if (rows.length < 2) return;

        const getPeek = () => (window.innerWidth < 640 ? 12 : 20);

        const firstCenter = rows[0].offsetTop + rows[0].offsetHeight / 2;

        const getInitialY = (index: number) => {
          const row = rows[index];
          const rowCenter = row.offsetTop + row.offsetHeight / 2;

          return firstCenter - rowCenter + index * getPeek();
        };

        const getInitialRotation = (index: number) =>
          -Math.min(index * 2.2, 10);

        // Reserve the final part of the animation for shadow removal.
        const shadowDuration = 0.2;
        const shadowStagger = 0.02;
        const shadowStart =
          1 - shadowDuration - (rows.length - 1) * shadowStagger;

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: list,
            start: "top 85%",
            end: "top 20%",
            scrub: 0.6,
            invalidateOnRefresh: true,
          },
        });

        tl.fromTo(
          rows,
          {
            y: (index) => getInitialY(index),
            rotation: (index) => getInitialRotation(index),
            transformOrigin: "100% 50%",
            boxShadow: "0px 20px 20px -8px rgba(0, 0, 0, 0.22)",
            force3D: true,
          },
          {
            y: 0,
            rotation: 0,
            ease: "none",
            stagger: 0,
            force3D: true,
            duration: 1,
          },
          0,
        );

        // Remove shadows progressively as the panels unfold.
        tl.to(
          rows,
          {
            boxShadow: "0px 0px 0px 0px rgba(0, 0, 0, 0)",
            duration: shadowDuration,
            stagger: shadowStagger,
            ease: "none",
          },
          shadowStart,
        );
      });

      return () => media.revert();
    },
    {
      scope: listRef,
      dependencies: [groups.length],
    },
  );

  return (
    <ol
      ref={listRef}
      aria-label="Our services"
      className="relative isolate mt-12"
    >
      {groups.map((group, index) => (
        <li
          key={`${group.id}-${index}`}
          data-service-row
          style={{
            zIndex: groups.length - index,
          }}
          className="relative border-y border-primary/15 bg-background px-4 py-7 sm:px-10 sm:py-9 lg:py-10 will-change-transform"
        >
          <article className="grid gap-6 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.2fr)] sm:gap-x-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-x-10">
            <div className="flex items-start gap-4">
              <span
                aria-hidden="true"
                className="pt-1 font-jakarta text-sm font-bold tabular-nums text-accent"
              >
                {String(index + 1).padStart(2, "0")}
              </span>

              <h3 className="font-jakarta text-3xl font-semibold leading-none tracking-tight text-primary sm:text-4xl lg:text-5xl">
                {group.title}
              </h3>
            </div>

            {group.description && (
              <p className="max-w-prose text-base leading-snug text-text-dark sm:text-lg">
                {group.description}
              </p>
            )}

            <ul
              aria-label={`${group.title} services`}
              className="space-y-4 sm:col-start-2 lg:col-start-3"
            >
              {group.items.map((item) => (
                <li key={item.id}>
                  <h4 className="font-jakarta font-semibold leading-snug text-primary">
                    {item.title}
                  </h4>

                  {item.summary && (
                    <p className="mt-1 text-sm leading-relaxed text-text-medium">
                      {item.summary}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </article>
        </li>
      ))}
    </ol>
  );
};

export default ServiceList;
