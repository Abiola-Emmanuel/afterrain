"use client";

import { Outfit } from "next/font/google";
import { useEffect, useRef, useState } from "react";

const outfit = Outfit({ subsets: ["latin"], weight: "300" });

// Fills its parent. progress(): how far the page is scrolled, 0 to 1.
// status: "loading", "on" or "off" (no 3D, or reduced motion). See createStage for onPoints.
export default function Bottle({ progress, status, onStatus, onPoints }) {
  const box = useRef(null);
  const callbacks = useRef({});

  useEffect(() => {
    callbacks.current = { progress, onStatus, onPoints };
  });

  // Next.js hides a page you leave instead of removing it. This clean-up runs then too.
  useEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    let life;
    const report = (status) => callbacks.current.onStatus(status);

    function start() {
      if (calm.matches) return report("off"); // the 3D is not even downloaded
      const mine = (life = new AbortController());
      const giveUp = (error) => {
        if (mine.signal.aborted) return;
        console.warn("3D is off:", error.message);
        mine.abort();
        report("off");
      };
      import("./scene")
        .then(({ createStage }) => {
          mine.signal.throwIfAborted();
          return createStage({
            box: box.current,
            progress: () => callbacks.current.progress(),
            font: outfit.style.fontFamily,
            signal: mine.signal,
            onPoints: (points) => callbacks.current.onPoints(points),
            onLost: () => giveUp(new Error("The graphics context was lost")),
          });
        })
        .then(() => {
          if (!mine.signal.aborted) report("on");
        })
        .catch(giveUp);
    }
    function stop() {
      life?.abort();
      report("loading");
    }
    const restart = () => {
      stop();
      start();
    };

    start();
    calm.addEventListener("change", restart);
    return () => {
      calm.removeEventListener("change", restart);
      stop();
    };
  }, []);

  const still = "pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-700 motion-reduce:transition-none";
  return (
    <div
      role="img"
      aria-label="A rounded glass perfume bottle, wet with rain, in front of the word Afterrain"
      className="relative h-full w-full overflow-hidden bg-[#3a2e4a]"
    >
      <div ref={box} className="absolute inset-0" />
      {status === "off" ? (
        <picture>
          <source media="(max-aspect-ratio: 6/5)" srcSet="/bottle/still-phone.webp" />
          <img src="/bottle/still-wide.webp" alt="" className={still} />
        </picture>
      ) : (
        // While loading: the first scene. Reduced motion goes straight to the whole bottle.
        <picture>
          <source
            media="(prefers-reduced-motion: reduce) and (max-aspect-ratio: 6/5)"
            srcSet="/bottle/still-phone.webp"
          />
          <source media="(prefers-reduced-motion: reduce)" srcSet="/bottle/still-wide.webp" />
          <source media="(max-aspect-ratio: 6/5)" srcSet="/bottle/box-phone.webp" />
          <img
            src="/bottle/box-wide.webp"
            alt=""
            fetchPriority="high"
            className={`${still} ${status === "on" ? "opacity-0" : ""}`}
          />
        </picture>
      )}
    </div>
  );
}
