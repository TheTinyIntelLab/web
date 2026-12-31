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
const source = `${data.repo}/blob/${data.sha}`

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
      formulaUrl: `${source}/tools/external_report.py`,
      supplementalProtocolUrl: `${source}/leaderboard/supplemental-registration.json`,
    })
  )
}

test("the citation links to v2.1.0 and the scoring commands use the board snapshot", () => {
  assert.equal(data.release, "v2.1.0")
  assert.equal(data.sha, "e98b1b2f21b5d3a89084e381493da5914c29c16f")
  const citation = readFileSync(
    new URL("../public/opal-bench/CITATION.cff", import.meta.url),
    "utf8"
  )
  assert.match(citation, /^version: 2\.1\.0\r?$/m)
  assert.match(citation, /^license: Apache-2\.0\r?$/m)
  assert.ok(citation.includes(data.repo + "/releases/tag/v2.1.0"))
  for (const commands of [data.quickstart, data.replay]) {
    assert.ok(commands.startsWith(`git clone ${data.repo}.git\n`))
    assert.ok(commands.includes(`\ngit checkout --detach ${data.sha}\n`))
  }
  assert.match(data.replay, /python -m tools\.reproduce_external_report /)
})

test("the current standings match the renamed public boards", () => {
  assert.deepEqual(
    data.sealedBoards.map(({ path }) => path),
    [
      "tracks/combined_leaderboard.md",
      "tracks/growth/leaderboard.md",
      "tracks/norman-expression/leaderboard.md",
      "tracks/emeraldbay-chem/leaderboard.md",
    ]
  )
  const [combined, growth, norman, emeraldbay] = data.sealedBoards
  assert.deepEqual(combined.table.split("\n").slice(2), [
    "| 1 | Singles-ridge | 127.593 | 112.943 | 251.036 | 153.511 |",
    "| 2 | Opal v1 | 127.803 | 116.434 | 231.138 | 150.949 |",
  ])
  assert.match(growth.table, /\| 3 \| OPAL_V1_GROWTH \| 127\.803 \|/)
  assert.match(norman.table, /\| 1 \| OPAL_V1_KERNEL \| \*\*116\.434\*\* \|/)
  assert.match(
    emeraldbay.table,
    /\| 7 \| OPAL_V1_EMERALDBAY \| 231\.14 \| qualified \|/
  )
  assert.doesNotMatch(JSON.stringify(data), /opal[ _-]*v?2/i)
})

test("adapted Overall is the default and both Overall boards have no budget filter", () => {
  const locked = renderLeaderboard("registered-test")
  assert.match(
    locked,
    /<option [^>]*value="overall"[^>]*>Adapted Overall<\/option>/
  )
  assert.match(locked, /<select [^>]*id="opal-budget"/)
  assert.match(
    locked,
    /<option [^>]*value="50"[^>]*selected=""[^>]*>50<\/option>/
  )
  assert.doesNotMatch(locked, /geometric mean of the eight/)

  const overall = renderLeaderboard()
  assert.match(
    overall,
    /<option [^>]*selected=""[^>]*>Adapted Overall<\/option>/
  )
  assert.doesNotMatch(overall, /id="opal-(budget|split)"/)
  assert.match(overall, /geometric mean of the eight MSE \/ MID ratios/)
  assert.ok(overall.includes(`${source}/tools/external_report.py"`))
  assert.match(
    overall,
    /126\.757<\/td>.*0\.556<\/td>.*1\.119<\/td>.*350\.35<\/td>.*9\.66<\/td>/
  )
  assert.doesNotMatch(overall, /123\.215/)
  assert.equal(data.overall.length, 26)
  assert.deepEqual(data.overall[0], ["1", "ADD", "126.757", "0.556", "1.119"])
  assert.equal(
    data.overall.find(([, method]) => method === "SCimilarity-ridge")[0],
    "19"
  )

  const zeroShot = renderLeaderboard("zero-shot")
  assert.match(
    zeroShot,
    /<option [^>]*selected=""[^>]*>Zero-shot Overall<\/option>/
  )
  assert.doesNotMatch(zeroShot, /id="opal-(budget|split)"/)
  assert.deepEqual(
    data.zeroShot.slice(0, 2).map((row) => row.slice(0, 3)),
    [
      ["1", "NetProp", "100.000"],
      ["1", "MID", "100.000"],
    ]
  )
  assert.equal(
    data.zeroShot.find(([, method]) => method === "SCimilarity-ridge")[0],
    "11"
  )
})

test("joint boards show post-hoc entries alongside the published registered scores", () => {
  const { overall, zeroShot, excluded } = data.frontier
  assert.equal(overall.length, 33)
  assert.equal(zeroShot.length, 32)
  assert.deepEqual(overall[1], [
    "2",
    "TL-iGeneCombo",
    "Post-hoc",
    "126.329",
    "0.562",
    "1.114",
    "—",
  ])
  assert.deepEqual(zeroShot[0], [
    "1",
    "TL-iGeneCombo",
    "Post-hoc",
    "101.986",
    "1.056",
    "0.910",
  ])
  assert.deepEqual(
    zeroShot.slice(1, 3).map(([rank]) => rank),
    ["2", "2"]
  )
  for (const [rank, method, score, locked, shen] of data.overall) {
    assert.deepEqual(overall.find((row) => row[1] === method).slice(2), [
      "Registered",
      score,
      locked,
      shen,
      rank,
    ])
  }
  assert.deepEqual(Object.keys(excluded), ["scELMo-ridge", "State-SE-ridge"])
  const joint = renderLeaderboard("joint-overall")
  assert.match(
    joint,
    /<option [^>]*selected=""[^>]*>Joint Adapted Overall<\/option>/
  )
  assert.match(joint, /Registered-board rank/)
  assert.match(joint, /TL-iGeneCombo.*Post-hoc.*126\.329/)
  assert.doesNotMatch(joint, /id="opal-budget"|Peak RAM/)
  const zero = renderLeaderboard("joint-zero-shot")
  assert.match(zero, /geometric mean of the two MSE \/ MID ratios/)
  assert.match(zero, /TL-iGeneCombo.*Post-hoc.*101\.986/)
  assert.doesNotMatch(zero, /Registered-board rank/)
})

test("the frontier tracks show all three cohorts and their own footprints", () => {
  for (const split of ["dev", "test", "fresh"]) {
    const id = `frontier-${split}`
    assert.deepEqual(
      track(id).budgets.map(({ k }) => k),
      [0, 5, 10, 20, 50]
    )
    assert.ok(track(id).budgets.every(({ rows }) => rows.length === 7))
    assert.equal(data.frontier.profiles[id].length, 7)
  }
  assert.deepEqual(budget("frontier-dev", 50).rows[0].slice(0, 3), [
    "TL-iGeneCombo",
    "1",
    "0.445",
  ])
  assert.deepEqual(data.frontier.profiles["frontier-dev"][0].slice(0, 5), [
    "ParalogMap-RF",
    "0",
    "10,614",
    "6",
    "448.64",
  ])
  const locked = renderLeaderboard("frontier-test")
  assert.match(locked, /Post-hoc entries · Locked test · k = 50/)
  assert.match(locked, /Joint point rank/)
  assert.match(locked, /Selected development config/)
  assert.match(locked, /Python 3\.13\.5/)
})

test("CellGemma keeps its published ranks, method ID, and display label", () => {
  const method = "CellGemma-A-token"
  const label = /CellGemma-A-token \(embedding baseline\)/
  assert.equal(data.zeroShot.length, 25)
  assert.deepEqual(
    data.zeroShot.find((row) => row[1] === method),
    ["12", method, "76.581", "1.639", "1.040"]
  )
  assert.deepEqual(
    data.overall.find((row) => row[1] === method),
    ["21", method, "104.281", "0.797", "1.154"]
  )
  assert.deepEqual(data.overallFootprints[method], ["652.75", "17.33"])
  assert.match(renderLeaderboard("overall"), label)
  assert.match(renderLeaderboard("zero-shot"), label)
  assert.match(renderLeaderboard("registered-test"), label)
  assert.match(renderLeaderboard("zero-registered-test"), label)
})

test("the overall table renders shared ranks as supplied", () => {
  const markup = renderLeaderboard("overall", [
    ["1", "First method", "123.456", "0.589", "1.119"],
    ["1", "Second method", "123.456", "0.590", "1.118"],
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
  assert.equal(track("restricted-parpi25").label, "PARPI25 · Unscored")
  assert.deepEqual(track("restricted-parpi25").budgets, [])
  assert.equal(data.unscored.PARPI25, "Source and licence unverified")
  assert.deepEqual(Object.keys(data.unscored), ["PARPI25"])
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
      ["Opal-v1-API-K562", "Frozen", "3", "1.065"],
    ]
  )
  assert.deepEqual(zero.unavailable, ["FS_LIN5_lam"])

  const calibrated = budget("registered-test", 50)
  assert.deepEqual(calibrated.rows[0].slice(0, 3), ["ADD", "1", "0.435"])
  const adapted = renderLeaderboard("registered-test")
  assert.doesNotMatch(adapted, /<option [^>]*value="0"/)
  const frozen = renderLeaderboard("zero-registered-test")
  assert.doesNotMatch(frozen, /id="opal-budget"/)
  assert.match(frozen, /Locked test · k = 0/)
})

test("track rows expose the published Holm p-value and replay footprint", () => {
  const row = budget("registered-fresh", 0).rows.find(
    ([method]) => method === "Opal-v1-API-K562"
  )
  assert.deepEqual(row.slice(0, 6), [
    "Opal-v1-API-K562",
    "Frozen",
    "1",
    "1.000",
    "1.000–1.000",
    "1",
  ])
  assert.deepEqual(budget("registered-test", 50).rows[0].slice(-2), [
    "350.35",
    "8.28",
  ])
  assert.equal(
    budget("registered-dev", 5).rows.find(
      ([method]) => method === "SCimilarity-ridge"
    )[4],
    "0.0096130371"
  )
  assert.match(
    renderLeaderboard("technology-test-paired-cas9"),
    /Locked test · paired Cas9/
  )
  assert.match(
    renderLeaderboard("stratum-fresh-unknown"),
    /Retrospective SHEN26 · unknown/
  )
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
  assert.equal(new Set(methods).size, 26)
  assert.equal(data.registeredFootprints.length, 3)
  for (const { rows } of data.registeredFootprints) {
    assert.deepEqual(
      rows.map(([method]) => method),
      methods
    )
  }
})
