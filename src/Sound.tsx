import { Volume2, VolumeX } from "lucide-react";
import { useAudio, setAudio, sound } from "./audio";
export function Mute() {
  const a = useAudio();
  return (
    <button
      aria-label={a.enabled ? "Sesi kapat" : "Sesi aç"}
      title={a.enabled ? "Sesi kapat" : "Sesi aç"}
      onClick={() => setAudio({ enabled: !a.enabled })}
    >
      {a.enabled ? <Volume2 /> : <VolumeX />}
    </button>
  );
}
export function SoundSettings() {
  const a = useAudio();
  return (
    <section className="soundPanel">
      <h2>
        <Volume2 />
        Ses ayarları
      </h2>
      {(
        [
          ["enabled", "Ses açık"],
          ["game", "Oyun efektleri"],
          ["ui", "Arayüz sesleri"],
          ["notify", "Bildirim sesleri"],
        ] as const
      ).map(([k, label]) => (
        <label key={k}>
          {label}
          <input
            type="checkbox"
            checked={a[k]}
            onChange={(e) => setAudio({ [k]: e.currentTarget.checked })}
          />
        </label>
      ))}
      <label>
        Ses düzeyi · %{a.volume}
        <input
          type="range"
          min={0}
          max={100}
          value={a.volume}
          onChange={(e) => setAudio({ volume: e.currentTarget.valueAsNumber })}
        />
      </label>
      <button
        disabled={!a.enabled || !a.game || !a.volume}
        onClick={() => sound("turn")}
      >
        Sesi dene
      </button>
    </section>
  );
}
