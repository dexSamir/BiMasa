import { games, type Result } from "./model";
import { archivedMatch } from "./metrics";
import { Art } from "./art";
export function Entry({ h }: { h: Result }) {
  return (
    <article className="row record">
      <div className={"thumb c" + h.game}>
        {archivedMatch(h) ? "★" : <Art g={h.game} />}
      </div>
      <span>
        {archivedMatch(h) ? "Arşiv · Tepki kartları" : games[h.game].name}
        <small>
          {new Date(h.date).toLocaleString("tr", {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          })}{" "}
          · {Math.floor(h.seconds / 60)}:
          {String(h.seconds % 60).padStart(2, "0")}
        </small>
      </span>
      <div className="outcome" data-result={h.result}>
        {h.result}
        <small>{h.score}</small>
      </div>
    </article>
  );
}
