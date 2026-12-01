// The story: a five-entry prologue shown on first visit (and replayable from
// the header). It tells the founding argument of the register — property
// information was never secret, only scattered and unread — then hands the
// visitor the four fields that open the register. Pure presentation: the only
// side effects are localStorage ("seen") and the close callback.

import { useCallback, useEffect, useRef, useState } from "react";

const NUMERALS = ["I", "II", "III", "IV", "V"];

/** A word covered by an ink bar that lifts shortly after the panel mounts.
 *  Reduced motion: the bar never renders, so the word is always visible. */
function Redacted({ children }: { children: React.ReactNode }) {
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setRevealed(true), 600);
    return () => clearTimeout(t);
  }, []);
  return <span className={`redact${revealed ? " revealed" : ""}`}>{children}</span>;
}

function MosaicRow({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <li className="grid grid-cols-[minmax(96px,auto)_1fr] items-baseline gap-4 border-b border-border py-3 last:border-b-0">
      <span className="font-mono-data text-xs uppercase tracking-[0.14em] text-muted-foreground">
        {term}
      </span>
      <span className="text-[0.95rem] leading-relaxed">{children}</span>
    </li>
  );
}

const STEPS: { kicker: string; title: string; body: React.ReactNode }[] = [
  {
    kicker: "Entry I — The problem",
    title: "Property runs on what you hear — and who you hear it from.",
    body: (
      <>
        <p>
          Which corridor the municipality is about to rezone. Which street's back-rooms pull
          R3,000 a month. Which “bargain” is a stalled megaproject's stranded promise. The
          people who buy well are not smarter — they are earlier, because someone tells them.
        </p>
        <p className="mt-4 font-display text-xl">
          The information was never secret. It was <Redacted>unread</Redacted>.
        </p>
      </>
    ),
  },
  {
    kicker: "Entry II — The mosaic",
    title: "None of it is secret. It is scattered.",
    body: (
      <>
        <ul className="border-t-2 border-foreground">
          <MosaicRow term="MSDF">
            Where the municipality intends to grow — corridors, catalytic projects, rezonings.
            A public PDF.
          </MosaicRow>
          <MosaicRow term="Valuation roll">
            What the municipality believes the erf is worth — its fiscal intent, on record.
            A public PDF.
          </MosaicRow>
          <MosaicRow term="Deeds registry">
            What was actually paid for the property, and when. Public, behind a small paywall.
          </MosaicRow>
          <MosaicRow term="Street rent">
            What a back-room really lets for. Public — if you know whose door to knock on.
          </MosaicRow>
        </ul>
        <p className="mt-4">
          Nobody's job was to read across all of it at once — so the people with readers kept
          the edge.
        </p>
      </>
    ),
  },
  {
    kicker: "Entry III — The instrument",
    title: "This register reads the mosaic the way a network does.",
    body: (
      <>
        <ul className="border-t-2 border-foreground">
          <MosaicRow term="1 · Formal record">
            Deeds history against the asking price — is the price running ahead of the evidence?
          </MosaicRow>
          <MosaicRow term="2 · Intent">
            Gazetted corridors and catalytic projects the market has not priced yet.
          </MosaicRow>
          <MosaicRow term="3 · Zone reality">
            Operational tenants are demand. Announced-but-stalled zones are narrative.
          </MosaicRow>
          <MosaicRow term="4 · Cash flow">
            Rent per room, in its own currency of operation. Never reduced to a cap rate.
          </MosaicRow>
          <MosaicRow term="5 · Friction">
            Title status, occupation law, pre-emptive clauses — a moat you can budget for.
          </MosaicRow>
        </ul>
        <p className="mt-4">
          The same five questions get answered over dinner in the right suburbs. Here they get
          answered in the open.
        </p>
      </>
    ),
  },
  {
    kicker: "Entry IV — The call",
    title: "Every verdict names the layer that drove it.",
    body: (
      <>
        <div className="flex flex-wrap items-center gap-6 border border-border bg-card p-5">
          <div className="verdict-seal seal-buy" style={{ width: 108, height: 108 }}>
            <div>
              <div className="font-display text-3xl leading-none">BUY</div>
              <div className="mt-1 font-mono-data text-[0.7rem]">78% conf.</div>
            </div>
          </div>
          <div className="min-w-[13rem] flex-1 text-[0.95rem]">
            <p className="font-medium">Erf 8821, Makhaza, Khayelitsha — a specimen entry</p>
            <p className="mt-1 text-muted-foreground">
              Decisive layer — informal arbitrage: five rooms at R3,000 a month repay the
              R450,000 asking price in 2.5 years. The formal price never saw the informal
              income.
            </p>
          </div>
        </div>
        <p className="mt-4">
          A BUY must show its evidence — a deeds price the market hasn't caught, or a yield the
          formal price ignores. If it can't, it isn't a BUY. That is a rule, not a style.
        </p>
      </>
    ),
  },
  {
    kicker: "Entry V — Your move",
    title: "Four entries open the register.",
    body: (
      <>
        <ul className="border-t-2 border-foreground">
          <MosaicRow term="Erf number">The cadastral key — it ties every layer together.</MosaicRow>
          <MosaicRow term="Price">What is being asked, in rand.</MosaicRow>
          <MosaicRow term="Municipality">Whose intent, roll, and fiscal health apply.</MosaicRow>
          <MosaicRow term="Type">Formal · informal · industrial.</MosaicRow>
        </ul>
        <p className="mt-4">
          No sign-up. No gatekeeper. The documents were always public — now the reading is too.
        </p>
      </>
    ),
  },
];

export function Onboarding({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [step, setStep] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const last = STEPS.length - 1;

  const close = useCallback(() => {
    try {
      localStorage.setItem("pdr-story-seen", "1");
    } catch {
      /* private mode — the story simply shows again next visit */
    }
    onClose();
  }, [onClose]);

  // Reset to the first entry each time the story is opened; move focus into
  // the dialog; lock body scroll while it covers the page.
  useEffect(() => {
    if (!open) return;
    setStep(0);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") setStep((s) => Math.min(s + 1, last));
      if (e.key === "ArrowLeft") setStep((s) => Math.max(s - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close, last]);

  if (!open) return null;
  const current = STEPS[step];

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="The story of the Property Decision Register"
      tabIndex={-1}
      className="story-overlay fixed inset-0 z-50 flex flex-col overflow-y-auto bg-background outline-none"
    >
      {/* top rule: kicker + skip */}
      <div className="mx-auto flex w-full max-w-3xl items-center justify-between px-5 pt-6 sm:px-8">
        <span className="register-caption">{current.kicker}</span>
        <button
          type="button"
          onClick={close}
          className="stamp-label cursor-pointer transition-colors hover:bg-foreground hover:text-background"
        >
          Skip the story
        </button>
      </div>

      {/* the panel — keying on `step` replays the entrance transition */}
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-5 py-8 sm:px-8">
        <div key={step} className="story-panel">
          <h2 className="font-display text-3xl leading-tight tracking-tight sm:text-4xl">
            {current.title}
          </h2>
          <div className="mt-6 text-lg leading-relaxed">{current.body}</div>
        </div>
      </main>

      {/* progress + navigation */}
      <footer className="mx-auto w-full max-w-3xl px-5 pb-8 sm:px-8">
        <div
          className="h-0.5 w-full bg-border"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={STEPS.length}
          aria-valuenow={step + 1}
          aria-label={`Entry ${step + 1} of ${STEPS.length}`}
        >
          <div
            className="h-full bg-accent transition-[width] duration-200 ease-out"
            style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
          />
        </div>
        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="font-mono-data text-sm text-muted-foreground">
            {NUMERALS[step]} / {NUMERALS[last]}
          </span>
          <div className="flex gap-3">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="cursor-pointer border border-border px-5 py-2.5 text-sm transition-colors hover:border-foreground"
              >
                Back
              </button>
            )}
            {step < last ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="cursor-pointer border border-foreground px-6 py-2.5 text-sm font-medium transition-colors hover:bg-foreground hover:text-background"
              >
                Continue
              </button>
            ) : (
              <button
                type="button"
                onClick={close}
                className="cursor-pointer border border-foreground bg-foreground px-6 py-2.5 text-sm font-medium text-background transition-colors hover:bg-accent hover:border-accent"
              >
                Open the register
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
