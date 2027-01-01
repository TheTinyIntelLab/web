import { readFile, writeFile } from "node:fs/promises"
import { resolve } from "node:path"

const root = new URL("../", import.meta.url)
const repo = "https://github.com/TheTinyIntelLab/opal-bench"
const pinnedCommit = "e98b1b2f21b5d3a89084e381493da5914c29c16f"
const api = "https://api.github.com/repos/TheTinyIntelLab/opal-bench"

async function get(url, { optional = false } = {}) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(30000),
    headers:
      url.startsWith(api) && process.env.GITHUB_TOKEN
        ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
        : undefined,
  })
  if (optional && response.status === 404) return null
  if (!response.ok)
    throw new Error(`Opal-Bench sync: ${response.status} ${url}`)
  return response
}

const localSource = process.env.OPAL_BENCH_SOURCE?.trim()
const githubRef = process.env.OPAL_BENCH_REF?.trim()
if (localSource && githubRef) {
  throw new Error("Set either OPAL_BENCH_SOURCE or OPAL_BENCH_REF")
}
// Remote files share one immutable commit. An explicit local source reads its working tree.
const sha = localSource
  ? null
  : !githubRef || /^[a-f0-9]{40}$/.test(githubRef)
    ? githubRef || pinnedCommit
    : (
        await (
          await get(`${api}/commits/${encodeURIComponent(githubRef)}`)
        ).json()
      ).sha
if (!localSource && !/^[a-f0-9]{40}$/.test(sha))
  throw new Error("Invalid GitHub commit")

const raw = `https://raw.githubusercontent.com/TheTinyIntelLab/opal-bench/${sha}/`
async function sourceFile(path, optional = false) {
  if (!localSource) return (await get(raw + path, { optional }))?.text() ?? null
  const file = resolve(localSource, path)
  try {
    return await readFile(file, "utf8")
  } catch (error) {
    if (optional && error.code === "ENOENT") return null
    throw error
  }
}

const [
  readme,
  resultsJson,
  auditJson,
  leaderboardMarkdown,
  supplementalJson,
  citation,
  shippedJson,
  footprintJson,
  trackJson,
  prospective,
  combinedBoard,
  growthBoard,
] = await Promise.all([
  sourceFile("README.md"),
  sourceFile("leaderboard/external-results.json"),
  sourceFile("leaderboard/external-audit.json"),
  sourceFile("leaderboard/LEADERBOARD.md"),
  sourceFile("leaderboard/supplemental-results.json", true),
  sourceFile("CITATION.cff"),
  sourceFile("leaderboard/shipped-fewshot.json", true),
  sourceFile("leaderboard/footprint.json", true),
  sourceFile("leaderboard/track-scores.json", true),
  sourceFile("PROSPECTIVE.md", true),
  sourceFile("tracks/combined_leaderboard.md", sha !== pinnedCommit),
  sourceFile("tracks/growth/leaderboard.md", sha !== pinnedCommit),
])

const sealedBoards =
  combinedBoard === null || growthBoard === null
    ? []
    : await Promise.all(
        [
          ["combined", "tracks/combined_leaderboard.md", [0, 1, 2, 3, 4, 5]],
          ["growth", "tracks/growth/leaderboard.md", [0, 1, 2]],
          [
            "norman-expression",
            "tracks/norman-expression/leaderboard.md",
            [0, 1, 2],
          ],
          [
            "emeraldbay-chem",
            "tracks/emeraldbay-chem/leaderboard.md",
            [0, 1, 2, 19],
          ],
        ].map(async ([id, path, columns]) => {
          // Import the headline table in its published order and precision.
          const markdown =
            id === "combined"
              ? combinedBoard
              : id === "growth"
                ? growthBoard
                : await sourceFile(path)
          const table = markdown.match(/^\|[^\r\n]+(?:\r?\n\|[^\r\n]+)+/m)?.[0]
          if (!table) throw new Error(`Missing Opal-Bench table in ${path}`)
          const rows = table.split(/\r?\n/).map((line) => {
            const cells = line.trim().split("|").slice(1, -1)
            if (columns.some((column) => !cells[column]?.trim()))
              throw new Error(`Incomplete Opal-Bench table in ${path}`)
            return `| ${columns.map((column) => cells[column].trim()).join(" | ")} |`
          })
          if (rows.length < 3)
            throw new Error(`Empty Opal-Bench table in ${path}`)
          return { id, path, table: rows.join("\n") }
        })
      )

const metricHeaders = ["Method", "MSE / MID"]
const number = new Intl.NumberFormat("en-US")
const percent = new Intl.NumberFormat("en-US", {
  style: "percent",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
// The published Markdown rounds ties to even, but toFixed rounds them up.
// A number is exactly halfway at two decimals only if it is an odd eighth.
const mib = (value) => {
  if ((value * 8) % 2 !== 1) return value.toFixed(2)
  const cents = Math.floor(value * 100)
  return ((cents + (cents % 2)) / 100).toFixed(2)
}
const count = (value) => Number.isSafeInteger(value) && value >= 0
const nonnegative = (value) => Number.isFinite(value) && value >= 0
const fraction = (value) => nonnegative(value) && value <= 1
const record = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value)
const historicalGroup = "Historical (not the official ranking)"
const registeredBudgets = [0, 5, 10, 20, 50]

function noiseSummary(noise) {
  if (!noise) return null
  return {
    coveredUnits: noise.covered_units,
    units: noise.units,
    ratio: noise.covered_ratio_vs_mid?.toFixed(3) ?? null,
  }
}

function comparisonBudget(
  table,
  k,
  { variants = false, profiles, methods = [] } = {}
) {
  const [leader] = table.scores
  const leaderPValues = new Map()
  for (const { a, b, a_variant, b_variant, p_holm } of table.comparisons) {
    if (!fraction(p_holm)) throw new Error(`Invalid Holm p-value at k = ${k}`)
    if (a === leader.model && a_variant === leader.variant)
      leaderPValues.set(JSON.stringify([b, b_variant]), p_holm)
    if (b === leader.model && b_variant === leader.variant)
      leaderPValues.set(JSON.stringify([a, a_variant]), p_holm)
  }

  return {
    k,
    headers: [
      "Method",
      ...(variants ? ["Variant"] : []),
      "Point rank",
      "MSE / MID",
      "95% CI",
      "Holm p vs. leader",
      ...(profiles ? ["Peak RAM (MiB)", "CPU seconds"] : []),
    ],
    rows: table.scores.map(
      ({ model, variant, rank, ratio, interval }, index) => {
        const method = model.replace(/ \+ k-shot$/, "")
        if (
          !method ||
          (variants && !["frozen", "k-shot"].includes(variant)) ||
          !count(rank) ||
          rank === 0 ||
          !nonnegative(ratio) ||
          (interval !== null &&
            (!Array.isArray(interval) ||
              interval.length !== 2 ||
              !interval.every(nonnegative) ||
              interval[0] > interval[1]))
        )
          throw new Error(`Invalid comparison score at k = ${k} for ${model}`)
        const p = leaderPValues.get(JSON.stringify([model, variant]))
        const resource = profiles?.[method]
        return [
          method,
          ...(variants ? [variant === "frozen" ? "Frozen" : "K-shot"] : []),
          String(rank),
          ratio.toFixed(3),
          interval
            ? interval.map((bound) => bound.toFixed(3)).join("–")
            : "Unavailable",
          index === 0
            ? "Point leader"
            : p === undefined
              ? "Unavailable"
              : String(Number(p.toPrecision(8))),
          ...(profiles
            ? [
                resource ? mib(resource.peak_ram_mib) : "Unavailable",
                resource?.cpu_s.toFixed(2) ?? "Unavailable",
              ]
            : []),
        ]
      }
    ),
    unavailable: [
      ...new Set([
        ...methods.filter(
          (method) =>
            !table.scores.some(
              ({ model }) => model.replace(/ \+ k-shot$/, "") === method
            )
        ),
        ...table.omitted_incomplete,
      ]),
    ],
  }
}

function externalSummary(report, audit, correction) {
  const roster = Object.entries(report.model_status).map(([method, status]) => [
    method,
    status.pilot,
    status.dev,
    status.test,
    status.fresh,
  ])
  if (!roster.length || roster.some((row) => row.some((cell) => !cell)))
    throw new Error("Invalid external method roster or run status")

  const cohorts = [
    [
      "registered",
      "Registered round",
      [
        ["dev", "Development"],
        ["test", "Locked test"],
        ["fresh", "Retrospective SHEN26"],
      ],
    ],
    ["pilot", "Shipped pilot", [["dev", "Development"]]],
    [
      "historical",
      "Published historical",
      [
        ["dev", "Development"],
        ["test", "Locked test"],
        ["fresh", "Retrospective SHEN26"],
      ],
    ],
  ]
  const tracks = cohorts.flatMap(([cohort, group, splits]) =>
    splits.map(([split, label]) => {
      const source =
        cohort === "registered" && correction
          ? {
              [`${split}/0`]: report.registered[`${split}/0`],
              ...correction.adapted_tables,
            }
          : report[cohort]
      const tables = Object.entries(source)
        .filter(([key]) => key.startsWith(`${split}/`))
        .map(([key, table]) => [Number(key.split("/")[1]), table])
        .sort(([a], [b]) => a - b)
      if (
        !tables.length ||
        (cohort === "registered" &&
          tables.map(([k]) => k).join() !== registeredBudgets.join())
      )
        throw new Error(`Missing score tables for ${cohort}/${split}`)

      const [, { labs, units }] = tables[0]
      if (
        cohort === "registered" &&
        split === "dev" &&
        labs !== audit.rebuilt_development.labs.length
      )
        throw new Error(
          "Registered development cohort does not match the audit"
        )

      const noise =
        cohort === "registered"
          ? (report.registered_noise_vs_mid ?? audit.registered_noise_vs_mid)[
              split
            ]
          : undefined
      if (noise && noise.units !== units)
        throw new Error(`Registered noise coverage does not match ${split}`)

      const budgets = tables.map(([k, table]) => {
        if (
          table.labs !== labs ||
          table.units !== units ||
          !table.scores.length
        )
          throw new Error(`Invalid score cohort at ${cohort}/${split}/${k}`)
        return comparisonBudget(table, k, {
          variants:
            cohort !== "historical" &&
            !(correction && cohort === "registered" && k > 0),
          profiles:
            cohort === "registered" && correction
              ? report.registered_footprints[split]
              : undefined,
          methods:
            cohort !== "historical" ? roster.map(([method]) => method) : [],
        })
      })

      return {
        id: `${cohort}-${split}`,
        title: `${group} · ${label}`,
        label: cohort === "registered" ? label : `${group} · ${label}`,
        group: cohort === "registered" ? group : historicalGroup,
        note: `${labs} ${labs === 1 ? "lab" : "labs"} · ${units} ${units === 1 ? "unit" : "units"}.`,
        noise: noiseSummary(noise),
        budgets,
      }
    })
  )

  const footprints = Object.entries(report.registered_footprints).map(
    ([split, profiles]) => ({
      trackId: `registered-${split}`,
      rows: roster.map(([method]) => {
        const profile = profiles[method]
        if (profile == null) return [method, ...Array(7).fill("Unavailable")]
        const {
          params,
          calibration_params,
          embedding_input_bytes,
          peak_ram_mib,
          training_cpu_s,
          inference_cpu_s_per_1000,
          threads,
        } = profile
        if (
          ![params, calibration_params, embedding_input_bytes].every(count) ||
          ![peak_ram_mib, training_cpu_s, inference_cpu_s_per_1000].every(
            nonnegative
          ) ||
          !report.hardware
        )
          throw new Error(`Invalid registered footprint for ${split}/${method}`)
        return [
          method,
          number.format(params),
          number.format(calibration_params),
          number.format(embedding_input_bytes),
          mib(peak_ram_mib),
          training_cpu_s.toFixed(5),
          inference_cpu_s_per_1000.toFixed(6),
          `${profile.cpu ?? report.hardware}, ${threads ?? 1} thread${(threads ?? 1) === 1 ? "" : "s"}`,
        ]
      }),
    })
  )
  return { tracks, roster, footprints }
}

const splits = [
  ["dev", "Shipped development", "16 development labs."],
  [
    "test",
    "Shipped locked test",
    "One lab and one cell line (BURGOLD25, HT-29).",
  ],
  [
    "fresh",
    "Shipped retrospective SHEN26",
    "Two cell lines (HCT116 and GM12878).",
  ],
]

const shipped = []
if (shippedJson !== null) {
  const scores = JSON.parse(shippedJson)
  for (const [id, label, scope] of splits) {
    const budgets = scores?.[id]
    if (!record(budgets) || !Object.keys(budgets).length)
      throw new Error(`Missing shipped few-shot scores for ${id}`)

    shipped.push({
      id: `shipped-${id}`,
      title: label,
      label,
      group: historicalGroup,
      note: scope,
      budgets: Object.entries(budgets).map(([k, ratios]) => {
        if (
          !/^\d+$/.test(k) ||
          !count(Number(k)) ||
          !record(ratios) ||
          ratios.MID !== 1
        )
          throw new Error(`Invalid shipped few-shot budget in ${id}: ${k}`)
        const rows = Object.entries(ratios).map(([method, ratio]) => {
          if (!method.trim() || !nonnegative(ratio))
            throw new Error(
              `Invalid shipped few-shot ratio in ${id}: ${k}:${method}`
            )
          return [method, ratio]
        })
        rows.sort((a, b) => a[1] - b[1])
        return {
          k: Number(k),
          headers: metricHeaders,
          rows: rows.map(([method, ratio]) => [method, ratio.toFixed(6)]),
        }
      }),
    })
  }
}
function formatProfile(profile, label) {
  if (
    !record(profile) ||
    !count(profile.params) ||
    !nonnegative(profile.peak_ram_mib) ||
    !nonnegative(profile.cpu_seconds)
  ) {
    throw new Error(`Invalid Opal-Bench footprint for ${label}`)
  }
  return [
    number.format(profile.params),
    mib(profile.peak_ram_mib),
    profile.cpu_seconds.toFixed(3),
  ]
}

const footprint = {
  environment: null,
  methods: {},
  reportedParams: {},
  auxiliary: [],
}
if (footprintJson !== null) {
  const report = JSON.parse(footprintJson)
  if (!record(report) || !record(report.environment) || !record(report.methods))
    throw new Error("Invalid Opal-Bench footprint report")
  const { os, cpu, python, numpy, pandas, blas_threads } = report.environment
  if (
    ![os, cpu, python, numpy, pandas].every(
      (value) => typeof value === "string"
    ) ||
    !Number.isSafeInteger(blas_threads) ||
    blas_threads < 1
  ) {
    throw new Error("Invalid Opal-Bench footprint environment")
  }
  footprint.environment = { os, cpu, python, numpy, pandas, blas_threads }
  footprint.methods = Object.fromEntries(
    Object.entries(report.methods).flatMap(([method, profile]) => {
      if (profile === null) return []
      return [[method, formatProfile(profile, method)]]
    })
  )
  if (report.reported_params !== undefined) {
    if (!record(report.reported_params))
      throw new Error("Invalid Opal-Bench reported parameter counts")
    footprint.reportedParams = Object.fromEntries(
      Object.entries(report.reported_params).map(([method, params]) => {
        if (!count(params))
          throw new Error(
            `Invalid Opal-Bench reported parameters for ${method}`
          )
        return [method, number.format(params)]
      })
    )
  }
  if (report.auxiliary !== undefined) {
    if (!record(report.auxiliary))
      throw new Error("Invalid Opal-Bench auxiliary footprint")
    footprint.auxiliary = Object.entries(report.auxiliary).flatMap(
      ([task, methods]) => {
        if (!record(methods))
          throw new Error(`Invalid Opal-Bench footprint for task ${task}`)
        return Object.entries(methods).map(([method, profile]) => [
          method,
          task,
          ...formatProfile(profile, `${task} / ${method}`),
        ])
      }
    )
  }
}

const mse = (value) => value.toFixed(4)
const supplementalMetrics = {
  unseen: [
    ["any_gene_mse", "Any unseen MSE", nonnegative, mse],
    ["one_gene_mse", "One unseen MSE", nonnegative, mse],
    ["both_gene_mse", "Both unseen MSE", nonnegative, mse],
    [
      "any_gene_pairs",
      "Any unseen pairs",
      count,
      (value) => number.format(value),
    ],
    [
      "one_gene_pairs",
      "One unseen pairs",
      count,
      (value) => number.format(value),
    ],
    [
      "both_gene_pairs",
      "Both unseen pairs",
      count,
      (value) => number.format(value),
    ],
  ],
  hits: [
    [
      "synergy_precision",
      "Synergy precision",
      fraction,
      (value) => percent.format(value),
    ],
    [
      "synergy_recall",
      "Synergy recall",
      fraction,
      (value) => percent.format(value),
    ],
    [
      "buffering_precision",
      "Buffering precision",
      fraction,
      (value) => percent.format(value),
    ],
    [
      "buffering_recall",
      "Buffering recall",
      fraction,
      (value) => percent.format(value),
    ],
  ],
  uncertainty: [
    [
      "interval_coverage",
      "90% coverage",
      fraction,
      (value) => percent.format(value),
    ],
    ["interval_width", "Mean width", nonnegative, mse],
  ],
}

const supplemental = { unseen: [], hits: [], uncertainty: [] }
if (trackJson !== null) {
  const scores = JSON.parse(trackJson)
  if (
    !record(scores) ||
    (scores.dev !== undefined && !Array.isArray(scores.dev)) ||
    !Array.isArray(scores.test) ||
    !Array.isArray(scores.fresh)
  )
    throw new Error("Invalid Opal-Bench track scores")

  for (const [split, label] of splits) {
    const byBudget = new Map()
    const seen = new Set()
    const metricFields = Object.values(supplementalMetrics).flat()
    for (const row of scores[split] ?? []) {
      if (
        !record(row) ||
        !count(row.k) ||
        typeof row.method !== "string" ||
        !row.method.trim()
      )
        throw new Error(`Invalid Opal-Bench score row in ${split}`)
      const key = `${row.k}:${row.method}`
      if (seen.has(key))
        throw new Error(`Duplicate Opal-Bench score in ${split}: ${key}`)
      seen.add(key)
      if (row.mse != null && !nonnegative(row.mse))
        throw new Error(`Invalid Opal-Bench mse in ${split}: ${key}`)
      for (const [field, , validate] of metricFields) {
        if (row[field] != null && !validate(row[field]))
          throw new Error(`Invalid Opal-Bench ${field} in ${split}: ${key}`)
      }
      if ((row.interval_coverage == null) !== (row.interval_width == null))
        throw new Error(`Incomplete Opal-Bench interval in ${split}: ${key}`)
      if (
        row.interval_source != null &&
        (row.interval_coverage == null ||
          typeof row.interval_source !== "string" ||
          !row.interval_source.trim())
      )
        throw new Error(
          `Invalid Opal-Bench interval source in ${split}: ${key}`
        )
      if (!byBudget.has(row.k)) byBudget.set(row.k, [])
      byBudget.get(row.k).push(row)
    }

    for (const [kind, metrics] of Object.entries(supplementalMetrics)) {
      const budgets = [...byBudget]
        .sort(([a], [b]) => a - b)
        .map(([k, scores]) => {
          const measured = metrics.filter(([field]) =>
            scores.some((score) => score[field] != null)
          )
          const rows = []
          const unavailable = []
          const unscored = []
          for (const score of scores) {
            if (measured.some(([field]) => score[field] != null)) {
              rows.push([
                score.method,
                ...measured.map(([field, , , format]) =>
                  score[field] == null ? "—" : format(score[field])
                ),
                ...(kind === "uncertainty"
                  ? [
                      score.interval_source === "training_screen"
                        ? "Training screen"
                        : (score.interval_source ?? "Target screen"),
                    ]
                  : []),
              ])
            } else {
              const group = score.mse == null ? unavailable : unscored
              group.push(score.method)
            }
          }
          return {
            k,
            headers: [
              "method",
              ...measured.map(([, header]) => header),
              ...(kind === "uncertainty" && rows.length
                ? ["Calibration source"]
                : []),
            ],
            rows,
            unavailable,
            unscored,
          }
        })
      if (budgets.length)
        supplemental[kind].push({
          id: split,
          label,
          budgets,
        })
    }
  }
}

const report = JSON.parse(resultsJson)
const audit = JSON.parse(auditJson)
const correction = report.burgold_correction
if (sha === pinnedCommit && !correction)
  throw new Error("Missing published BURGOLD25 correction")
const external = externalSummary(report, audit, correction)
const overallBudgets = registeredBudgets.slice(1)
const overallTracks = ["test", "fresh"]
const overallFootprints = Object.fromEntries(
  Object.keys(report.model_status).flatMap((method) => {
    const test = correction?.footprints[`test/${method}`]
    const fresh = correction?.footprints[`fresh/${method}`]
    return test && fresh
      ? [
          [
            method,
            [
              mib(Math.max(test.peak_ram_mib, fresh.peak_ram_mib)),
              (test.cpu_s + fresh.cpu_s).toFixed(2),
            ],
          ],
        ]
      : []
  })
)
if (
  (sha === pinnedCommit || report.overall) &&
  (!report.overall?.scores?.length ||
    report.overall.tracks.join() !== overallTracks.join() ||
    report.overall.budgets.join() !== overallBudgets.join())
)
  throw new Error("Missing published overall scores or unexpected protocol")

function overallRows(scores, joint = false) {
  return scores.map(
    ({
      rank,
      model,
      score,
      track_ratios,
      ratios_by_budget,
      post_hoc,
      registered_rank,
    }) => {
      if (
        !count(rank) ||
        rank === 0 ||
        !model ||
        !nonnegative(score) ||
        !overallTracks.every(
          (track) =>
            nonnegative(track_ratios?.[track]) &&
            overallBudgets.every((k) => ratios_by_budget?.[track]?.[k] > 0)
        )
      )
        throw new Error(`Invalid overall score for ${model}`)
      return [
        String(rank),
        model,
        ...(joint ? [post_hoc ? "Post-hoc" : "Registered"] : []),
        score.toFixed(3),
        track_ratios.test.toFixed(3),
        track_ratios.fresh.toFixed(3),
        ...(joint
          ? [registered_rank == null ? "—" : String(registered_rank)]
          : []),
      ]
    }
  )
}

function zeroShotRows(scores, joint = false) {
  return scores.map(
    ({ rank, model, points, locked_test, shen26, post_hoc }) => [
      String(rank),
      model,
      ...(joint ? [post_hoc ? "Post-hoc" : "Registered"] : []),
      points.toFixed(3),
      locked_test.toFixed(3),
      shen26.toFixed(3),
    ]
  )
}

const overall = overallRows(report.overall?.scores ?? [])
const zeroShot = zeroShotRows(correction?.zero_shot ?? [])

const frontierReport = report.post_hoc_frontier
if (sha === pinnedCommit && !frontierReport)
  throw new Error("Missing published post-hoc frontier round")

let frontier = null
const frontierTracks = []
if (frontierReport) {
  const { models, protocol, footprints, scores, selections } = frontierReport
  if (
    !models.length ||
    new Set(models).size !== models.length ||
    models.some((method) => Object.hasOwn(report.model_status, method)) ||
    frontierReport.overall.tracks.join() !== overallTracks.join() ||
    frontierReport.overall.budgets.join() !== overallBudgets.join()
  )
    throw new Error("Invalid post-hoc roster or Overall protocol")

  const jointOverall = overallRows(frontierReport.overall.scores, true)
  const jointZeroShot = zeroShotRows(frontierReport.zero_shot, true)
  for (const [joint, registered] of [
    [jointOverall, overall],
    [jointZeroShot, zeroShot],
  ]) {
    const registeredMethods = new Set(registered.map(([, method]) => method))
    const jointMethods = new Set(joint.map(([, method]) => method))
    if (
      jointMethods.size !== registeredMethods.size + models.length ||
      joint.length !== jointMethods.size ||
      joint.some(([, method, status]) =>
        status === "Post-hoc"
          ? !models.includes(method)
          : !registeredMethods.has(method)
      )
    )
      throw new Error("Invalid joint Overall roster")
  }

  const profiles = Object.fromEntries(
    splits.map(([split]) => {
      const registered = external.tracks.find(
        ({ id }) => id === `registered-${split}`
      )
      const id = `frontier-${split}`
      frontierTracks.push({
        id,
        title: `Post-hoc entries · ${registered.label}`,
        label: registered.label,
        group: "Post-hoc entries by track",
        note: registered.note,
        budgets: registeredBudgets.map((k) => {
          const rows = models.map((method) => {
            const { rank, ratio, interval } = scores[method][`${split}/${k}`]
            if (!count(rank) || rank === 0 || !nonnegative(ratio))
              throw new Error(
                `Invalid post-hoc score for ${method} at ${split}/${k}`
              )
            return [
              method,
              String(rank),
              ratio.toFixed(3),
              interval?.map((bound) => bound.toFixed(3)).join("–") ??
                "Unavailable",
            ]
          })
          rows.sort(
            (a, b) => Number(a[1]) - Number(b[1]) || Number(a[2]) - Number(b[2])
          )
          return {
            k,
            headers: ["Method", "Joint point rank", "MSE / MID", "95% CI"],
            rows,
          }
        }),
      })
      return [
        id,
        models.map((method) => {
          const profile = footprints[split][method]
          return [
            method,
            String(selections[method].winner),
            number.format(profile.params),
            number.format(profile.calibration_params),
            mib(profile.peak_ram_mib),
            profile.training_cpu_s.toFixed(5),
            profile.inference_cpu_s_per_1000.toFixed(6),
          ]
        }),
      ]
    })
  )
  frontier = {
    overall: jointOverall,
    zeroShot: jointZeroShot,
    profiles,
    host: protocol.harness.host,
    scoringWindow: protocol.timing.scoring_window_ist.replace(
      ", from receipt file times",
      ""
    ),
    registeredAt: frontierReport.timestamp_ist,
    excluded: frontierReport.excluded,
    significantPairs: frontierReport.holm_significant_pairs,
  }
}

const breakdowns = []
for (const [kind, group, tables] of [
  ["technology", "Screen technology", correction?.breakdowns.technology],
  ["comparison", "Knockout and CRISPRi", correction?.breakdowns.comparison],
  ["stratum", "Variance strata", correction?.breakdowns.stratum],
]) {
  const views = new Map()
  for (const table of tables ?? []) {
    const { track, k, group: cohort, labs, units } = table
    const id = `${kind}-${track}-${cohort.toLowerCase().replaceAll(" ", "-")}`
    if (!views.has(id)) {
      const split = external.tracks.find(
        ({ id }) => id === `registered-${track}`
      )
      const label = `${split.label} · ${cohort}`
      views.set(id, { id, label, title: label, group, budgets: [] })
    }
    const view = views.get(id)
    view.budgets.push({
      ...comparisonBudget(table, k, {
        profiles: report.registered_footprints[track],
      }),
      note: `${labs} ${labs === 1 ? "lab" : "labs"} · ${units} ${units === 1 ? "unit" : "units"}.`,
    })
  }
  breakdowns.push(...views.values())
}

const restrictedGroup = "Restricted-licence labs"
const restricted = [
  ["DU17", "Registered", "Registered development."],
  ["HAN17", "Registered", "Registered locked test."],
  ["KLINGBEIL24", "Registered", "Registered locked test."],
  ["SCHEMATIC25", "Registered", "Registered locked test."],
  [
    "ABBVIE25",
    "Exploratory",
    "Exploratory holdout using published abundances. The registered round excluded it because the original integer construct counts could not be verified.",
  ],
].flatMap(([lab, status, note]) => {
  const summary = report.restricted_labs?.[lab]
  if (!summary) {
    if (sha === pinnedCommit)
      throw new Error(`Missing restricted lab scores for ${lab}`)
    return []
  }

  return [
    {
      id: `restricted-${lab.toLowerCase()}`,
      title: `${lab} · ${status}`,
      label: `${lab} · ${status}`,
      group: restrictedGroup,
      note,
      noise: noiseSummary(summary.noise),
      budgets: registeredBudgets.map((k) => {
        const scores = summary.scores.flatMap(({ model, variant, scores }) =>
          scores[k] === undefined ? [] : [{ model, variant, ...scores[k] }]
        )
        if (!scores.length)
          throw new Error(`Missing restricted lab scores for ${lab}/${k}`)
        scores.sort((a, b) => a.rank - b.rank || a.ratio - b.ratio)
        return {
          k,
          headers: ["Method", "Variant", "Point rank", "MSE / MID"],
          rows: scores.map(({ model, variant, rank, ratio }) => [
            model,
            variant === "frozen" ? "Frozen" : "K-shot",
            String(rank),
            ratio.toFixed(3),
          ]),
        }
      }),
    },
  ]
})
if (restricted.length) {
  restricted.push({
    id: "restricted-parpi25",
    title: "PARPI25 · Unscored",
    label: "PARPI25 · Unscored",
    group: restrictedGroup,
    note: correction?.failures.PARPI25 ?? "Source and licence unverified",
    noise: null,
    budgets: [],
  })
}

let publishedSupplemental = {}
if (supplementalJson !== null) {
  const { completed } = JSON.parse(supplementalJson)
  const completedMethods = new Set(completed.map(({ model }) => model))
  // The receipts contain per-lab aggregates. Import the published summary rows
  // to retain the archive's tie handling and avoid recalculating its rankings.
  publishedSupplemental = Object.fromEntries(
    [
      ["held-out-genes", "Held-out genes", "MSE / MID"],
      ["strong-negative", "Strong-negative interactions", "Median AUROC"],
    ].map(([id, title, metric]) => {
      const section = leaderboardMarkdown
        .split(`### ${title}\n`)[1]
        ?.split(/^#{2,3} /m)[0]
      const rows = [
        ...(section ?? "").matchAll(
          /^\| ([^|]+?) \| (\d+) \| (\d+\.\d{3}) \| (\d+) \|$/gm
        ),
      ].map(([, method, rank, value, labs]) => [method, rank, value, labs])
      if (
        !completedMethods.size ||
        new Set(rows.map(([method]) => method)).size !==
          completedMethods.size ||
        rows.length !== completedMethods.size ||
        rows.some(([method]) => !completedMethods.has(method))
      )
        throw new Error(`Incomplete published supplemental rows for ${title}`)
      return [
        id,
        { k: 20, headers: ["Method", "Point rank", metric, "Labs"], rows },
      ]
    })
  )
} else if (sha === pinnedCommit) {
  throw new Error("Missing published supplemental receipts")
}

// Keep the runnable examples in step with the README.
const commands = readme
  .split(/\r?\n/)
  .map((line) => line.replace(/\s+#.*$/, "").trim())
const installDependencies = commands
  .filter((line) => line.startsWith("python -m pip install "))
  .join("\n")
const install = sha
  ? `git clone ${repo}.git\ncd opal-bench\ngit checkout --detach ${sha}\n${installDependencies}`
  : installDependencies
const release = citation.match(/^version: (\d+\.\d+\.\d+)\r?$/m)?.[1]
const submission = commands.find((line) =>
  line.startsWith("opal-bench-score fewshot --method ")
)
const replay =
  commands.find((line) =>
    line.startsWith("python -m tools.reproduce_external_report ")
  ) ??
  commands.find(
    (line) => line === "python -m pytest -q tests/test_reproduce_external.py"
  )
if (!installDependencies || !submission || !replay)
  throw new Error("Missing README scoring commands")
await writeFile(new URL("public/opal-bench/CITATION.cff", root), citation)
await writeFile(
  new URL("src/content/opal-bench.json", root),
  JSON.stringify(
    {
      repo,
      sha,
      release: release ? `v${release}` : null,
      sealedBoards,
      tagline: readme.match(/<p>([^<]+)<\/p>/)?.[1],
      quickstart: `${install}\nopal-bench-score fewshot`,
      submission,
      replay: `${install}\n${replay}`,
      tracks: [
        ...external.tracks,
        ...frontierTracks,
        ...shipped,
        ...restricted,
        ...breakdowns,
      ],
      overall,
      zeroShot,
      frontier,
      overallFootprints,
      unscored: correction?.failures ?? {},
      erratum: correction
        ? {
            pairs: number.format(correction.audit.pairs),
            singles: number.format(
              correction.audit.historical_agreement.matched_singles
            ),
            pairCorrelation:
              correction.audit.historical_agreement.pair_pearson.toFixed(4),
            singleCorrelation:
              correction.audit.historical_agreement.single_pearson.toFixed(4),
            noiseRatio:
              report.registered_noise_vs_mid.test.by_unit.BURGOLD25.toFixed(3),
          }
        : null,
      publishedSupplemental,
      roster: external.roster,
      registeredFootprints: external.footprints,
      footprint,
      supplemental,
      prospective,
    },
    null,
    2
  ).replace(/\[\n(?:\s+"(?:[^"\\]|\\.)*"(?:,\n|\n))+\s+\]/g, (array) =>
    array.replace(/\n\s*/g, "")
  ) + "\n"
)
console.log(
  `Synced Opal-Bench from ${sha ? sha.slice(0, 7) : "a local snapshot"}`
)
