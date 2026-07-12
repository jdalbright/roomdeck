import {
  ArrowRight,
  FlaskConical,
  RadioTower,
  Sparkles,
  UsersRound,
} from "lucide-react";

const plannedGames = [
  {
    name: "Quickfire",
    description: "Fast prompts built for quick answers and lively rooms.",
    accent: "bg-coral",
  },
  {
    name: "Pitch Lab",
    description: "Collaborative rounds for turning wild ideas into a pitch.",
    accent: "bg-lime",
  },
] as const;

export default function Home() {
  return (
    <main className="grid-surface min-h-screen overflow-hidden px-5 py-6 sm:px-8 lg:px-12">
      <div className="mx-auto flex min-h-[calc(100vh-3rem)] max-w-6xl flex-col">
        <header className="flex items-center justify-between border-b border-ink/15 pb-5">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-2xl bg-ink text-paper shadow-[3px_3px_0_var(--color-coral)]">
              <Sparkles aria-hidden="true" className="size-5" />
            </span>
            <span className="text-lg font-black tracking-[-0.04em]">RoomDeck</span>
          </div>
          <span className="rounded-full border border-ink/15 bg-paper/80 px-3 py-1.5 text-xs font-bold tracking-wide text-ink/65 uppercase">
            Foundation preview
          </span>
        </header>

        <section className="grid flex-1 items-center gap-12 py-14 lg:grid-cols-[1.15fr_0.85fr] lg:py-20">
          <div>
            <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-mist px-3 py-1.5 text-xs font-black tracking-[0.16em] text-blue uppercase">
              <RadioTower aria-hidden="true" className="size-4" />
              The room is warming up
            </p>
            <h1 className="max-w-3xl text-5xl leading-[0.94] font-black tracking-[-0.065em] text-balance sm:text-7xl lg:text-8xl">
              Make room for the whole crew.
            </h1>
            <p className="mt-7 max-w-2xl text-xl leading-relaxed font-medium text-ink/70 sm:text-2xl">
              Real-time rooms and party games.
            </p>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-ink/60 sm:text-lg">
              RoomDeck is a work in progress. Real-time rooms, invitations, and
              game sessions are being built now, so the controls in this
              preview are intentionally unavailable.
            </p>
          </div>

          <div className="relative">
            <div
              aria-hidden="true"
              className="absolute -top-5 -right-6 size-24 rotate-12 rounded-[2rem] bg-lime/70 blur-[1px]"
            />
            <div className="relative space-y-4 rounded-[2rem] border-2 border-ink bg-paper p-5 shadow-[8px_8px_0_var(--color-ink)] sm:p-7">
              <div className="rounded-3xl bg-ink p-5 text-paper">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-black tracking-[0.15em] text-paper/55 uppercase">
                      Host a table
                    </p>
                    <h2 className="mt-2 text-2xl font-black tracking-tight">
                      Create a room
                    </h2>
                  </div>
                  <UsersRound aria-hidden="true" className="size-7 text-coral" />
                </div>
                <button
                  type="button"
                  disabled
                  aria-describedby="create-note"
                  className="mt-6 flex w-full cursor-not-allowed items-center justify-between rounded-2xl bg-paper/12 px-4 py-3 font-bold text-paper/45"
                >
                  Coming soon
                  <ArrowRight aria-hidden="true" className="size-5" />
                </button>
                <p id="create-note" className="mt-3 text-xs text-paper/45">
                  No room will be created from this preview.
                </p>
              </div>

              <form
                aria-label="Join with a room code preview"
                className="rounded-3xl border border-ink/15 bg-white/70 p-5"
              >
                <label
                  htmlFor="room-code"
                  className="text-xs font-black tracking-[0.15em] text-ink/55 uppercase"
                >
                  Join with a code
                </label>
                <div className="mt-3 flex gap-2">
                  <input
                    id="room-code"
                    name="room-code"
                    type="text"
                    inputMode="text"
                    autoComplete="off"
                    disabled
                    placeholder="ABC123"
                    aria-describedby="join-note"
                    className="min-w-0 flex-1 cursor-not-allowed rounded-2xl border-2 border-ink/15 bg-paper px-4 py-3 font-mono text-lg font-black tracking-[0.18em] text-ink/35 outline-none"
                  />
                  <button
                    type="button"
                    disabled
                    className="cursor-not-allowed rounded-2xl bg-ink/10 px-4 font-black text-ink/35"
                  >
                    Join
                  </button>
                </div>
                <p id="join-note" className="mt-3 text-xs text-ink/45">
                  Joining is disabled while the room system is under construction.
                </p>
              </form>
            </div>
          </div>
        </section>

        <section className="border-t border-ink/15 py-10" aria-labelledby="planned-games">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-black tracking-[0.15em] text-ink/45 uppercase">
                First in the deck
              </p>
              <h2 id="planned-games" className="mt-1 text-3xl font-black tracking-tight">
                Two games, currently in the lab.
              </h2>
            </div>
            <span className="inline-flex items-center gap-2 text-sm font-bold text-ink/55">
              <FlaskConical aria-hidden="true" className="size-4" />
              Planned, not playable yet
            </span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {plannedGames.map((game, index) => (
              <article
                key={game.name}
                className="flex items-start gap-4 rounded-3xl border border-ink/15 bg-paper/75 p-5"
              >
                <span
                  className={`grid size-11 shrink-0 place-items-center rounded-2xl border border-ink/10 text-sm font-black ${game.accent}`}
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="text-lg font-black">{game.name}</h3>
                  <p className="mt-1 leading-relaxed text-ink/55">{game.description}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/15 py-5 text-xs font-semibold text-ink/45">
          <span>RoomDeck · Phase 0/1 foundation</span>
          <span>No live rooms or games are enabled.</span>
        </footer>
      </div>
    </main>
  );
}
