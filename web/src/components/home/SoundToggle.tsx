import { useSyncExternalStore } from "react";
import { sound } from "../../lib/sound";

/** Sound on/off. `variant="icon"` for the nav, `"pill"` for the hero. Shares one engine. */
export default function SoundToggle({ variant = "icon" }: { variant?: "icon" | "pill" }) {
  const playing = useSyncExternalStore(sound.subscribe, sound.isPlaying, () => false);
  const eq = (
    <span className={`eqi${playing ? " on" : ""}`} aria-hidden="true">
      <i /><i /><i /><i />
    </span>
  );
  if (variant === "pill") {
    return (
      <button type="button" className="btn b-ghost btn-sm" style={{ background: "rgb(0 0 0 / .5)" }} onClick={() => sound.toggle()} aria-pressed={playing}>
        {eq}
        {playing ? "Sound off" : "Tap for sound"}
      </button>
    );
  }
  return (
    <button type="button" className="ib" onClick={() => sound.toggle()} aria-pressed={playing} aria-label={playing ? "Turn sound off" : "Turn sound on"}>
      {eq}
    </button>
  );
}
