"use client";

import { Outfit } from "next/font/google";
import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { createDriver } from "./story";

const outfit = Outfit({ subsets: ["latin"], weight: "300" });

// Fills its parent. ref gives scroll(p) and part(name, value), both 0 to 1.
// onStatus: "loading", "on" or "off". onStats: { fps, ratio }, fps is null with reduced motion.
export default function Bottle({ ref, onStatus, onStats }) {
  const box = useRef(null);
  const stage = useRef(null);
  const callbacks = useRef({});
  const [driver] = useState(createDriver);
  const [on, setOn] = useState(false);

  useEffect(() => {
    callbacks.current = { onStatus, onStats };
  });

  useImperativeHandle(ref, () => ({
    scroll(p) {
      driver.scroll(p);
      stage.current?.faceFront();
    },
    part(name, value) {
      driver.part(name, value);
      stage.current?.faceFront();
    },
  }), [driver]);

  // Next.js hides a page you leave instead of removing it. This clean-up runs then too.
  useEffect(() => {
    const life = new AbortController();
    const report = (status) => {
      setOn(status === "on");
      callbacks.current.onStatus?.(status);
    };
    const giveUp = (error) => {
      if (life.signal.aborted) return;
      console.warn("3D is off:", error.message);
      life.abort();
      stage.current = null;
      report("off");
    };
    import("./scene")
      .then(({ createStage }) => {
        life.signal.throwIfAborted();
        return createStage({
          box: box.current,
          driver,
          font: outfit.style.fontFamily,
          signal: life.signal,
          onStats: (stats) => callbacks.current.onStats?.(stats),
          onLost: () => giveUp(new Error("The graphics context was lost")),
        });
      })
      .then((made) => {
        if (life.signal.aborted) return;
        stage.current = made;
        report("on");
      })
      .catch(giveUp);
    return () => {
      life.abort();
      stage.current = null;
      report("loading");
    };
  }, [driver]);

  return (
    <div
      role="img"
      aria-label="A rounded glass perfume bottle, wet with rain, in front of the word Afterrain"
      className="relative h-full w-full overflow-hidden bg-[#3a2e4a]"
    >
      <div ref={box} className="absolute inset-0" />
      <picture>
        <source media="(max-aspect-ratio: 95/100)" srcSet="/bottle/still-phone.webp" />
        <img
          src="/bottle/still-wide.webp"
          alt=""
          fetchPriority="high"
          className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-700 motion-reduce:transition-none ${on ? "opacity-0" : ""}`}
        />
      </picture>
    </div>
  );
}
