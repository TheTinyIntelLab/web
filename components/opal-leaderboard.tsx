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
  separatedPairs?: number
}
type Track = {
  id: string
  title: string
  label: string
  group: string
  note: string
  noise?: { coveredUnits: number; units: number; ratio: string } | null
  budgets: Budget[]
}
type Split = { id: string; label: string; budgets: Budget[] }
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
  "Opal-v1-API-K562 uses target MID on its source screen, HORLBECK18, and whenever the API abstains. It abstained on every SHEN26 pair."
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
  const rows = budget.rows.map(([method, ...scores]) => {
    const name = method.replace(/\s+[¹²³]+$/u, "")
    const profile =
      footprint && Object.hasOwn(footprint.methods, name)
        ? footprint.methods[name]
        : undefined
    const reported =
      footprint && Object.hasOwn(footprint.reportedParams, name)
        ? footprint.reportedParams[name]
        : undefined
    return { method, scores, profile, reported }
  })
  const columns = footprintHeaders
    .map((header, index) => ({ header, index }))
    .filter(({ index }) =>
      rows.some(({ profile, reported }) => profile || (index === 0 && reported))
    )
  const headers = [...budget.headers, ...columns.map(({ header }) => header)]
  const rowQualifier = budget.headers.findIndex(
    (header) => header === "Variant" || header === "Task"
  )
  const variantIndex = budget.headers.indexOf("Variant")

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
                className="px-3 py-3 font-medium first:pl-0"
              >
                {header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(({ method, scores, profile, reported }) => (
            <TableRow
              key={
                rowQualifier > 0
                  ? `${method}:${scores[rowQualifier - 1]}`
                  : method
              }
              className={
                method === "MID" &&
                (variantIndex < 0 || scores[variantIndex - 1] === "Frozen")
                  ? "border-b bg-muted"
                  : "border-b"
              }
            >
              <TableHead scope="row" className="py-3 pr-3 pl-1 font-normal">
                {method}
              </TableHead>
              {scores.map((cell, index) => (
                <TableCell key={headers[index + 1]} className="px-3 py-3">
                  {cell}
                </TableCell>
              ))}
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
  showApiNote = true,
}: {
  title: string
  budget?: Budget
  footprint?: Footprint
  empty?: string
  unseen?: boolean
  showApiNote?: boolean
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
      {hasApi && showApiNote && (
        <p className="mt-4 text-base text-muted-foreground">
          {apiNote}
          {unseen && ` ${apiUnseenNote}`}
        </p>
      )}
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
}: {
  track: Track
  budget: Budget
  footprintRows?: string[][]
}) {
  return (
    <>
      <h3 className="mt-5 text-lg" aria-live="polite">
        {track.title} · k = {budget.k}
      </h3>
      <p className="mt-2 text-base text-muted-foreground">{track.note}</p>
      {track.id === "registered-dev" && (
        <p className="mt-2 text-base text-muted-foreground">
          Development comparisons use the amended exact two-sided sign-flip test
          across 17 labs.
        </p>
      )}
      {track.noise && (
        <p className="mt-2 text-base text-muted-foreground">
          Replicate noise was {track.noise.ratio} of MID error across the{" "}
          {track.noise.coveredUnits} of {track.noise.units} units with matching
          replicate data.
        </p>
      )}
      {track.id === "registered-fresh" && (
        <p className="mt-2 text-base text-muted-foreground">
          Opal-v1-API-K562 abstained on every SHEN26 pair. Its zero-shot score
          of 1.000 comes entirely from MID fallback.
        </p>
      )}
      {track.id === "pilot-dev" && (
        <p className="mt-2 text-base text-muted-foreground">
          The pilot used the shipped development folds for both model selection
          and reporting, with the original normalization.
        </p>
      )}
      {budget.separatedPairs !== undefined && (
        <p className="mt-2 text-base text-muted-foreground">
          {budget.separatedPairs === 0
            ? "No method pair reached Holm-adjusted significance at this budget."
            : `${budget.separatedPairs} method ${budget.separatedPairs === 1 ? "pair reached" : "pairs reached"} Holm-adjusted significance at this budget.`}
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
          Score unavailable at this budget for {budget.unavailable?.join(", ")}.
        </p>
      )}
      <LeaderboardResults
        title={track.title}
        budget={budget}
        showApiNote={false}
      />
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
  footprint,
  roster,
  registeredFootprints,
  supplemental,
  prospectiveProtocol,
}: {
  tracks: Track[]
  footprint: Footprint
  roster: string[][]
  registeredFootprints: { trackId: string; rows: string[][] }[]
  supplemental: Record<Exclude<SupplementalKind, "prospective">, Split[]>
  prospectiveProtocol?: ReactNode
}) {
  const [trackId, setTrackId] = useState("registered-test")
  const [splitId, setSplitId] = useState("test")
  const [k, setK] = useState(50)
  const supplementalSplits = { ...supplemental, prospective: [] }
  function getSelection(trackId: string, splitId: string) {
    const track = tracks.find((item) => item.id === trackId)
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
    if (budget) setK(budget.k)
  }

  const { track, details, splits, split, budgets } = getSelection(
    trackId,
    splitId
  )
  const fewShotGroups = [...new Set(tracks.map((item) => item.group))]
  const budget = selectBudget(budgets, k)

  return (
    <div className="my-8 min-w-0 text-[17px] leading-relaxed sm:text-lg">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
        <label className="flex min-w-0 flex-1 flex-col gap-2 font-heading text-sm">
          Track
          <NativeSelect
            id="opal-track"
            className="w-full"
            value={trackId}
            onChange={(event) => changeSelection(event.target.value, splitId)}
          >
            {fewShotGroups.map((group) => (
              <optgroup key={group} label={group}>
                {tracks
                  .filter((item) => item.group === group)
                  .map((item) => (
                    <NativeSelectOption key={item.id} value={item.id}>
                      {item.label}
                    </NativeSelectOption>
                  ))}
              </optgroup>
            ))}
            <optgroup label="Supplemental tracks">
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
        {budget && (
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
      {track &&
        budget &&
        (track.group === "Shipped few-shot" ? (
          <FewShotResults track={track} budget={budget} footprint={footprint} />
        ) : (
          <ComparisonResults
            track={track}
            budget={budget}
            footprintRows={
              registeredFootprints.find((item) => item.trackId === track.id)
                ?.rows
            }
          />
        ))}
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
              "Registered SHEN26",
            ],
            rows: roster,
          }}
        />
      </details>
    </div>
  )
}
