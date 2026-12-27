"use client"

import { type ReactNode, useState } from "react"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TableCaption,
} from "@/components/ui/table"

type Budget = {
  k: number
  headers: string[]
  rows: string[][]
  unavailable?: string[]
  unscored?: string[]
  note?: string
}
type Noise = { coveredUnits: number; units: number; ratio: string | null }
type Track = {
  id: string
  title: string
  label: string
  group: string
  note?: string
  noise?: Noise | null
  budgets: Budget[]
}
type Split = { id: string; label: string; budgets: Budget[] }
export type OpalFrontier = {
  overall: string[][]
  zeroShot: string[][]
  profiles: Record<string, string[][]>
  host: string
  scoringWindow: string
  registeredAt: string
  excluded: Record<string, string>
  significantPairs: string[][]
}
type Footprint = {
  environment: {
    os: string
    cpu: string
    python: string
    numpy: string
    pandas: string
    blas_threads: number
  } | null
  methods: Record<string, string[]>
  reportedParams: Record<string, string>
  auxiliary: string[][]
}

const footprintHeaders = ["Params", "Peak RAM (MiB)", "CPU seconds"]
const registeredFootprintHeaders = [
  "Method",
  "Fitted params",
  "Calibration params",
  "Embedding / checkpoint (bytes)",
  "Peak RAM (MiB)",
  "Training CPU s",
  "Inference CPU s / 1,000 pairs",
  "Hardware",
]
const apiNote =
  "Opal-v1-API-K562 uses MID for its frozen prediction whenever the API abstains, including on its source screen, HORLBECK18. The API returned 849 estimates across 213,776 shipped non-source development rows and abstained on every SHEN26 pair. At positive k, shared calibration can adjust the MID fallback."
const apiUnseenNote =
  "Its unseen-gene scores count the checkpoint's training genes as seen and exclude HORLBECK18."
const supplementalTracks = [
  {
    id: "unseen",
    label: "Unseen genes",
    description:
      "Growth MSE for evaluation pairs with at least one, exactly one, or both genes absent from training and the current draw's calibration pairs. Lower is better. Pair counts are summed across draws. An empty cohort has no MSE.",
    empty: "No unseen-gene scores published for this snapshot.",
    unscored: "Training eligibility for unseen-gene scoring wasn’t established",
  },
  {
    id: "hits",
    label: "Top-5% hits",
    description:
      "Precision and recall for the bottom 5% (synergistic) and top 5% (buffering) of pair growth minus additive growth. The predicted and measured tails have equal sizes, so precision and recall are equal.",
    empty: "No top-5% hit scores published for this snapshot.",
    unscored: "Point scores available, hit metrics missing",
  },
  {
    id: "uncertainty",
    label: "Uncertainty",
    description:
      "Compare observed coverage with the 90% target and read mean width in normalized growth units. Target-screen calibration uses held-out target residuals. Training-screen calibration takes the radius from an allowed training screen and gives no nominal coverage guarantee on the target.",
    empty: "No published interval scores for this selection.",
    unscored: "Point scores available, interval scores missing",
  },
  {
    id: "prospective",
    label: "Rolling prospective",
    description:
      "A frozen submission can score only on screens whose pair outcomes first become public after its freeze. Screens the submitter already accessed, duplicates and reissues are excluded.",
    empty:
      "The first score awaits a frozen submission and a later eligible screen.",
    unscored: "",
  },
] as const
type SupplementalKind = (typeof supplementalTracks)[number]["id"]

const publishedSupplementalViews = [
  {
    id: "held-out-genes",
    label: "Held-out genes",
    description:
      "Both held-out genes are excluded from in-lab training and calibration. The Opal checkpoint has no verified fold-specific training roster, so this task uses MID fallback with the eligible k-shot correction.",
  },
  {
    id: "strong-negative",
    label: "Strong-negative interactions",
    description:
      "Methods rank strong-negative interactions by ADD minus predicted growth. The table reports median AUROC across labs.",
  },
] as const
type PublishedSupplementalKind =
  (typeof publishedSupplementalViews)[number]["id"]

function methodLabel(method: string) {
  return method === "CellGemma-A-token"
    ? "CellGemma-A-token (embedding baseline)"
    : method
}

function ResultsTable({
  budget,
  title,
  footprint,
  id = "opal-leaderboard-results",
}: {
  budget: Pick<Budget, "headers" | "rows"> & { k?: number }
  title: string
  footprint?: Footprint
  id?: string
}) {
  const methodIndex = Math.max(0, budget.headers.indexOf("Method"))
  const rowQualifier = budget.headers.findIndex(
    (header) => header === "Variant" || header === "Task"
  )
  const variantIndex = budget.headers.indexOf("Variant")
  const rows = budget.rows.map((cells) => {
    const method = cells[methodIndex]
    const name = method.replace(/\s+[¹²³]+$/u, "")
    const profile =
      footprint && Object.hasOwn(footprint.methods, name)
        ? footprint.methods[name]
        : undefined
    const reported =
      footprint && Object.hasOwn(footprint.reportedParams, name)
        ? footprint.reportedParams[name]
        : undefined
    return { method, cells, profile, reported }
  })
  const columns = footprintHeaders
    .map((header, index) => ({ header, index }))
    .filter(({ index }) =>
      rows.some(({ profile, reported }) => profile || (index === 0 && reported))
    )
  const headers = [...budget.headers, ...columns.map(({ header }) => header)]

  return (
    <div className="relative left-1/2 mt-4 w-[calc(100vw-40px)] max-w-[1080px] -translate-x-1/2 sm:w-[calc(100vw-48px)]">
      <p className="mb-3 font-heading text-sm text-muted-foreground lg:hidden">
        Scroll sideways to see more columns.
      </p>
      <Table
        id={id}
        className="w-full border-collapse text-left font-heading text-base tabular-nums"
      >
        <TableCaption className="sr-only">
          {title}
          {budget.k !== undefined && `, k = ${budget.k}`}
        </TableCaption>
        <TableHeader>
          <TableRow className="border-y">
            {headers.map((header) => (
              <TableHead
                key={header}
                scope="col"
                className="px-3 py-3 font-medium first:pl-0 lg:whitespace-normal"
              >
                {header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(({ method, cells, profile, reported }) => (
            <TableRow
              key={
                rowQualifier >= 0 ? `${method}:${cells[rowQualifier]}` : method
              }
              className={
                method === "MID" &&
                (variantIndex < 0 || cells[variantIndex] === "Frozen")
                  ? "border-b bg-muted"
                  : "border-b"
              }
            >
              {cells.map((cell, index) =>
                index === methodIndex ? (
                  <TableHead
                    key={headers[index]}
                    scope="row"
                    className="px-3 py-3 font-normal first:pl-1"
                  >
                    {methodLabel(cell)}
                  </TableHead>
                ) : (
                  <TableCell
                    key={headers[index]}
                    className="px-3 py-3 first:pl-1"
                  >
                    {cell}
                  </TableCell>
                )
              )}
              {columns.map(({ header, index }) => (
                <TableCell
                  key={header}
                  className="px-3 py-3"
                  title={
                    !profile && index === 0 && reported
                      ? "Parameter count from the original benchmark run"
                      : undefined
                  }
                >
                  {profile?.[index] ??
                    (index === 0 && reported ? reported : "n/a")}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function UnavailableScores({
  budget,
  reason,
}: {
  budget: Budget
  reason: string
}) {
  const { unavailable = [], unscored = [] } = budget
  const count = unavailable.length + unscored.length
  if (!count) return null

  return (
    <details className="mt-5 border-y py-3 text-base">
      <summary className="cursor-pointer font-heading text-sm">
        Scores unavailable for {count} {count === 1 ? "method" : "methods"}
      </summary>
      {unavailable.length > 0 && (
        <p className="mt-3">
          <strong>Original model or run inputs unavailable.</strong> These
          methods retain their published few-shot scores.{" "}
          {unavailable.join(", ")}.
        </p>
      )}
      {unscored.length > 0 && (
        <p className="mt-3">
          <strong>{reason}.</strong> {unscored.join(", ")}.
        </p>
      )}
    </details>
  )
}

function FootprintNote({ footprint }: { footprint: Footprint }) {
  const environment = footprint.environment

  return (
    <p className="mt-4 text-base text-muted-foreground">
      {environment
        ? `Footprint is measured per method across the shipped few-shot splits and budgets on ${environment.cpu} (${environment.os}, Python ${environment.python}, NumPy ${environment.numpy}, pandas ${environment.pandas}, BLAS threads ${environment.blas_threads}). For embedding methods, Params counts the fitted growth head. RAM and CPU also cover bank loading, any projection and interval generation. An n/a marks an unavailable measurement.`
        : "No footprint measurements published for this snapshot."}
    </p>
  )
}

function LeaderboardResults({
  title,
  budget,
  footprint,
  empty,
  unseen = false,
}: {
  title: string
  budget?: Budget
  footprint?: Footprint
  empty?: string
  unseen?: boolean
}) {
  const scored = budget?.rows.length ?? 0
  const entry = budget?.headers.includes("Variant")
    ? "method variant"
    : "method"
  const summary = scored
    ? `${scored} ${entry}${scored === 1 ? "" : "s"} scored.`
    : empty
  const hasApi = budget?.rows.some(([method]) => method === "Opal-v1-API-K562")

  return (
    <>
      <p className="mt-4 text-base text-muted-foreground" aria-live="polite">
        {summary}
      </p>
      {scored > 0 && budget && (
        <ResultsTable budget={budget} title={title} footprint={footprint} />
      )}
      {hasApi && (
        <p className="mt-4 text-base text-muted-foreground">
          {apiNote}
          {unseen && ` ${apiUnseenNote}`}
        </p>
      )}
    </>
  )
}

function ReplicateNoise({
  noise,
  label,
}: {
  noise?: Noise | null
  label?: string
}) {
  return (
    <p className="mt-2 text-base text-muted-foreground">
      {label && `${label}. `}
      {noise?.ratio != null
        ? `Replicate MSE / MID at k = 0 was ${noise.ratio} over ${noise.coveredUnits} of ${noise.units} units.`
        : `Replicate noise estimate unavailable${noise ? ` (${noise.coveredUnits} of ${noise.units} units covered)` : ""}.`}
    </p>
  )
}

function OverallResults({
  rows,
  zeroShot,
  tracks,
  formulaUrl,
  footprints,
  joint = false,
}: {
  rows: string[][]
  zeroShot: boolean
  tracks: Track[]
  formulaUrl: string
  footprints: Record<string, string[]>
  joint?: boolean
}) {
  const title = `${joint ? "Joint " : ""}${zeroShot ? "Zero-shot Overall" : "Adapted Overall"}`
  const hasFootprints = !joint && Object.keys(footprints).length > 0
  return (
    <>
      <h3 className="mt-5 text-lg" aria-live="polite">
        {title}
      </h3>
      <p className="mt-2">
        {zeroShot
          ? "The locked test and retrospective SHEN26 each contribute one MSE / MID ratio at k = 0. Both count equally."
          : "A method needs eight k-shot MSE / MID ratios to earn a rank. The locked test and retrospective SHEN26 each contribute four, one at each of k = 5, 10, 20, and 50. All eight count equally."}
      </p>
      <p className="mt-3 text-base">
        <a href={formulaUrl} className="underline">
          <code>
            Score = 100 / geometric mean of the {zeroShot ? "two" : "eight"} MSE
            / MID ratios
          </code>
        </a>
      </p>
      <p className="mt-3">
        {rows.length} methods ranked. Ranks are descriptive. Higher scores are
        better. Equal displayed scores share a rank.
        {!zeroShot &&
          " Each holdout column shows the geometric mean of its four ratios."}
      </p>
      {joint && (
        <p className="mt-3 text-base text-muted-foreground">
          Joint ranks include entries scored in the post-hoc round. The Status
          column identifies which round each method comes from.
        </p>
      )}
      {hasFootprints && (
        <p className="mt-3 text-base text-muted-foreground">
          Peak RAM is the higher of the two holdout measurements. CPU time is
          their sum. Both measure the full replay across budgets.
        </p>
      )}
      {tracks
        .filter(
          ({ id }) => id === "registered-test" || id === "registered-fresh"
        )
        .map(({ id, label, noise }) => (
          <ReplicateNoise key={id} label={label} noise={noise} />
        ))}
      <ResultsTable
        title={title}
        budget={{
          headers: [
            "Rank",
            "Method",
            ...(joint ? ["Status"] : []),
            "Opal-Bench score ↑",
            "Locked test MSE / MID ↓",
            "Retrospective SHEN26 MSE / MID ↓",
            ...(joint && !zeroShot ? ["Registered-board rank"] : []),
            ...(hasFootprints ? ["Peak RAM (MiB)", "CPU seconds"] : []),
          ],
          rows: hasFootprints
            ? rows.map((row) => [
                ...row,
                ...(footprints[row[1]] ?? ["Unavailable", "Unavailable"]),
              ])
            : rows,
        }}
      />
      <p className="mt-4 text-base text-muted-foreground">{apiNote}</p>
    </>
  )
}

function FewShotResults({
  track,
  budget,
  footprint,
}: {
  track: Track
  budget: Budget
  footprint: Footprint
}) {
  return (
    <>
      <p className="mt-4">{track.title}</p>
      {track.note && (
        <p className="mt-2 text-base text-muted-foreground">{track.note}</p>
      )}
      <ReplicateNoise noise={track.noise} />
      <LeaderboardResults
        title={track.title}
        budget={budget}
        footprint={footprint}
      />
      <FootprintNote footprint={footprint} />
      {footprint.auxiliary.length > 0 && (
        <details className="mt-5 border-y py-3">
          <summary className="cursor-pointer font-heading text-sm">
            Auxiliary task footprint
          </summary>
          <p className="mt-4 text-base text-muted-foreground">
            Each row measures one pass of the named task on the shipped data.
          </p>
          <ResultsTable
            id="opal-auxiliary-footprint"
            title="Auxiliary task footprint"
            budget={{
              headers: ["Method", "Task", ...footprintHeaders],
              rows: footprint.auxiliary,
            }}
          />
        </details>
      )}
    </>
  )
}

function ComparisonResults({
  track,
  budget,
  footprintRows,
  frontierProfiles,
  frontierHost,
}: {
  track: Track
  budget: Budget
  footprintRows?: string[][]
  frontierProfiles?: string[][]
  frontierHost?: string
}) {
  return (
    <>
      <h3 className="mt-5 text-lg" aria-live="polite">
        {track.title} · k = {budget.k}
      </h3>
      <p className="mt-2 text-base text-muted-foreground">
        {budget.note ?? track.note}
      </p>
      {track.id.endsWith("registered-dev") && (
        <p className="mt-2 text-base text-muted-foreground">
          Development comparisons use the amended exact two-sided sign-flip test
          across 17 labs.
        </p>
      )}
      {"noise" in track && <ReplicateNoise noise={track.noise} />}
      {track.id === "pilot-dev" && (
        <p className="mt-2 text-base text-muted-foreground">
          The pilot used the shipped development folds for both model selection
          and reporting, with the original normalization.
        </p>
      )}
      {budget.headers.includes("Holm p vs. leader") && (
        <p className="mt-2 text-base text-muted-foreground">
          Holm-adjusted p-values compare each method with the first listed
          method using full-precision paired lab errors.
        </p>
      )}
      {budget.headers.includes("CPU seconds") && (
        <p className="mt-2 text-base text-muted-foreground">
          Peak RAM and CPU time measure the full replay for each method and
          track across budgets.
        </p>
      )}
      {footprintRows && (
        <details className="mt-5 border-y py-3">
          <summary className="cursor-pointer font-heading text-sm">
            Model footprints for {track.label}
          </summary>
          <p className="mt-3 text-base text-muted-foreground">
            Input size covers embedding and checkpoint files used by the scorer.
            Inference timing includes target calibration and uses cached frozen
            predictions for GenePert and Opal.
          </p>
          <ResultsTable
            id="opal-registered-footprints"
            title={`Registered model footprints for ${track.label}`}
            budget={{
              headers: registeredFootprintHeaders,
              rows: footprintRows,
            }}
          />
        </details>
      )}
      {Boolean(budget.unavailable?.length) && (
        <p className="mt-3 text-base text-muted-foreground">
          Score unavailable at this budget for{" "}
          {budget.unavailable?.map(methodLabel).join(", ")}.
        </p>
      )}
      <LeaderboardResults title={track.title} budget={budget} />
      {frontierProfiles && (
        <details className="mt-5 border-y py-3">
          <summary className="cursor-pointer font-heading text-sm">
            Post-hoc configurations and footprints for {track.label}
          </summary>
          <p className="mt-3 text-base text-muted-foreground">
            These measurements come from {frontierHost}, with one CPU thread.
            Compare resource figures within this round.
          </p>
          <ResultsTable
            id="opal-frontier-footprints"
            title={`Post-hoc model footprints for ${track.label}`}
            budget={{
              headers: [
                "Method",
                "Selected development config",
                "Fitted params",
                "Calibration params",
                "Peak RAM (MiB)",
                "Training CPU s",
                "Inference CPU s / 1,000 pairs",
              ],
              rows: frontierProfiles,
            }}
          />
        </details>
      )}
    </>
  )
}

function SupplementalResults({
  details,
  split,
  budget,
  prospectiveProtocol,
}: {
  details: (typeof supplementalTracks)[number]
  split?: Split
  budget?: Budget
  prospectiveProtocol?: ReactNode
}) {
  return (
    <>
      <p className="mt-4">{details.description}</p>
      <LeaderboardResults
        title={split ? `${details.label}, ${split.label}` : details.label}
        budget={budget}
        empty={details.empty}
        unseen={details.id === "unseen"}
      />
      {prospectiveProtocol && details.id === "prospective" && (
        <details className="mt-5 border-y py-3">
          <summary className="cursor-pointer font-heading text-sm">
            Read the prospective protocol
          </summary>
          {prospectiveProtocol}
        </details>
      )}
      {budget && (
        <UnavailableScores
          key={`${details.id}-${split?.id}-${budget.k}`}
          budget={budget}
          reason={details.unscored}
        />
      )}
    </>
  )
}

function selectBudget(budgets: Budget[], k: number) {
  return (
    budgets.find((item) => item.k === k) ??
    budgets.find((item) => item.k === 20) ??
    budgets[0]
  )
}

export function OpalLeaderboard({
  tracks,
  overall,
  zeroShot,
  frontier,
  overallFootprints,
  formulaUrl,
  footprint,
  roster,
  registeredFootprints,
  supplemental,
  publishedSupplemental,
  supplementalProtocolUrl,
  prospectiveProtocol,
}: {
  tracks: Track[]
  overall: string[][]
  zeroShot: string[][]
  frontier?: OpalFrontier | null
  overallFootprints: Record<string, string[]>
  formulaUrl: string
  footprint: Footprint
  roster: string[][]
  registeredFootprints: { trackId: string; rows: string[][] }[]
  supplemental: Record<Exclude<SupplementalKind, "prospective">, Split[]>
  publishedSupplemental: Partial<Record<PublishedSupplementalKind, Budget>>
  supplementalProtocolUrl: string
  prospectiveProtocol?: ReactNode
}) {
  const [trackId, setTrackId] = useState(
    overall.length > 0 ? "overall" : "registered-test"
  )
  const [splitId, setSplitId] = useState("test")
  const [k, setK] = useState(50)
  const supplementalSplits = { ...supplemental, prospective: [] }
  const trackViews = tracks.flatMap((track) => {
    if (!zeroShot.length || !track.id.startsWith("registered-")) return [track]
    return [
      {
        ...track,
        group: "Adapted tracks",
        budgets: track.budgets.filter(({ k }) => k > 0),
      },
      {
        ...track,
        id: `zero-${track.id}`,
        group: "Zero-shot tracks",
        budgets: track.budgets.filter(({ k }) => k === 0),
      },
    ]
  })
  function getSelection(trackId: string, splitId: string) {
    const track = trackViews.find((item) => item.id === trackId)
    const details = supplementalTracks.find((item) => item.id === trackId)
    const splits = details ? supplementalSplits[details.id] : []
    const split = splits.find((item) => item.id === splitId) ?? splits[0]
    const budgets = (track ?? split)?.budgets ?? []
    return { track, details, splits, split, budgets }
  }

  function changeSelection(trackId: string, splitId: string) {
    const { budgets } = getSelection(trackId, splitId)
    const budget = selectBudget(budgets, k)
    setTrackId(trackId)
    setSplitId(splitId)
    if (budget && budgets.length > 1) setK(budget.k)
  }

  const { track, details, splits, split, budgets } = getSelection(
    trackId,
    splitId
  )
  const fewShotGroups = [...new Set(trackViews.map((item) => item.group))]
  const budget = selectBudget(budgets, k)
  const publishedView = publishedSupplementalViews.find(
    ({ id }) => id === trackId
  )
  const publishedBudget =
    publishedView && publishedSupplemental[publishedView.id]
  const joint = trackId === "joint-overall" || trackId === "joint-zero-shot"
  const frozen = trackId === "zero-shot" || trackId === "joint-zero-shot"
  const overallViews: Record<string, string[][] | undefined> = {
    overall,
    "zero-shot": zeroShot,
    "joint-overall": frontier?.overall,
    "joint-zero-shot": frontier?.zeroShot,
  }
  const overallRows = overallViews[trackId]

  return (
    <div className="my-8 min-w-0 text-[17px] leading-relaxed sm:text-lg">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
        <label className="flex min-w-0 flex-1 flex-col gap-2 font-heading text-sm">
          Leaderboard view
          <NativeSelect
            id="opal-track"
            className="w-full"
            value={trackId}
            onChange={(event) => changeSelection(event.target.value, splitId)}
          >
            {overall.length > 0 && (
              <NativeSelectOption value="overall">
                Adapted Overall
              </NativeSelectOption>
            )}
            {zeroShot.length > 0 && (
              <NativeSelectOption value="zero-shot">
                Zero-shot Overall
              </NativeSelectOption>
            )}
            {frontier && (
              <>
                <NativeSelectOption value="joint-overall">
                  Joint Adapted Overall
                </NativeSelectOption>
                <NativeSelectOption value="joint-zero-shot">
                  Joint Zero-shot Overall
                </NativeSelectOption>
              </>
            )}
            {fewShotGroups.map((group) => (
              <optgroup key={group} label={group}>
                {trackViews
                  .filter((item) => item.group === group)
                  .map((item) => (
                    <NativeSelectOption key={item.id} value={item.id}>
                      {item.label}
                    </NativeSelectOption>
                  ))}
              </optgroup>
            ))}
            <optgroup label="Supplemental tracks">
              {publishedSupplementalViews
                .filter(({ id }) => publishedSupplemental[id])
                .map(({ id, label }) => (
                  <NativeSelectOption key={id} value={id}>
                    {label}
                  </NativeSelectOption>
                ))}
              {supplementalTracks.map((item) => (
                <NativeSelectOption key={item.id} value={item.id}>
                  {item.label}
                </NativeSelectOption>
              ))}
            </optgroup>
          </NativeSelect>
        </label>
        {split && (
          <label className="flex min-w-0 flex-col gap-2 font-heading text-sm">
            Data split
            <NativeSelect
              id="opal-split"
              className="w-full"
              value={split.id}
              onChange={(event) => changeSelection(trackId, event.target.value)}
            >
              {splits.map((item) => (
                <NativeSelectOption key={item.id} value={item.id}>
                  {item.label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
        )}
        {budget && budgets.length > 1 && (
          <label className="flex flex-col gap-2 font-heading text-sm">
            Measured pairs, k
            <NativeSelect
              id="opal-budget"
              className="w-full"
              value={budget.k}
              onChange={(event) => setK(Number(event.target.value))}
            >
              {budgets.map((item) => (
                <NativeSelectOption key={item.k} value={item.k}>
                  {item.k}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
        )}
      </div>
      {overallRows && (
        <OverallResults
          rows={overallRows}
          zeroShot={frozen}
          joint={joint}
          tracks={tracks}
          formulaUrl={formulaUrl}
          footprints={overallFootprints}
        />
      )}
      {track &&
        budget &&
        (track.id.startsWith("shipped-") ? (
          <FewShotResults track={track} budget={budget} footprint={footprint} />
        ) : (
          <ComparisonResults
            track={track}
            budget={budget}
            footprintRows={
              registeredFootprints.find(
                (item) => item.trackId === track.id.replace(/^zero-/, "")
              )?.rows
            }
            frontierProfiles={frontier?.profiles[track.id]}
            frontierHost={frontier?.host}
          />
        ))}
      {track && !budget && (
        <>
          <h3 className="mt-5 text-lg">{track.title}</h3>
          <p className="mt-2">{track.note}</p>
          <ReplicateNoise noise={track.noise} />
        </>
      )}
      {publishedView && publishedBudget && (
        <>
          <h3 className="mt-5 text-lg">
            {publishedView.label} · k = {publishedBudget.k}
          </h3>
          <p className="mt-2">
            The registered configurations stayed fixed. On the rebuilt
            development set, each method got 20 calibration pairs per{" "}
            {publishedView.id === "held-out-genes" ? "fold" : "lab"}.{" "}
            {publishedView.description}{" "}
            <a href={supplementalProtocolUrl} className="underline">
              Supplemental protocol
            </a>
          </p>
          <ReplicateNoise />
          <LeaderboardResults
            title={publishedView.label}
            budget={publishedBudget}
          />
        </>
      )}
      {details && (
        <SupplementalResults
          details={details}
          split={split}
          budget={budget}
          prospectiveProtocol={prospectiveProtocol}
        />
      )}
      <details className="mt-5 border-y py-3">
        <summary className="cursor-pointer font-heading text-sm">
          All {roster.length} methods and run status
        </summary>
        <ResultsTable
          id="opal-method-roster"
          title="External method roster and run status"
          budget={{
            headers: [
              "Method",
              "Shipped pilot",
              "Registered development",
              "Registered locked test",
              "Retrospective SHEN26",
            ],
            rows: roster,
          }}
        />
      </details>
    </div>
  )
}
