"use client";

/**
 * Test-only page. `e2e/games/run.mjs` copies this file to
 * `app/e2e-harness/page.tsx` for the duration of a run and removes it again.
 * It renders one real game component with a locally built round so a browser
 * can play it. It never talks to Supabase and is not part of the product.
 */
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import MemoryGame from "@/src/components/games/MemoryGame";
import WordScrambleGame from "@/src/components/games/WordScrambleGame";
import MathGame from "@/src/components/games/MathGame";
import AlphabetGame from "@/src/components/games/AlphabetGame";
import ColorMatchGame from "@/src/components/games/ColorMatchGame";
import TypingGame from "@/src/components/games/TypingGame";
import { buildRound, gradeGame, type Difficulty, type GameKey, type Round } from "@/lib/games/engine";

type Probe = {
  round?: Round;
  events?: unknown;
  grade?: ReturnType<typeof gradeGame>;
  completions: number;
};

declare global {
  interface Window {
    __probe?: Probe;
  }
}

function Harness() {
  const params = useSearchParams();
  const game = (params.get("game") ?? "math") as GameKey;
  const difficulty = (params.get("difficulty") ?? "easy") as Difficulty;
  const [run, setRun] = useState(0);
  const seed = Number(params.get("seed") ?? "7") + run;
  const round = useMemo(() => buildRound(game, difficulty, seed), [game, difficulty, seed]);
  const [started, setStarted] = useState<number | null>(null);

  const deadlineMs = useMemo(() => Date.now() + round.durationSeconds * 1000, [round]);

  if (started === null || typeof window === "undefined") {
    // Reset the probe whenever a fresh round is mounted.
    if (typeof window !== "undefined") {
      window.__probe = { round, completions: 0 };
      queueMicrotask(() => setStarted(Date.now()));
    }
  }

  const onComplete = (events: unknown) => {
    const probe = window.__probe ?? { completions: 0 };
    probe.completions += 1;
    probe.events = events;
    probe.round = round;
    probe.grade = gradeGame(round, events, Date.now() - (started ?? Date.now()));
    window.__probe = probe;
  };

  return (
    <div className="mx-auto max-w-2xl p-3">
      <button type="button" data-testid="restart" onClick={() => { setStarted(null); setRun((n) => n + 1); }}>
        restart
      </button>
      <div key={`${game}-${difficulty}-${seed}`}>
        {round.game === "memory" ? <MemoryGame round={round} deadlineMs={deadlineMs} onComplete={onComplete} /> : null}
        {round.game === "words" ? <WordScrambleGame round={round} deadlineMs={deadlineMs} onComplete={onComplete} /> : null}
        {round.game === "math" ? <MathGame round={round} deadlineMs={deadlineMs} onComplete={onComplete} /> : null}
        {round.game === "alphabet" ? <AlphabetGame round={round} deadlineMs={deadlineMs} onComplete={onComplete} /> : null}
        {round.game === "colors" ? <ColorMatchGame round={round} deadlineMs={deadlineMs} onComplete={onComplete} /> : null}
        {round.game === "typing" ? <TypingGame round={round} deadlineMs={deadlineMs} onComplete={onComplete} /> : null}
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Harness />
    </Suspense>
  );
}
