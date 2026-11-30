import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import test from "node:test"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import ts from "typescript"

const data = JSON.parse(
  readFileSync(
    new URL("../src/content/opal-bench.json", import.meta.url),
    "utf8"
  )
)
const track = (id) => data.tracks.find((track) => track.id === id)
const budget = (id, k) => track(id).budgets.find((budget) => budget.k === k)
const require = createRequire(import.meta.url)
const releaseSource = `${data.repo}/blob/${data.release}`

function renderLeaderboard(view, overall = data.overall) {
  // Render the real TSX in Node with the selected view seeded in React state.
  function loadComponent(path) {
    const source = readFileSync(new URL(`../${path}`, import.meta.url), "utf8")
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
      },
    })
    const exports = {}
    new Function("require", "exports", outputText)((id) => {
      if (id.startsWith("@/")) return loadComponent(`${id.slice(2)}.tsx`)
      if (view && id === "react" && path === "components/opal-leaderboard.tsx")
        return {
          ...React,
          useState: (initial) =>
            React.useState(initial === "overall" ? view : initial),
        }
      return require(id)
    }, exports)
    return exports
  }

  const { OpalLeaderboard } = loadComponent("components/opal-leaderboard.tsx")
  return renderToStaticMarkup(
    React.createElement(OpalLeaderboard, {
      ...data,
      overall,
      formulaUrl: `${releaseSource}/tools/external_report.py`,
      supplementalProtocolUrl: `${releaseSource}/leaderboard/supplemental-registration.json`,
    })
  )
}

test("the generated data and citation come from the v1.3.0 release pin", () => {
  assert.equal(data.release, "v1.3.0")
  assert.equal(data.sha, "3b6c9a9a3f130935553fccc49e09dd131a8f4906")
  assert.equal(data.scoredCommit, "5d8c1eb")
  assert.match(
    readFileSync(
      new URL("../public/opal-bench/CITATION.cff", import.meta.url),
      "utf8"
    ),
    /^version: 1\.3\.0\r?$/m
  )
})

test("Overall score is selected by default and has no budget filter", () => {
  const locked = renderLeaderboard("registered-test")
  assert.match(
    locked,
    /<option [^>]*value="overall"[^>]*>Overall score<\/option>/
  )
  assert.match(locked, /<select [^>]*id="opal-budget"/)
  assert.match(
    locked,
    /<option [^>]*value="50"[^>]*selected=""[^>]*>50<\/option>/
  )
  assert.doesNotMatch(locked, /geometric mean of the eight/)

  const overall = renderLeaderboard()
  assert.match(overall, /<option [^>]*selected=""[^>]*>Overall score<\/option>/)
  assert.doesNotMatch(overall, /id="opal-(budget|split)"/)
  assert.match(overall, /geometric mean of the eight MSE \/ MID ratios/)
  assert.match(overall, /\/blob\/v1\.3\.0\/tools\/external_report\.py"/)
  assert.match(overall, /123\.215<\/td>.*0\.589<\/td>.*1\.119<\/td>/)
  assert.equal(data.overall.length, 24)
  assert.deepEqual(data.overall[0], ["1", "ADD", "123.215", "0.589", "1.119"])
  assert.deepEqual(data.overall.at(-1), [
    "24",
    "GEARS-fitness",
    "66.982",
    "1.596",
    "1.396",
  ])
})

test("the overall table renders shared ranks as supplied", () => {
  const markup = renderLeaderboard("overall", [
    ["1", "First method", "123.215", "0.589", "1.119"],
    ["1", "Second method", "123.215", "0.590", "1.118"],
    ["3", "Third method", "122.780", "0.598", "1.110"],
  ])
  assert.deepEqual(
    [
      ...markup.matchAll(
        /<td [^>]*>(\d+)<\/td><th [^>]*scope="row"[^>]*>([^<]+ method)<\/th>/g
      ),
    ].map(([, rank, method]) => [rank, method]),
    [
      ["1", "First method"],
      ["1", "Second method"],
      ["3", "Third method"],
    ]
  )
})

test("historical, restricted, and supplemental views retain their published scope", () => {
  assert.equal(
    track("pilot-dev").group,
    "Historical (not the official ranking)"
  )
  assert.equal(track("historical-test").group, track("pilot-dev").group)
  assert.deepEqual(track("restricted-han17").noise, {
    coveredUnits: 0,
    units: 1,
    ratio: null,
  })
  assert.equal(track("restricted-abbvie25").label, "ABBVIE25 · Exploratory")
  assert.equal(track("restricted-parpi25").label, "PARPI25 · Pending")
  assert.deepEqual(track("restricted-parpi25").budgets, [])
  const heldOut = data.publishedSupplemental["held-out-genes"]
  const strongNegative = data.publishedSupplemental["strong-negative"]
  assert.equal(heldOut.k, 20)
  assert.equal(strongNegative.k, 20)
  assert.deepEqual(
    heldOut.rows.filter(([, rank]) => rank === "9"),
    [
      ["FS_LIN5_lam", "9", "0.584", "13"],
      ["MID", "9", "0.584", "13"],
      ["Opal-v1-API-K562", "9", "0.584", "13"],
    ]
  )
  assert.deepEqual(strongNegative.rows[0], [
    "GEARS-fitness",
    "1",
    "0.735",
    "17",
  ])
})

test("registered locked test preserves published ties and calibrated ranks", () => {
  const zero = budget("registered-test", 0)
  assert.deepEqual(
    zero.rows.slice(0, 3).map((row) => row.slice(0, 4)),
    [
      ["MID", "Frozen", "1", "1.000"],
      ["NetProp", "Frozen", "1", "1.000"],
      ["Opal-v1-API-K562", "Frozen", "3", "1.064"],
    ]
  )
  assert.deepEqual(zero.unavailable, ["FS_LIN5_lam"])

  const calibrated = budget("registered-test", 50)
  assert.deepEqual(calibrated.rows[0].slice(0, 4), [
    "ADD",
    "K-shot",
    "1",
    "0.445",
  ])
  assert.deepEqual(
    calibrated.rows.find(
      ([method, variant]) =>
        method === "Opal-v1-API-K562" && variant === "K-shot"
    ),
    [
      "Opal-v1-API-K562",
      "K-shot",
      "10",
      "0.493",
      "0.240–0.793",
      "Indistinguishable",
    ]
  )
})

test("holdouts preserve zero-shot fallback score and report no separated pairs", () => {
  const row = budget("registered-fresh", 0).rows.find(
    ([method]) => method === "Opal-v1-API-K562"
  )
  assert.deepEqual(row, [
    "Opal-v1-API-K562",
    "Frozen",
    "1",
    "1.000",
    "1.000–1.000",
    "Indistinguishable",
  ])
  for (const id of ["registered-test", "registered-fresh"]) {
    assert.ok(
      track(id).budgets.every(({ separatedPairs }) => separatedPairs === 0)
    )
  }
  assert.equal(budget("registered-dev", 50).separatedPairs, 381)
})

test("each cohort keeps its own budgets and the registered roster has a footprint per track", () => {
  for (const id of [
    "registered-dev",
    "registered-test",
    "registered-fresh",
    "pilot-dev",
  ]) {
    assert.deepEqual(
      track(id).budgets.map(({ k }) => k),
      [0, 5, 10, 20, 50]
    )
  }
  assert.deepEqual(
    track("historical-test").budgets.map(({ k }) => k),
    [0, 10, 20, 50]
  )
  assert.deepEqual(
    track("historical-fresh").budgets.map(({ k }) => k),
    [0, 5, 20]
  )
  const methods = data.roster.map(([method]) => method)
  assert.equal(new Set(methods).size, 24)
  assert.equal(data.registeredFootprints.length, 3)
  for (const { rows } of data.registeredFootprints) {
    assert.deepEqual(
      rows.map(([method]) => method),
      methods
    )
  }
})
