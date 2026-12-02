import { useMemo, useRef, useState } from "react";
import type { BookState, Entry, Pack } from "../data/types";
import { buildQueue, markWord, vocabEntries, vocabStats, type Kind, type Mark } from "../data/vocab";

export default function Vocab({
  pack,
  state,
  onChange,
}: {
  pack: Pack;
  state: BookState;
  onChange: (next: BookState) => void;
}) {
  const [kind, setKind] = useState<Kind>("w");
  const [queue, setQueue] = useState<Entry[] | null>(null);
  const [weakCount, setWeakCount] = useState(0);
  const [find, setFind] = useState("");
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(false);
  const [deckIndex, setDeckIndex] = useState(0);
  const [drag, setDrag] = useState(0);
  const [sheet, setSheet] = useState<"weak" | "mastered" | "cal" | "goal" | null>(null);
  const [sheetQ, setSheetQ] = useState("");
  const startX = useRef(0);
  const dragging = useRef(false);

  const deckDown = (e: React.TouchEvent) => {
    startX.current = e.touches[0].clientX;
    dragging.current = true;
  };
  const deckMove = (e: React.TouchEvent) => {
    if (!dragging.current) return;
    const dx = e.touches[0].clientX - startX.current;
    setDrag(Math.max(-40, Math.min(40, dx / 4)));
  };
  const deckUp = (e: React.TouchEvent) => {
    if (!dragging.current) return;
    dragging.current = false;
    const dx = e.changedTouches[0].clientX - startX.current;
    if (dx < -40) setDeckIndex(1);
    else if (dx > 40) setDeckIndex(0);
    setDrag(0);
  };

  const stats = useMemo(() => vocabStats(state, kind), [state, kind]);
  const today = state.vocabDay[new Date().toISOString().slice(0, 10)] ?? 0;
  const goal = state.vocabGoal;

  const start = (k: Kind) => {
    const { list, weakCount: wc } = buildQueue(state, k);
    if (!list.length) return;
    setKind(k);
    setQueue(list);
    setWeakCount(wc);
    setIndex(0);
    setShown(false);
  };

  const mark = (m: Mark) => {
    const entry = queue?.[index];
    if (!entry) return;
    onChange(markWord(state, kind, entry.q, m));
    if (index + 1 >= (queue?.length ?? 0)) {
      setQueue(null);
    } else {
      setIndex(index + 1);
      setShown(false);
    }
  };

  if (queue) {
    const entry = queue[index];
    return (
      <div className="study">
        <div className="studybar">
          <span className="counter">
            {index < weakCount ? 0 : index - weakCount + 1} / 20
            {index < weakCount && (
              <button
                className="skip"
                onClick={() => {
                  setIndex(weakCount);
                  setShown(false);
                }}
              >
                跳过
              </button>
            )}
          </span>
          <input
            className="sfinder"
            type="search"
            placeholder="搜索"
            value={find}
            onChange={(e) => setFind(e.target.value)}
          />
          <button onClick={() => setQueue(null)}>关闭</button>
        </div>
        {(() => {
          const k = find.trim().toLowerCase();
          if (!k) return null;
          const hits = vocabEntries(state.notes, kind)
            .filter((e) => e.q.toLowerCase().includes(k) || (e.a ?? "").toLowerCase().includes(k))
            .slice(0, 30);
          return (
            <div className="sfound">
              {hits.length === 0 && <p className="hint">没有匹配的单词</p>}
              {hits.map((e) => (
                <button
                  key={e.q}
                  className="srow"
                  onClick={() => {
                    const at = queue.findIndex((x) => x.q === e.q);
                    if (at >= 0) setIndex(at);
                    setShown(false);
                    setFind("");
                  }}
                >
                  <span>{e.q}</span>
                  <b>{e.a}</b>
                </button>
              ))}
            </div>
          );
        })()}
        <button className="card flip" key={`${kind}-${index}`} onClick={() => setShown(true)}>
          <span className="word">{entry.q}</span>
          {shown && (
            <>
              <span className="mean">{entry.a}</span>
              {entry.analysis && <span className="more">{entry.analysis}</span>}
            </>
          )}
        </button>
        {shown ? (
          <div className="marks">
            <button onClick={() => mark("again")}>不认识</button>
            <button onClick={() => mark("hard")}>模糊</button>
            <button className="primary" onClick={() => mark("know")}>
              认识
            </button>
          </div>
        ) : (
          <button className="wide" onClick={() => setShown(true)}>
            看释义
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="vocab">
      <div className="today">
        <span>今天已背 <b>{today}</b> / {goal}</span>
        <button className="tlink" onClick={() => setSheet("cal")}>连续 {streak(state)} 天</button>
        <button className="tlink" onClick={() => setSheet("goal")}>目标</button>
      </div>
      <div className="deck" onTouchStart={deckDown} onTouchMove={deckMove} onTouchEnd={deckUp}>
        {(
          [
            ["w", "核心词"],
            ["p", "高频词组"],
          ] as [Kind, string][]
        ).map(([k, label], i) => {
          const s = vocabStats(state, k);
          const off = i - deckIndex;
          return (
            <button
              key={k}
              className={`choice card-${off === 0 ? "on" : off > 0 ? "next" : "prev"}`}
              style={{
                transform:
                  off === 0
                    ? `translateY(0) scale(1) translateX(${drag}%)`
                    : off > 0
                    ? "translateY(18px) scale(.94)"
                    : "translateY(-18px) scale(.94)",
                zIndex: off === 0 ? 3 : 2,
              }}
              onClick={() => (off === 0 ? start(k) : setDeckIndex(i))}
            >
              <span className="title">{label}</span>
              <span className="count">{s.total}</span>
              <span className="sub">
                待复习 {s.due.length} · 生词 {s.weak.length} · 未学 {s.fresh.length}
              </span>
            </button>
          );
        })}
        <div className="dots">
          {[0, 1].map((i) => (
            <span key={i} className={i === deckIndex ? "on" : ""} />
          ))}
        </div>
      </div>
      <ul className="lists">
        <li>
          <button className="rowbtn" onClick={() => { setSheetQ(""); setSheet("weak"); }}>
            生词本<b>{stats.weak.length}</b>
          </button>
        </li>
        <li>
          <button className="rowbtn" onClick={() => { setSheetQ(""); setSheet("mastered"); }}>
            已掌握<b>{stats.mastered.length}</b>
          </button>
        </li>
      </ul>

      {sheet && (
        <div className="sheet" onClick={() => setSheet(null)}>
          <div className="sheetbox" onClick={(e) => e.stopPropagation()}>
            {sheet === "goal" ? (
              <div className="goals">
                <h3>每天背多少个</h3>
                {[10, 20, 30, 50, 100].map((g) => (
                  <button
                    key={g}
                    className={g === goal ? "on" : ""}
                    onClick={() => {
                      onChange({ ...state, vocabGoal: g });
                      setSheet(null);
                    }}
                  >
                    {g}
                  </button>
                ))}
              </div>
            ) : sheet === "cal" ? (
              <Calendar days={state.vocabDay} />
            ) : (
              <div className="words">
                <h3>{sheet === "weak" ? "生词本" : "已掌握"}</h3>
                <input
                  className="wsearch"
                  type="search"
                  placeholder="搜索单词或释义"
                  value={sheetQ}
                  onChange={(e) => setSheetQ(e.target.value)}
                />
                {(sheet === "weak" ? stats.weak : stats.mastered)
                  .filter((e) => {
                    const k = sheetQ.trim().toLowerCase();
                    return !k || e.q.toLowerCase().includes(k) || (e.a ?? "").toLowerCase().includes(k);
                  })
                  .map((e) => (
                  <SwipeRow
                    key={e.q}
                    word={e.q}
                    meaning={e.a ?? ""}
                    action={sheet === "weak" ? "认识" : "模糊"}
                    onAct={() =>
                      onChange(markWord(state, kind, e.q, sheet === "weak" ? "know" : "hard"))
                    }
                  />
                ))}
                {!(sheet === "weak" ? stats.weak : stats.mastered).length && <p className="hint">暂无</p>}
                {(sheet === "weak" ? stats.weak : stats.mastered).length > 0 &&
                  !(sheet === "weak" ? stats.weak : stats.mastered).some((e) => {
                    const k = sheetQ.trim().toLowerCase();
                    return !k || e.q.toLowerCase().includes(k) || (e.a ?? "").toLowerCase().includes(k);
                  }) && <p className="hint">没有匹配的单词</p>}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function streak(state: BookState): number {
  let n = 0;
  const d = new Date();
  for (;;) {
    const key = d.toISOString().slice(0, 10);
    if ((state.vocabDay[key] ?? 0) > 0) {
      n++;
      d.setDate(d.getDate() - 1);
    } else break;
  }
  return n;
}

function Calendar({ days }: { days: Record<string, number> }) {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const first = new Date(y, m, 1).getDay();
  const total = new Date(y, m + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array((first + 6) % 7).fill(null),
    ...Array.from({ length: total }, (_, i) => i + 1),
  ];
  const key = (d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return (
    <div className="cal">
      <h3>{y} 年 {m + 1} 月</h3>
      <div className="calwk">{"一二三四五六日".split("").map((w) => <span key={w}>{w}</span>)}</div>
      <div className="calgrid">
        {cells.map((d, i) => (
          <span key={i} className={d && days[key(d)] ? "has" : ""}>
            {d ?? ""}
            {d && days[key(d)] ? <i>{days[key(d)]}</i> : null}
          </span>
        ))}
      </div>
    </div>
  );
}

/** 左滑露出一枚操作按钮 */
function SwipeRow({
  word,
  meaning,
  action,
  onAct,
}: {
  word: string;
  meaning: string;
  action: string;
  onAct: () => void;
}) {
  const [dx, setDx] = useState(0);
  const [open, setOpen] = useState(false);
  const start = useRef(0);
  const moving = useRef(false);
  const W = 84;

  return (
    <div className="swipe">
      <button className="swipe-act" onClick={onAct}>
        {action}
      </button>
      <div
        className="swipe-body"
        style={{ transform: `translateX(${open ? -W : dx}px)` }}
        onTouchStart={(e) => {
          start.current = e.touches[0].clientX;
          moving.current = true;
        }}
        onTouchMove={(e) => {
          if (!moving.current) return;
          const d = e.touches[0].clientX - start.current;
          setDx(Math.max(-W, Math.min(0, (open ? -W : 0) + d)));
        }}
        onTouchEnd={(e) => {
          if (!moving.current) return;
          moving.current = false;
          const d = e.changedTouches[0].clientX - start.current;
          const next = (open ? -W : 0) + d < -W / 2;
          setOpen(next);
          setDx(next ? -W : 0);
        }}
      >
        <span>{word}</span>
        <b>{meaning}</b>
      </div>
    </div>
  );
}
