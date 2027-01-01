import type { Metadata } from "next"
import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowDown01Icon, ArrowUpRight01Icon } from "@hugeicons/core-free-icons"
import { ArticleBody } from "@/components/article-body"
import {
  OpalLeaderboard,
  type OpalFrontier,
} from "@/components/opal-leaderboard"
import data from "@/src/content/opal-bench.json"

const description =
  "Compare sealed benchmark results for CRISPR pair growth, paired-perturbation gene expression, and drug combinations."
export const metadata: Metadata = {
  title: "Opal-Bench",
  description,
  alternates: { canonical: "/opal-bench" },
}

export default function OpalBench() {
  const sourceRef = data.sha ?? "main"
  const source = `${data.repo}/blob/${sourceRef}`
  const leaderboard = `${source}/leaderboard/LEADERBOARD.md`
  const frontier = data.frontier as OpalFrontier | null

  return (
    <article className="mx-auto w-[calc(100%-40px)] max-w-[660px] text-[17px] leading-relaxed sm:w-[calc(100%-48px)] sm:text-lg">
      <header className="pt-13 pb-12 sm:pt-22 sm:pb-16">
        <h1 className="text-[clamp(2.2rem,5vw,3rem)] leading-[1.15] font-normal tracking-[-0.06em]">
          Opal-Bench
        </h1>
        <p className="mt-5 text-lg leading-relaxed">{data.tagline}</p>
        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 font-heading text-sm">
          <a
            href={data.repo}
            className="inline-flex items-center gap-1 underline"
          >
            Code on GitHub{" "}
            <HugeiconsIcon
              icon={ArrowUpRight01Icon}
              size={16}
              strokeWidth={1.5}
              aria-hidden="true"
            />
          </a>
          <a
            href="https://huggingface.co/datasets/TheTinyIntelLab/opal-bench"
            className="inline-flex items-center gap-1 underline"
          >
            Get the dataset{" "}
            <HugeiconsIcon
              icon={ArrowUpRight01Icon}
              size={16}
              strokeWidth={1.5}
              aria-hidden="true"
            />
          </a>
          <a
            href="#leaderboard"
            className="inline-flex items-center gap-1 underline"
          >
            Leaderboard{" "}
            <HugeiconsIcon
              icon={ArrowDown01Icon}
              size={16}
              strokeWidth={1.5}
              aria-hidden="true"
            />
          </a>
        </div>
        <p className="mt-5 font-heading text-xs text-muted-foreground">
          {data.release && (
            <a
              href={`${data.repo}/releases/tag/${data.release}`}
              className="underline"
            >
              Release {data.release}
            </a>
          )}
          {data.release && " · "}
          {data.sha ? (
            <a href={`${data.repo}/commit/${data.sha}`} className="underline">
              Source commit {sourceRef.slice(0, 7)}
            </a>
          ) : (
            "Local working-tree snapshot"
          )}
        </p>
      </header>
      <nav
        aria-label="On this page"
        className="mt-8 flex flex-wrap gap-x-5 gap-y-3 border-y py-5 text-xs text-muted-foreground"
      >
        <a
          href="#leaderboard"
          className="hover:text-foreground hover:underline"
        >
          Leaderboard
        </a>
        <a
          href="#growth-legacy"
          className="hover:text-foreground hover:underline"
        >
          growth-legacy
        </a>
        <a href="#run" className="hover:text-foreground hover:underline">
          Run it locally
        </a>
        <a href="#submit" className="hover:text-foreground hover:underline">
          Submit a method
        </a>
        <a href="#data" className="hover:text-foreground hover:underline">
          Data and citation
        </a>
      </nav>
      <section id="leaderboard" className="mt-10 scroll-mt-8">
        <h2 className="mb-5 text-[22px] leading-snug">Leaderboard</h2>
        {data.sealedBoards.length > 0 && (
          <>
            <p>
              The three standalone boards are the primary results. The
              retrospective combined score summarizes performance across their
              different protocols. To qualify for the combined ranking, an
              entrant must beat ZERO on EmeraldBay and have positive zero-shot
              Pearson delta correlation on Track A.
            </p>
            <p className="mt-4">
              On growth, entrants refit from scratch on a lab-, gene-, and
              pair-disjoint split. The held-out screens had been used during
              architecture design. See the{" "}
              <a
                href={`${source}/tracks/TRACK_RENAME.md`}
                className="underline"
              >
                growth track rename
              </a>{" "}
              for how the current and historical boards are labeled.
            </p>
            {data.sealedBoards.map(({ id, path, table }) => (
              <section key={id} id={id} className="mt-8 scroll-mt-8">
                <h3 className="mb-3 text-lg">
                  {id === "combined" ? "Combined score" : id}
                </h3>
                <ArticleBody body={table} />
                <a
                  href={`${source}/${path}`}
                  className="mt-3 inline-block font-heading text-sm underline"
                >
                  Full {id} leaderboard
                </a>
              </section>
            ))}
          </>
        )}
      </section>
      <section id="growth-legacy" className="mt-12 scroll-mt-8">
        <h2 className="mb-5 text-[22px] leading-snug">growth-legacy</h2>
        <p className="mb-4">
          The retired growth track preserves the registered and post-hoc results
          on the locked test and SHEN26 for historical comparison.{" "}
          <a href={`${leaderboard}#leaderboard-views`} className="underline">
            Full growth-legacy leaderboard
          </a>
        </p>
        <p>
          The registered round compares {data.roster.length} scored methods on
          17 rebuilt development labs, a four-lab locked test, and retrospective
          SHEN26. The zero-shot board uses no measured pairs for calibration.
          The adapted board uses budgets of 5, 10, 20, and 50 pairs.
        </p>
        {frontier && (
          <div className="mt-5 border-l pl-4">
            <h3 className="text-lg">Post-hoc frontier round</h3>
            <p className="mt-2">
              The joint standings add{" "}
              {frontier.overall.filter((row) => row[2] === "Post-hoc").length}{" "}
              CPU adapters evaluated after the registered round. Choose Joint
              Adapted Overall or Joint Zero-shot Overall to compare all entries,
              or select a post-hoc track to see each adapter&apos;s score and
              joint rank by budget.
            </p>
            <details className="mt-3">
              <summary className="cursor-pointer font-heading text-sm">
                Post-hoc scoring and disclosures
              </summary>
              <p className="mt-3">
                The authors had already seen the locked results when they chose
                the adapter families. They selected configurations on
                leave-one-lab-out development and scored each holdout once.
                Receipt timestamps place scoring at {frontier.scoringWindow}.
                The round was registered at{" "}
                <time dateTime={frontier.registeredAt}>
                  {new Intl.DateTimeFormat("en-GB", {
                    timeStyle: "medium",
                    timeZone: "Asia/Kolkata",
                  }).format(new Date(frontier.registeredAt))}{" "}
                  IST
                </time>{" "}
                that day, after scoring finished.
              </p>
              <p className="mt-3">
                The scoring host used an unhashed copy of the adapters and the
                receipts have no per-run input fingerprints. Each receipt
                matches the registered MID baseline for every unit, draw, and
                budget.{" "}
                {frontier.significantPairs.length === 0
                  ? "No joint pairwise comparison involving a post-hoc entry reached Holm-adjusted significance on either holdout at any budget."
                  : "The published round lists the Holm-significant holdout comparisons involving post-hoc entries."}
              </p>
              <ul className="mt-3 list-disc pl-5 text-base">
                {Object.entries(frontier.excluded).map(([method, reason]) => (
                  <li key={method}>
                    {method} was excluded ({reason}).
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 font-heading text-sm">
                <a
                  href={`${leaderboard}#post-hoc-frontier-round`}
                  className="underline"
                >
                  Published frontier round
                </a>
                <a
                  href={`${source}/PREREG_EXTERNAL.sha256.json`}
                  className="underline"
                >
                  Registration and checksums
                </a>
              </div>
            </details>
          </div>
        )}
        {data.overall.some(([, method]) => method === "CellGemma-A-token") && (
          <p className="mt-4">
            CellGemma-A-token (embedding baseline) uses frozen CellGemma
            gene-token embeddings and a fitted growth head. The
            predicted-response route was withdrawn before holdout scoring. Its
            ranks are descriptive. No holdout comparison against the
            corresponding MID baseline reached Holm-adjusted significance.{" "}
            <a
              href={`${leaderboard}#cellgemma-evaluation`}
              className="underline"
            >
              CellGemma evaluation and GPU precompute costs
            </a>
          </p>
        )}
        {data.erratum && (
          <div className="mt-5 border-l pl-4">
            <h3 className="text-lg">BURGOLD25 erratum</h3>
            <p className="mt-2">
              The 28 November locked test used three Cas9-negative HT-29
              parental endpoints. The 2 December replay uses the Cas9-positive
              endpoints and preserves all {data.erratum.pairs} pair keys.
              Against the historical table, Pearson correlations are{" "}
              {data.erratum.pairCorrelation} for pair growth and{" "}
              {data.erratum.singleCorrelation} for {data.erratum.singles}{" "}
              single-gene growth effects. The BURGOLD25 replicate MSE / MID
              ratio fell from 0.057 to {data.erratum.noiseRatio}.
            </p>
            <p className="mt-3">
              The correction updates locked-test scores and both Overall
              rankings. The shipped historical scorer still uses the original
              fixture.{" "}
              <a href={leaderboard} className="underline">
                Published erratum
              </a>
            </p>
          </div>
        )}
        <details className="mt-5 border-y py-3">
          <summary className="cursor-pointer font-heading text-sm">
            Registered cohorts, scoring, and disclosures
          </summary>
          <p className="mt-4">
            The locked test has 31 units, and retrospective SHEN26 has two units
            from one lab. All four locked-test labs and SHEN26 are Cas9 knockout
            screens, including paired Cas9. The technology tables also cover the
            other technologies represented in development. Variance strata use
            independently rebuilt development lines and exclude the target lab
            for development folds. Pairs with fewer than two reference lines are
            in the unknown stratum.
          </p>
          <p className="mt-4">
            Restricted labs have aggregate results. ABBVIE25 is exploratory and
            uses published abundances because the original integer construct
            counts could not be verified.
          </p>
          <p className="mt-4">
            The per-budget tables compare each method&apos;s mean squared error
            with MID, a fixed baseline built from single-gene scores. Lower
            ratios are better, and each lab gets equal weight. Frozen variants
            skip target calibration. K-shot variants calibrate on the assigned
            pairs, and the scorer evaluates them on the remaining pairs.
          </p>
          <p className="mt-4">
            The Tiny Intelligence Lab built both Opal and the benchmark and had
            already seen all the public tracks. Each registered holdout had one
            retrospective attempt. After the BURGOLD25 erratum, we replayed the
            locked test on 2 December under a preregistered correction, with
            development configs frozen. The separate{" "}
            <a href={`${source}/PROSPECTIVE.md`} className="underline">
              prospective protocol
            </a>{" "}
            uses an independent custodian and requires entries to freeze before
            the pair outcomes become public.
          </p>
        </details>
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 font-heading text-sm">
          <a
            href={`${leaderboard}#registered-external-comparison`}
            className="underline"
          >
            Scoring details
          </a>
          <a
            href={`${source}/leaderboard/external-results.json`}
            className="underline"
          >
            Full pairwise comparisons
          </a>
          <a
            href={`${leaderboard}#rank-agreement-across-tracks`}
            className="underline"
          >
            Cross-track rank agreement
          </a>
          <a
            href={`${data.repo}/tree/${sourceRef}/src/external`}
            className="underline"
          >
            Model cards
          </a>
          <a
            href={`${source}/leaderboard/external-audit.json`}
            className="underline"
          >
            Cohort and noise audit
          </a>
        </div>
        {Object.entries(data.unscored).length > 0 && (
          <ul className="mt-5 list-disc pl-5 text-base">
            {Object.entries(data.unscored).map(([entry, reason]) => (
              <li key={entry}>
                {entry} is unscored. {reason}.
              </li>
            ))}
          </ul>
        )}
        <OpalLeaderboard
          tracks={data.tracks}
          overall={data.overall}
          zeroShot={data.zeroShot}
          frontier={frontier}
          overallFootprints={data.overallFootprints}
          formulaUrl={`${source}/tools/external_report.py`}
          footprint={data.footprint}
          roster={data.roster}
          registeredFootprints={data.registeredFootprints}
          supplemental={data.supplemental}
          publishedSupplemental={data.publishedSupplemental}
          supplementalProtocolUrl={`${source}/leaderboard/supplemental-registration.json`}
          prospectiveProtocol={
            data.prospective ? (
              <ArticleBody body={data.prospective} />
            ) : undefined
          }
        />
      </section>
      <section id="run" className="mt-12 scroll-mt-8">
        <h2 className="mb-5 text-[22px] leading-snug">Run it locally</h2>
        <p className="mb-6">
          Use Python 3.14.0 to match the published environment. See the{" "}
          <a href={`${source}/README.md#install`} className="underline">
            setup instructions
          </a>{" "}
          for the full command list.
        </p>
        {!data.sha && (
          <p className="mb-6">
            Run both examples from the root of your Opal-Bench checkout.
          </p>
        )}
        <h3 className="mb-2 text-lg">
          Run the shipped growth-legacy baselines
        </h3>
        <p className="mb-4">
          These commands score the shipped historical inputs on a CPU.
        </p>
        <ArticleBody body={`\`\`\`bash\n${data.quickstart}\n\`\`\``} />
        <h3 className="mt-6 mb-2 text-lg">Replay growth-legacy results</h3>
        <p className="mb-4">
          The replay regenerates the registered{frontier && " and post-hoc"}{" "}
          standings and results JSON from bundled aggregate error receipts.
        </p>
        <ArticleBody body={`\`\`\`bash\n${data.replay}\n\`\`\``} />
      </section>
      <section id="submit" className="mt-12 scroll-mt-8">
        <h2 className="mb-5 text-[22px] leading-snug">Benchmark your method</h2>
        <p className="mb-6">
          Expose a factory that takes authorized training pairs and returns a
          predictor. Use the supplied singles and pair IDs, the assigned k
          labeled calibration pairs, and disclosed public annotations,
          embeddings, or networks. Evaluation outcomes stay with the scorer.
          Return a finite prediction per evaluation row or skip an unsupported
          budget.
        </p>
        <p className="mb-4">Try your adapter on the shipped inputs.</p>
        <ArticleBody body={`\`\`\`bash\n${data.submission}\n\`\`\``} />
        <p className="mt-6">
          Tune only with leave-one-lab-out evaluation on development. Keep the
          published splits, seeds, draws, budgets, and metric. Record the
          development trials under the published resource limits. Freeze the
          adapter, weights, and dependencies before the one-time locked
          evaluation and run it offline.
        </p>
        <p className="mt-4">
          Submit reproducible adapter code, dependency and asset checksums,
          seeds, development trials, code and asset licenses, and footprint
          measurements. Disclose prior screen access and any known or unknown
          pretraining overlap.{" "}
          <a href={`${source}/README.md#submit-a-method`} className="underline">
            Submission instructions
          </a>
          {" · "}
          <a href={`${source}/PREREG_EXTERNAL.md`} className="underline">
            Registered protocol
          </a>
        </p>
      </section>
      <section id="data" className="mt-12 scroll-mt-8">
        <h2 className="mb-5 text-[22px] leading-snug">Data and citation</h2>
        <p>
          The{" "}
          <a href={`${source}/DATASET_CARD.md`} className="underline">
            dataset card
          </a>{" "}
          describes the historical growth data and its limits. The growth scorer
          is licensed under{" "}
          <a href={`${source}/LICENSE`} className="underline">
            Apache License 2.0
          </a>
          . The{" "}
          <a href={`${source}/tracks/README.md`} className="underline">
            track index
          </a>{" "}
          documents scoring and licensing for the standalone tracks. Historical
          growth data retain their{" "}
          <a href={`${source}/DATA_LICENSES.md`} className="underline">
            per-source terms
          </a>
          . The{" "}
          <a
            href={`${source}/leaderboard/external-receipts.zip`}
            className="underline"
          >
            receipt archive
          </a>{" "}
          records the amendments, attempts, and aggregate errors used to replay
          the tables.
        </p>
        <p className="mt-6">
          <a href="/opal-bench/CITATION.cff" download className="underline">
            Cite Opal-Bench
          </a>{" "}
          and the original data sources you use.
        </p>
      </section>
    </article>
  )
}
