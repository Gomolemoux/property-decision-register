// Verdict report: the "register extract" side. Renders the AnalyseResponse
// returned by POST /api/analyse — engine report plus the live validity-gate
// context (dataSources, liveAdjustments).

import type { AnalyseResponse, RedFlag, SourceCheckResult } from "@contracts/engine/types";

const fmtR = (n: number) => `R${Math.round(n).toLocaleString("en-ZA")}`;

const VERDICT_STYLE = {
  BUY: { seal: "seal-buy", label: "BUY" },
  HOLD: { seal: "seal-hold", label: "HOLD" },
  PASS: { seal: "seal-pass", label: "PASS" },
} as const;

const SEVERITY_STYLE: Record<RedFlag["severity"], string> = {
  high: "text-[hsl(4_72%_40%)]",
  medium: "text-[hsl(28_80%_32%)]",
  low: "text-muted-foreground",
};

const SOURCE_STYLE: Record<SourceCheckResult["status"], string> = {
  live: "text-[hsl(var(--buy))]",
  degraded: "text-[hsl(4_72%_40%)]",
  unknown: "text-muted-foreground",
};

function ScoreBar({ score, label }: { score: number; label: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-sm font-medium">{label}</span>
        <span className="font-mono-data text-lg">{score.toFixed(1)}/10</span>
      </div>
      <div className="mt-1 h-2 w-full bg-secondary">
        <div
          className="h-full bg-foreground"
          style={{ width: `${Math.min(100, score * 10)}%` }}
        />
      </div>
    </div>
  );
}

export function VerdictReport({ response }: { response: AnalyseResponse }) {
  const r = response.report;
  const style = VERDICT_STYLE[r.verdict];

  return (
    <div className="space-y-8">
      {/* Live-data banner: honesty about the reference layer */}
      <div className="border border-border bg-card p-4">
        <span className="register-caption">Documentation register</span>
        <ul className="mt-2 space-y-1 text-sm">
          {response.dataSources.map((s) => (
            <li key={s.key} className="flex flex-wrap items-baseline gap-x-2">
              <span className={`stamp-label ${SOURCE_STYLE[s.status]}`}>{s.status}</span>
              <span className="font-medium">{s.name}</span>
              <span className="text-muted-foreground">{s.note}</span>
            </li>
          ))}
        </ul>
        {response.liveAdjustments.length > 0 && (
          <p className="mt-3 text-sm text-[hsl(4_72%_40%)]">
            {response.liveAdjustments.length} live verification gate(s) failed for sources relevant
            to this property — confidence has been taxed accordingly and the affected layers rely
            on the baked reference snapshot.
          </p>
        )}
      </div>

      {/* Verdict seal + headline numbers */}
      <div className="grid grid-cols-1 items-center gap-6 sm:grid-cols-[auto_1fr]">
        <div className={`verdict-seal ${style.seal}`}>
          <div>
            <div className="text-4xl font-semibold tracking-wide">{style.label}</div>
            <div className="mt-1 font-mono-data text-sm">{r.confidencePct}% confidence</div>
          </div>
        </div>
        <div className="min-w-0 space-y-4">
          <ScoreBar score={r.systemPosition.score} label="System position" />
          <ScoreBar score={r.arbitrage.score} label="Formal–informal arbitrage" />
          <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            <div>
              <div className="register-caption">Annual cash income</div>
              <div className="font-mono-data text-lg">{fmtR(r.arbitrage.annualCashIncome)}</div>
            </div>
            <div>
              <div className="register-caption">Payback</div>
              <div className="font-mono-data text-lg">
                {r.arbitrage.paybackYears === null ? "—" : `${r.arbitrage.paybackYears.toFixed(1)} yrs`}
              </div>
            </div>
            <div>
              <div className="register-caption">Roll vs price</div>
              <div className="font-mono-data text-lg">
                {r.valuationRollDivergencePct === null
                  ? "—"
                  : `${r.valuationRollDivergencePct > 0 ? "+" : ""}${r.valuationRollDivergencePct.toFixed(0)}%`}
              </div>
            </div>
            <div>
              <div className="register-caption">Marginal buyer</div>
              <div className="font-mono-data text-base">
                {r.marginalBuyer.replace(/-/g, " ")}
                {r.marginalBuyerMismatch && (
                  <span className="stamp-label ml-2 text-[hsl(4_72%_40%)]">mismatch</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Rationale */}
      <div>
        <span className="register-caption">Systems rationale</span>
        <p className="mt-2 leading-relaxed">{r.rationale}</p>
      </div>

      {/* Layer drivers */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="min-w-0">
          <span className="register-caption">System position — drivers</span>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {r.systemPosition.drivers.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
        </div>
        <div className="min-w-0">
          <span className="register-caption">Arbitrage — drivers</span>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {r.arbitrage.drivers.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Municipal intent + SEZ */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="min-w-0 border border-border bg-card p-4">
          <span className="register-caption">Municipal intent — {r.municipalIntent.direction}</span>
          <p className="mt-2 text-sm">{r.municipalIntent.narrative}</p>
        </div>
        <div className="min-w-0 border border-border bg-card p-4">
          <span className="register-caption">
            Economic zone — {r.sezAssessment.nearestSez ?? "none nearby"}
          </span>
          <p className="mt-2 text-sm">{r.sezAssessment.note}</p>
        </div>
      </div>

      {/* Red flag register */}
      <div>
        <span className="register-caption">Red flag register</span>
        {r.redFlags.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No red flags raised on the supplied facts.</p>
        ) : (
          // overflow-x-auto: the register table is wide by design; on mobile it
          // scrolls within its own lane instead of pushing the whole page out.
          <div className="overflow-x-auto">
            <table className="register-table mt-2 min-w-[560px]">
            <thead>
              <tr>
                <th>Code</th>
                <th>Severity</th>
                <th>Issue</th>
                <th>Mitigation</th>
              </tr>
            </thead>
            <tbody>
              {r.redFlags.map((f) => (
                <tr key={f.code}>
                  <td className="font-mono-data text-xs">{f.code}</td>
                  <td className={`font-medium ${SEVERITY_STYLE[f.severity]}`}>{f.severity}</td>
                  <td className="text-sm">{f.issue}</td>
                  <td className="text-sm text-muted-foreground">{f.mitigation}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </div>

      {/* Assumptions + flippers */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="min-w-0">
          <span className="register-caption">Declared assumptions</span>
          {r.assumptions.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">None — every layer verified against supplied facts.</p>
          ) : (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              {r.assumptions.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          )}
        </div>
        <div className="min-w-0">
          <span className="register-caption">What would change the verdict</span>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {r.flippers.map((f, i) => (
              <li key={i}>{f}</li>
            ))}
          </ul>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        Generated {new Date(response.generatedAt).toLocaleString("en-ZA")} · Reference data verified
        by the automated validity-gate pipeline · Not financial advice — an analytical reading of
        the property's position in its system.
      </p>
    </div>
  );
}
