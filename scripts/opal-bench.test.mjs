import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

const data = JSON.parse(
  readFileSync(
    new URL("../src/content/opal-bench.json", import.meta.url),
    "utf8"
  )
)
const track = (id) => data.tracks.find((track) => track.id === id)
const budget = (id, k) => track(id).budgets.find((budget) => budget.k === k)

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
