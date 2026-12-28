"use client";

import { useRef, useState } from "react";
import Bottle from "@/components/bottle/bottle";
import { PARTS, story } from "@/components/bottle/story";

const LABELS = {
  scroll: "Scroll",
  turn: "Turn",
  warm: "Rain to warm",
  cap: "Cap",
  spray: "Spray head",
  liquid: "Liquid",
};

export default function Controls() {
  const bottle = useRef(null);
  const [values, setValues] = useState({ scroll: 0, ...story(0) });
  const [status, setStatus] = useState("loading");
  const [stats, setStats] = useState(null);

  function change(name, value) {
    if (name === "scroll") {
      bottle.current.scroll(value);
      setValues({ scroll: value, ...story(value) });
    } else {
      bottle.current.part(name, value);
      setValues((old) => ({ ...old, [name]: value }));
    }
  }

  let info = "Loading…";
  if (status === "off") info = "3D isn't available here, so this is a still picture.";
  else if (status === "on" && stats) {
    const speed = stats.fps === null ? "Reduced motion" : `${stats.fps} frames per second`;
    info = `${speed}, sharpness ${stats.ratio.toFixed(2)}`;
  }

  return (
    <div className="relative h-svh">
      <Bottle ref={bottle} onStatus={setStatus} onStats={setStats} />
      <details
        open
        className="absolute inset-x-3 bottom-3 rounded-2xl bg-[#16111f]/80 px-4 text-sm text-[#efe6f5] sm:right-auto sm:left-6 sm:bottom-6 sm:w-76"
      >
        <summary className="min-h-11 cursor-pointer py-3 tabular-nums">{info}</summary>
        <fieldset
          disabled={status !== "on"}
          className="grid grid-cols-2 gap-x-4 pb-3 disabled:opacity-50 sm:grid-cols-1"
        >
          <legend className="sr-only">Move the bottle</legend>
          {["scroll", ...PARTS].map((name) => (
            <label key={name} className="block">
              {LABELS[name]}
              <input
                type="range"
                min="0"
                max="1"
                step="0.001"
                value={values[name]}
                onChange={(event) => change(name, Number(event.target.value))}
                className="block h-7 w-full accent-[#ab8bd6]"
              />
            </label>
          ))}
        </fieldset>
      </details>
    </div>
  );
}
