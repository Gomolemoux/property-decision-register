// Home: the register's two halves — intake ledger on the left, verdict extract
// on the right. Calls POST /api/analyse (the backend runs the same engine from
// contracts/ and attaches the live validity-gate context). Three specimen
// entries let visitors see the engine read a property before entering their own.

import { useEffect, useState } from "react";
import type { AnalyseResponse, ListingSnapshot, PropertyInput } from "@contracts/engine/types";
import { DEFAULT_INPUT } from "@contracts/engine/engine";
import { analyseProperty, importListing } from "@/lib/engineClient";
import { IntakeForm } from "@/sections/IntakeForm";
import { Onboarding } from "@/sections/Onboarding";
import { VerdictReport } from "@/sections/VerdictReport";

const SAMPLES: { id: string; label: string; note: string; input: PropertyInput }[] = [
  {
    id: "khayelitsha",
    label: "Township cash-flow house",
    note: "Khayelitsha · R450k · 5 back-rooms · expected BUY",
    input: {
      ...DEFAULT_INPUT,
      address: "Erf 8821, Makhaza, Khayelitsha",
      askingPrice: 450000,
      municipality: "cape-town",
      archetype: "township-formal",
      titleStatus: "full-title",
      erfSizeM2: 220,
      backRooms: 5,
      backRoomRentEach: 3000,
      existingFormalRent: 0,
      tenanted: true,
      valuationRollValue: 380000,
      lastTransferPrice: 210000,
      lastTransferYear: 2019,
      intentSignals: ["tod-corridor"],
      sezOverride: null,
    },
  },
  {
    id: "atlantis",
    label: "SEZ-adjacent industrial yard",
    note: "Atlantis · R2.8m · greentech SEZ · operational tenants",
    input: {
      ...DEFAULT_INPUT,
      address: "Yard 14, Atlantis Industrial, Cape Town",
      askingPrice: 2800000,
      municipality: "cape-town",
      archetype: "industrial-land",
      titleStatus: "full-title",
      erfSizeM2: 4200,
      backRooms: 0,
      backRoomRentEach: 0,
      existingFormalRent: 22000,
      tenanted: true,
      valuationRollValue: 2400000,
      lastTransferPrice: 1950000,
      lastTransferYear: 2021,
      intentSignals: ["catalytic-adjacent", "bulk-infrastructure"],
      sezOverride: null,
    },
  },
  {
    id: "musina",
    label: "Stalled-SEZ narrative trap",
    note: "Musina · R680k · RDP-restricted · expected PASS",
    input: {
      ...DEFAULT_INPUT,
      address: "House 7, Nancefield, Musina",
      askingPrice: 680000,
      municipality: "musina",
      archetype: "rdp-title",
      titleStatus: "rdp-title-restricted",
      erfSizeM2: 300,
      backRooms: 2,
      backRoomRentEach: 1800,
      existingFormalRent: 0,
      tenanted: false,
      valuationRollValue: null,
      lastTransferPrice: null,
      lastTransferYear: null,
      intentSignals: ["none-identified"],
      sezOverride: null,
    },
  },
];

export default function Home() {
  const [formSeed, setFormSeed] = useState<PropertyInput>(SAMPLES[0].input);
  const [seedKey, setSeedKey] = useState(0);
  const [result, setResult] = useState<AnalyseResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importUrl, setImportUrl] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<ListingSnapshot | null>(null);
  const [storyOpen, setStoryOpen] = useState(false);

  // First visit opens the prologue; returning visitors go straight to the
  // register (localStorage flag, replayable any time via "The story").
  useEffect(() => {
    try {
      if (localStorage.getItem("pdr-story-seen") !== "1") setStoryOpen(true);
    } catch {
      /* storage unavailable — leave the story closed; the header button works */
    }
  }, []);

  const loadSample = (id: string) => {
    const sample = SAMPLES.find((s) => s.id === id);
    if (!sample) return;
    setFormSeed(sample.input);
    setSeedKey((k) => k + 1); // remount the form with the specimen entry
    setResult(null);
    setError(null);
    setSnapshot(null);
  };

  const runImport = async () => {
    if (!importUrl.trim()) return;
    setImporting(true);
    setImportError(null);
    try {
      const res = await importListing(importUrl.trim());
      if (!res.snapshot) {
        setImportError(res.errors.join("; ") || "No listing data extractable");
        return;
      }
      setSnapshot(res.snapshot);
      setFormSeed(res.snapshot.suggestedInput);
      setSeedKey((k) => k + 1);
      setResult(null);
      setError(null);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : String(err));
    } finally {
      setImporting(false);
    }
  };

  const run = async (input: PropertyInput) => {
    setBusy(true);
    setError(null);
    try {
      setResult(await analyseProperty(input));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-8">
      <Onboarding open={storyOpen} onClose={() => setStoryOpen(false)} />

      <header className="mb-10 border-b-2 border-foreground pb-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h1 className="font-display text-4xl tracking-tight sm:text-5xl">
            Property Decision Register
          </h1>
          <div className="flex items-center gap-3">
            <span className="stamp-label">SA · Mogul Engine</span>
            <button
              type="button"
              onClick={() => setStoryOpen(true)}
              className="stamp-label cursor-pointer transition-colors hover:bg-foreground hover:text-background"
            >
              The story
            </button>
          </div>
        </div>
        <p className="mt-3 max-w-3xl text-muted-foreground">
          A property is not a price — it is a node in a system. This register reads each property
          across five layers: formal transactions, municipal intent, economic zones, informal cash
          flow, and legal friction. It returns a BUY / HOLD / PASS call with its confidence declared
          and its assumptions itemised.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="register-caption mr-1 self-center">Specimen entries:</span>
          {SAMPLES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => loadSample(s.id)}
              className="whitespace-normal border border-border bg-card px-3 py-1.5 text-left text-sm transition-colors hover:border-foreground"
              title={s.note}
            >
              {s.label}
            </button>
          ))}
        </div>
      </header>

      {/* Entry 0 — live listing import. The free market layer: what sellers
          are asking right now, extracted from the listing's public markup. */}
      <section className="mb-10 border border-border bg-card p-6">
        <span className="register-caption">Entry 0 — Import a live listing</span>
        <p className="mt-1 text-sm text-muted-foreground">
          Paste a Property24 listing URL. The register reads the public markup — price, address,
          floor size, rates and levies, agent provenance — and prefills the entries below.
          One URL at a time, on your request.
        </p>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <input
            className="ledger-input flex-1"
            value={importUrl}
            onChange={(e) => setImportUrl(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && runImport()}
            placeholder="https://www.property24.com/for-sale/…"
            inputMode="url"
            aria-label="Property24 listing URL"
          />
          <button
            type="button"
            onClick={runImport}
            disabled={importing || !importUrl.trim()}
            className="rounded-sm border border-foreground px-6 py-2 font-medium transition-colors hover:bg-foreground hover:text-background disabled:opacity-50"
          >
            {importing ? "Reading listing…" : "Import listing"}
          </button>
        </div>
        {importError && (
          <p className="mt-2 text-sm text-[hsl(4_72%_40%)]">Import failed: {importError}</p>
        )}
        {snapshot && (
          <div className="mt-4 border border-border p-4 text-sm">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="stamp-label">imported</span>
              <span className="font-medium">{snapshot.name ?? "Unnamed listing"}</span>
              {snapshot.priceZar !== null && (
                <span className="font-mono-data">R{snapshot.priceZar.toLocaleString("en-ZA")}</span>
              )}
            </div>
            <div className="mt-1 text-muted-foreground">
              {[snapshot.streetAddress, snapshot.suburb, snapshot.province]
                .filter(Boolean)
                .join(" · ")}{" "}
              — {[
                snapshot.bedrooms !== null ? `${snapshot.bedrooms} bed` : null,
                snapshot.bathrooms !== null ? `${snapshot.bathrooms} bath` : null,
                snapshot.floorSizeM2 !== null ? `${snapshot.floorSizeM2} m²` : null,
              ]
                .filter(Boolean)
                .join(", ")}
              {snapshot.agentAgency && ` · via ${snapshot.agentAgency}`}
              {snapshot.agentName && ` (${snapshot.agentName})`}
              {" · listing "}
              {snapshot.listingNumber ?? "—"}
              {snapshot.datePosted && ` · listed ${snapshot.datePosted}`}
              {" · read "}
              {new Date(snapshot.fetchedAt).toLocaleTimeString("en-ZA")}
            </div>
            {snapshot.warnings.length > 0 && (
              <ul className="mt-2 list-disc pl-5 text-[hsl(28_80%_32%)]">
                {snapshot.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* grid-cols-1 + min-w-0: implicit `auto` grid tracks size to max-content
          and would overflow the viewport on mobile (register tables are wide). */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(340px,5fr)_7fr]">
        <section className="min-w-0 border border-border bg-card p-6">
          <IntakeForm key={seedKey} initial={formSeed} busy={busy} onSubmit={run} />
        </section>

        <section className="min-w-0">
          {error && (
            <div className="border border-[hsl(4_72%_40%)] bg-card p-4 text-sm text-[hsl(4_72%_40%)]">
              <strong>Analysis failed:</strong> {error}
            </div>
          )}
          {!result && !error && (
            <div className="flex h-full min-h-64 items-center justify-center border border-dashed border-border p-8 text-center text-muted-foreground">
              <div>
                <p className="font-display text-2xl">Awaiting entry</p>
                <p className="mt-2 text-sm">
                  Complete the register on the left — or load a specimen entry — and the extract
                  appears here.
                </p>
              </div>
            </div>
          )}
          {busy && (
            <div className="flex h-full min-h-64 items-center justify-center border border-border p-8 text-muted-foreground">
              <p className="font-display text-2xl">Reading the register…</p>
            </div>
          )}
          {result && !busy && <VerdictReport response={result} />}
        </section>
      </div>

      <footer className="mt-14 border-t border-border pt-6 text-sm text-muted-foreground">
        <p>
          Reference layer (SARS transfer-duty brackets, SEZ designations, municipal posture) is
          re-verified automatically every six hours against public documentation. If a verification
          gate fails, the report says so and its confidence is taxed — a self-sufficient system
          never silently relies on stale data.
        </p>
        <p className="mt-2">
          Companion interface: the{" "}
          <a href="/lens.html" className="underline underline-offset-2 hover:text-foreground">
            Mogul Lens
          </a>{" "}
          dashboard renders the same verdicts through progressive disclosure for kitchen-table use.
        </p>
      </footer>
    </div>
  );
}
