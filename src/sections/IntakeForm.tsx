// Intake form: the "register entry" side of the ledger. Collects the
// PropertyInput for the decision engine. Ledger styling; plain-language labels
// so a non-analyst can complete it, with the technical terms one line below.

import { useState } from "react";
import { MUNICIPALITIES, INFORMAL_RENT_BANDS } from "@contracts/engine/referenceData";
import type {
  Archetype,
  IntentSignal,
  PropertyInput,
  TitleStatus,
} from "@contracts/engine/types";

const ARCHETYPE_OPTIONS: { value: Archetype; label: string; hint: string }[] = [
  { value: "township-formal", label: "Township house, formally transferred", hint: "titled house in a township area" },
  { value: "rdp-title", label: "RDP / BNG house with title", hint: "government-built house, title issued" },
  { value: "informal-tenure", label: "Informal or unregistered tenure", hint: "cash-built, no deeds record" },
  { value: "suburban-formal", label: "Suburban freehold", hint: "standard bonded suburb" },
  { value: "inner-city-unit", label: "Inner-city sectional unit", hint: "flat or apartment" },
  { value: "peri-urban", label: "Peri-urban smallholding", hint: "edge-of-town plot" },
  { value: "industrial-land", label: "Industrial land / yard", hint: "zoned industrial" },
  { value: "agricultural", label: "Agricultural land", hint: "farm portion" },
];

const TITLE_OPTIONS: { value: TitleStatus; label: string }[] = [
  { value: "full-title", label: "Full title — registered at Deeds Office" },
  { value: "sectional-title", label: "Sectional title — unit in a scheme" },
  { value: "rdp-title-clear", label: "RDP title — 8-year resale window has lapsed" },
  { value: "rdp-title-restricted", label: "RDP title — still inside the 8-year resale restriction" },
  { value: "no-title", label: "No registered title" },
  { value: "unknown", label: "Unknown — not yet verified" },
];

const INTENT_OPTIONS: { value: IntentSignal; label: string }[] = [
  { value: "catalytic-adjacent", label: "Adjacent to a catalytic / flagship project" },
  { value: "tod-corridor", label: "On a transit-oriented corridor (rail / BRT)" },
  { value: "rezoning-proposed", label: "Rezoning or scheme amendment proposed" },
  { value: "bulk-infrastructure", label: "Bulk infrastructure upgrade underway nearby" },
  { value: "none-identified", label: "No planning signals identified" },
];

interface Props {
  initial: PropertyInput;
  busy: boolean;
  onSubmit: (input: PropertyInput) => void;
}

export function IntakeForm({ initial, busy, onSubmit }: Props) {
  const [form, setForm] = useState<PropertyInput>(initial);

  const set = <K extends keyof PropertyInput>(key: K, value: PropertyInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const numOrNull = (raw: string): number | null =>
    raw.trim() === "" ? null : Number(raw.replace(/[,\s]/g, ""));

  const toggleIntent = (sig: IntentSignal) => {
    setForm((f) => {
      const has = f.intentSignals.includes(sig);
      return {
        ...f,
        intentSignals: has
          ? f.intentSignals.filter((s) => s !== sig)
          : [...f.intentSignals, sig],
      };
    });
  };

  return (
    <form
      className="space-y-7"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(form);
      }}
    >
      <div>
        <span className="register-caption">Entry 1 — Property</span>
        <div className="mt-3 space-y-5">
          <label className="block">
            <span className="text-sm font-medium">Street address or erf description</span>
            <input
              className="ledger-input mt-1"
              value={form.address}
              onChange={(e) => set("address", e.target.value)}
              placeholder="e.g. Erf 1234, Site C, Khayelitsha"
              required
            />
          </label>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <label className="block">
              <span className="text-sm font-medium">Asking price (R)</span>
              <input
                className="ledger-input mt-1"
                inputMode="numeric"
                value={form.askingPrice ? String(form.askingPrice) : ""}
                onChange={(e) => set("askingPrice", Number(e.target.value.replace(/[,\s]/g, "")) || 0)}
                placeholder="450000"
                required
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium">Municipality</span>
              <select
                className="ledger-input mt-1"
                value={form.municipality}
                onChange={(e) => set("municipality", e.target.value)}
              >
                {MUNICIPALITIES.map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block">
            <span className="text-sm font-medium">Property kind</span>
            <select
              className="ledger-input mt-1"
              value={form.archetype}
              onChange={(e) => set("archetype", e.target.value as Archetype)}
            >
              {ARCHETYPE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-xs text-muted-foreground">
              {ARCHETYPE_OPTIONS.find((o) => o.value === form.archetype)?.hint}
            </span>
          </label>

          <label className="block">
            <span className="text-sm font-medium">Title status</span>
            <select
              className="ledger-input mt-1"
              value={form.titleStatus}
              onChange={(e) => set("titleStatus", e.target.value as TitleStatus)}
            >
              {TITLE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium">Erf size (m²) — optional</span>
            <input
              className="ledger-input mt-1"
              inputMode="numeric"
              value={form.erfSizeM2 === null ? "" : String(form.erfSizeM2)}
              onChange={(e) => set("erfSizeM2", numOrNull(e.target.value))}
              placeholder="220"
            />
          </label>
        </div>
      </div>

      <div>
        <span className="register-caption">Entry 2 — Cash flow</span>
        <p className="mt-1 text-sm text-muted-foreground">
          The engine prices informal rental income in its own currency of operation — payback
          years, not cap rates. Typical back-room band: R{INFORMAL_RENT_BANDS.low.toLocaleString("en-ZA")}–R
          {INFORMAL_RENT_BANDS.high.toLocaleString("en-ZA")}/month.
        </p>
        <div className="mt-3 grid grid-cols-1 gap-5 sm:grid-cols-3">
          <label className="block">
            <span className="text-sm font-medium">Back-rooms / backyard units</span>
            <input
              className="ledger-input mt-1"
              inputMode="numeric"
              value={String(form.backRooms)}
              onChange={(e) => set("backRooms", Math.max(0, Number(e.target.value) || 0))}
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium">Rent per room (R/month)</span>
            <input
              className="ledger-input mt-1"
              inputMode="numeric"
              value={String(form.backRoomRentEach)}
              onChange={(e) => set("backRoomRentEach", Math.max(0, Number(e.target.value) || 0))}
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium">Other formal rent (R/month)</span>
            <input
              className="ledger-input mt-1"
              inputMode="numeric"
              value={String(form.existingFormalRent)}
              onChange={(e) => set("existingFormalRent", Math.max(0, Number(e.target.value) || 0))}
            />
          </label>
        </div>
        <label className="mt-4 flex items-center gap-3 text-sm font-medium">
          <input
            type="checkbox"
            className="size-4 accent-[hsl(var(--accent))]"
            checked={form.tenanted}
            onChange={(e) => set("tenanted", e.target.checked)}
          />
          Occupants currently in place (PIE Act eviction protections apply)
        </label>
      </div>

      <div>
        <span className="register-caption">Entry 3 — Register evidence</span>
        <p className="mt-1 text-sm text-muted-foreground">
          Optional, but each blank is declared as an assumption and costs confidence.
        </p>
        <div className="mt-3 grid grid-cols-1 gap-5 sm:grid-cols-3">
          <label className="block">
            <span className="text-sm font-medium">Municipal valuation roll (R)</span>
            <input
              className="ledger-input mt-1"
              inputMode="numeric"
              value={form.valuationRollValue === null ? "" : String(form.valuationRollValue)}
              onChange={(e) => set("valuationRollValue", numOrNull(e.target.value))}
              placeholder="380000"
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium">Last transfer price (R)</span>
            <input
              className="ledger-input mt-1"
              inputMode="numeric"
              value={form.lastTransferPrice === null ? "" : String(form.lastTransferPrice)}
              onChange={(e) => set("lastTransferPrice", numOrNull(e.target.value))}
              placeholder="210000"
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium">Last transfer year</span>
            <input
              className="ledger-input mt-1"
              inputMode="numeric"
              value={form.lastTransferYear === null ? "" : String(form.lastTransferYear)}
              onChange={(e) => set("lastTransferYear", numOrNull(e.target.value))}
              placeholder="2019"
            />
          </label>
        </div>
      </div>

      <div>
        <span className="register-caption">Entry 4 — Municipal intent signals</span>
        <p className="mt-1 text-sm text-muted-foreground">
          Tick any you have evidence for — gazettals, notices, visible works. Intent is option
          value; unverified intent is narrative.
        </p>
        <div className="mt-3 space-y-2">
          {INTENT_OPTIONS.map((o) => (
            <label key={o.value} className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                className="mt-1 size-4 accent-[hsl(var(--accent))]"
                checked={form.intentSignals.includes(o.value)}
                onChange={() => toggleIntent(o.value)}
              />
              {o.label}
            </label>
          ))}
        </div>
      </div>

      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-sm bg-primary px-6 py-4 font-display text-xl text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        {busy ? "Reading the register…" : "Read the property →"}
      </button>
    </form>
  );
}
