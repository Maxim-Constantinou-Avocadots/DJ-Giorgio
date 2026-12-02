import { useEffect, useRef } from "react";
import { sound } from "../../lib/sound";

// The logomark's geometry (x, y, w, h, thin), measured from the brand manual, at 1×.
const MARK: [number, number, number, number, 0 | 1][] = [
  [0, 95, 20, 48, 0], [31.5, 67, 20, 110, 0], [62.5, 29, 20, 49, 0], [62.5, 160, 20, 49, 0],
  [69.5, 88, 6, 62, 1], [94, 0, 20, 49, 0], [94, 95, 20, 48, 0], [94, 189, 20, 49, 0],
  [101, 60, 6, 24, 1], [101, 154, 6, 24, 1], [125, 95, 20, 48, 0], [125, 160, 20, 49, 0],
  [132, 31, 6, 53, 1], [157, 93, 20, 84, 0], [164, 69, 6, 15, 1], [189, 95, 20, 48, 0],
];
const SCALE = 3.4;

const pills = MARK.map(([x, y, w, h, thin], i) => ({
  i,
  layer: i % 3,
  style: { left: x * SCALE, top: y * SCALE, width: w * SCALE, height: h * SCALE },
  cls: `pi d${i % 5}${thin ? " thin" : ""}`,
}));

/**
 * The hero's supergraphic: the logomark blown up, drifting with the pointer, and pulsing to the
 * music when sound is on. `tone="black"` draws it in black for the blue contact band.
 */
export default function HeroEq({ tone = "brand", interactive = true }: { tone?: "brand" | "black"; interactive?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const bars = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (!interactive) return;
    const el = box.current;
    const host = el?.closest("section") as HTMLElement | null;
    if (!el || !host) return;
    const move = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      host.style.setProperty("--px", (((e.clientX - r.left) / r.width - 0.5) * 36).toFixed(1));
      host.style.setProperty("--py", (((e.clientY - r.top) / r.height - 0.5) * 28).toFixed(1));
    };
    const leave = () => {
      host.style.setProperty("--px", "0");
      host.style.setProperty("--py", "0");
    };
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerleave", leave);

    let raf = 0;
    const loop = () => {
      const lv = sound.levels();
      if (lv) {
        bars.current.forEach((b, i) => {
          if (b) b.style.transform = `scaleY(${(0.5 + (lv[(i * 3 + 1) % 22] / 255) * 0.8).toFixed(3)})`;
        });
        raf = requestAnimationFrame(loop);
      }
    };
    const onSound = () => {
      const on = sound.isPlaying();
      el.classList.toggle("live", on);
      cancelAnimationFrame(raf);
      if (on) loop();
      else bars.current.forEach((b) => b && (b.style.transform = ""));
    };
    const unsub = sound.subscribe(onSound);
    return () => {
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(raf);
      unsub();
    };
  }, [interactive]);

  return (
    <div ref={box} className={`heq${tone === "black" ? " blk" : ""}`} aria-hidden="true">
      {[0, 1, 2].map((layer) => (
        <div key={layer} className={`lay l${layer + 1}`}>
          {pills
            .filter((p) => p.layer === layer)
            .map((p) => (
              <div key={p.i} className="pw" style={p.style}>
                <div className="pl" ref={(n) => { bars.current[p.i] = n; }}>
                  <div className={p.cls} />
                </div>
              </div>
            ))}
        </div>
      ))}
    </div>
  );
}
