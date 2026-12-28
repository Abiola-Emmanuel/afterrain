"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Bottle from "@/components/bottle/bottle";
import { REST, TALL, clamp, nextRest, sceneAt } from "@/components/bottle/story";
import Drop from "./drop";

// In the order the scene reports their places: spray head, cap, liquid.
const NOTES = ["Violet leaf", "Wet stone", "Vetiver"];
// From part to label on wide screens, as a share of the width and height.
const REACH = [[-0.1, -0.1], [0.06, 0.2], [0.14, 0.12]];

const FADE = "transition-opacity duration-500 motion-reduce:transition-none";
const HEADLINE = "text-[clamp(1.75rem,min(4vw,6.4svh),5.75rem)] leading-[1.08] tracking-[-0.02em] text-balance tall:text-[clamp(1.75rem,min(9vw,4.8svh),4.5rem)]";
const LEFT = "absolute bottom-[5svh] left-(--pad) w-[min(24vw,26rem)] tall:right-(--pad) tall:w-auto";

// The lit part is the share of bottles left.
function Ring({ left, stock, className }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={`-rotate-90 ${className}`}>
      <g fill="none" strokeWidth="0.5">
        <circle cx="50" cy="50" r="49" stroke="#fff4da" strokeOpacity="0.25" />
        <circle
          cx="50"
          cy="50"
          r="49"
          stroke="#ffc04d"
          strokeWidth="0.6"
          pathLength="1"
          strokeDasharray={`${stock ? left / stock : 0} 2`}
          className="transition-[stroke-dasharray] duration-700 motion-reduce:transition-none"
        />
      </g>
    </svg>
  );
}

export default function ScrollStory({ header }) {
  const section = useRef(null);
  const stage = useRef(null);
  const panel = useRef(null);
  const lines = useRef([]);
  const labels = useRef([]);
  const [status, setStatus] = useState("loading");
  const [scene, setScene] = useState(0);
  const [late, setLate] = useState(false); // past the middle: the panel is the one of scene 4
  const [drop, setDrop] = useState(null);
  const still = status === "off";

  // Next.js clears the refs of a page you leave a moment before it stops the timers and listeners.
  const progress = useCallback(() => {
    if (!stage.current) return 0;
    const length = section.current.offsetHeight - stage.current.offsetHeight;
    return length > 0 ? clamp(-section.current.getBoundingClientRect().top / length) : 0;
  }, []);
  const scrollTo = useCallback((p, behavior) => {
    const length = section.current.offsetHeight - stage.current.offsetHeight;
    window.scrollTo({ top: section.current.offsetTop + p * length, behavior });
  }, []);

  useEffect(() => {
    const update = () => {
      const p = progress();
      setScene(sceneAt(p, still));
      setLate(p > 0.5);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [progress, still]);

  // Stopping between two scenes glides on to the next. Any scroll by the visitor takes over.
  // Browsers without "scrollend" just stay where they are.
  const rested = useRef(0);
  useEffect(() => {
    if (still) return;
    const settle = () => {
      const p = progress();
      const next = nextRest(p, rested.current);
      if (next !== null) scrollTo(next, "smooth");
      rested.current = next ?? REST.find((rest) => Math.abs(p - rest) < 0.005) ?? rested.current;
    };
    window.addEventListener("scrollend", settle);
    return () => window.removeEventListener("scrollend", settle);
  }, [progress, scrollTo, still]);

  // The panel is hidden but still focused: Enter would press a button nobody can see.
  // Focus goes to the stage, so Tab still finds the header link and then this button.
  const reserving = scene === 0 || scene === 3;
  useEffect(() => {
    if (!reserving && panel.current.contains(document.activeElement)) stage.current.focus({ preventScroll: true });
  }, [reserving]);

  function showPanel() {
    if (!reserving) scrollTo(1, "instant");
  }

  // Written straight to the page, because it runs on every frame.
  const placeLabels = useCallback((points) => {
    if (!stage.current) return;
    const { clientWidth: width, clientHeight: height } = stage.current;
    const tall = width < height * TALL;
    points.forEach(([x, y], i) => {
      const label = labels.current[i];
      // Phones: one column at the right edge.
      const toX = tall ? width - label.offsetWidth - 30 : x + width * REACH[i][0];
      const toY = tall ? y : y + height * REACH[i][1];
      const left = toX < x ? toX - 10 - label.offsetWidth : toX + 10;
      label.style.transform = `translate(${left}px, ${toY}px) translateY(-50%)`;
      const line = lines.current[i];
      line.setAttribute("d", `M${x} ${y}L${toX} ${toY}`);
      line.nextElementSibling.setAttribute("cx", x);
      line.nextElementSibling.setAttribute("cy", y);
    });
  }, []);

  const show = (visible) => `${FADE} ${visible ? "" : "pointer-events-none opacity-0"}`;

  return (
    <section ref={section} aria-label="The story of the bottle" className="relative h-[490svh]">
      <div ref={stage} tabIndex={-1} className="outline-none sticky top-0 h-svh overflow-hidden [--pad:clamp(1.25rem,3vw,4.5rem)]">
        <Bottle progress={progress} status={status} onStatus={setStatus} onPoints={placeLabels} />
        <div className="shade pointer-events-none absolute inset-0" />
        {header}

        {!still && (
          <Ring
            left={drop ? drop.stock - drop.reserved : 0}
            stock={drop?.stock}
            className={`ring-size pointer-events-none absolute ${show(scene === 3)}`}
          />
        )}

        <div className="pointer-events-none absolute inset-0">
          <h1 className={`${LEFT} ${HEADLINE} tall:bottom-[14.5rem] short:tall:bottom-[10.75rem] ${show(scene === 0)}`}>
            The air after rain, in glass
          </h1>
          <h2 className={`${LEFT} ${HEADLINE} tall:bottom-[12svh] ${show(scene === 1)}`}>Rain, held in glass</h2>
          <div className={show(scene === 2)}>
            <h2
              className={`${LEFT} ${HEADLINE} tall:bottom-[12svh] ${still ? "" : "wide:top-[14svh] wide:bottom-auto wide:w-[32vw]"}`}
            >
              What the rain leaves behind
            </h2>
            {!still && (
              <svg aria-hidden="true" className="absolute inset-0 h-full w-full">
                {NOTES.map((note, i) => (
                  <g key={note}>
                    <path
                      ref={(element) => {
                        lines.current[i] = element;
                      }}
                      stroke="#fff4da"
                      strokeOpacity="0.7"
                    />
                    <circle r="3" fill="#fff4da" />
                  </g>
                ))}
              </svg>
            )}
            <ul
              className={`text-[clamp(1rem,1.5vw,1.75rem)] ${still ? "absolute right-(--pad) bottom-[5svh] tall:right-auto tall:bottom-[3svh] tall:left-(--pad) tall:flex tall:gap-5" : ""}`}
            >
              {NOTES.map((note, i) => (
                <li
                  key={note}
                  ref={(element) => {
                    labels.current[i] = element;
                  }}
                  className={still ? "" : "absolute top-0 left-0 whitespace-nowrap"}
                >
                  {note}
                </li>
              ))}
            </ul>
          </div>
          <h2 className={`${LEFT} ${HEADLINE} tall:bottom-[17.5rem] short:tall:bottom-[14rem] ${show(scene === 3)}`}>One bottle each</h2>
        </div>

        <div
          ref={panel}
          onFocus={showPanel}
          className={`absolute right-(--pad) bottom-[5svh] w-[min(21.5vw,20rem)] tall:bottom-5 tall:left-(--pad) tall:w-auto ${late ? "tall:h-60 short:tall:h-50" : "tall:h-48 short:tall:h-36"} ${show(reserving)}`}
        >
          {still && drop && scene === 3 && (
            <Ring
              left={drop.stock - drop.reserved}
              stock={drop.stock}
              className="mb-3 size-12 overflow-visible [&_circle]:stroke-[5] tall:absolute tall:right-0 tall:bottom-full"
            />
          )}
          <Drop onDrop={setDrop} last={late} />
        </div>
      </div>
    </section>
  );
}
