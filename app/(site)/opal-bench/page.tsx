import type { Metadata } from "next"
import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowDown01Icon, ArrowUpRight01Icon } from "@hugeicons/core-free-icons"
import { ArticleBody } from "@/components/article-body"
import { OpalLeaderboard } from "@/components/opal-leaderboard"
import data from "@/src/content/opal-bench.json"

const description =
  "Compare methods for held-out-lab CRISPR pair growth prediction, replay the published tables, or submit a method."
export const metadata: Metadata = {
  title: "Opal-Bench",
  description,
  alternates: { canonical: "/opal-bench" },
}

export default function OpalBench() {
  const sourceRef = data.release ?? data.sha ?? "main"
  const source = `${data.repo}/blob/${sourceRef}`
  const leaderboard = `${source}/leaderboard/LEADERBOARD.md`

  return (
    <article className="mx-auto w-[calc(100%-40px)] max-w-[660px] text-[17px] leading-relaxed sm:w-[calc(100%-48px)] sm:text-lg">
      <header className="pt-13 pb-12 sm:pt-22 sm:pb-16">
        <h1 className="text-[clamp(2.2rem,5vw,3rem)] leading-[1.15] font-normal tracking-[-0.06em]">
          Opal-Bench
        </h1>
        <p className="mt-5 text-lg leading-relaxed">{data.tagline}</p>
        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 font-heading text-sm">
          <a
            href={`${data.repo}/tree/${sourceRef}`}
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
          {data.release && data.sha && data.scoredCommit ? (
            <>
              <a
                href={`${data.repo}/releases/tag/${data.release}`}
                className="underline"
              >
                Release {data.release} ({data.sha.slice(0, 7)})
              </a>
              {"; scored code "}
              <a
                href={`${data.repo}/commit/${data.scoredCommit}`}
                className="underline"
              >
                {data.scoredCommit}
              </a>
            </>
          ) : data.sha ? (
            <a href={`${data.repo}/commit/${data.sha}`} className="underline">
              Source commit {data.sha.slice(0, 7)}
            </a>
          ) : (
            "Local working-tree snapshot"
          )}
        </p>
      </header>
      <p>
        You get a new screen&apos;s single-gene scores and a few measured pairs,
        then predict the rest. Whole labs are held out of training. Every method
        gets the same calibration pairs, and those pairs are excluded from
        scoring.
      </p>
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
        <p>
          The registered round compares 24 methods on 17 rebuilt development
          labs, a four-lab locked test, and retrospective SHEN26. On each track,
          methods get 0, 5, 10, 20, or 50 measured pairs for calibration.
        </p>
        <details className="mt-5 border-y py-3">
          <summary className="cursor-pointer font-heading text-sm">
            Registered cohorts, scoring, and disclosures
          </summary>
          <p className="mt-4">
            The locked test has 31 units, and retrospective SHEN26 has two units
            from one lab. The team couldn&apos;t verify ABBVIE25&apos;s original
            counts, so it left that lab out of the registered round. The rebuild
            uses single-gene scores and controls to normalize the data. Genes,
            pairs, and cell lines can recur across labs.
          </p>
          <p className="mt-4">
            The per-budget tables compare each method&apos;s mean squared error
            with MID, a fixed baseline built from single-gene scores. Lower
            ratios are better, and each lab gets equal weight. Frozen variants
            skip target calibration. K-shot variants calibrate on the assigned
            pairs, and the scorer evaluates them on the remaining pairs. An
            &quot;Indistinguishable&quot; row means the Holm-adjusted paired lab
            test found no significant difference from the point leader.
          </p>
          <p className="mt-4">
            The Tiny Intelligence Lab built both Opal and the benchmark and had
            already seen all the public tracks. Each registered holdout had one
            retrospective attempt. The separate{" "}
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
        <OpalLeaderboard
          tracks={data.tracks}
          overall={data.overall}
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
          Clone Opal-Bench, check out the{" "}
          <a href={`${data.repo}/tree/${sourceRef}`} className="underline">
            published source revision
          </a>
          , and use Python 3.14.0 to match the published environment. See the{" "}
          <a href={`${source}/README.md#install`} className="underline">
            setup instructions
          </a>{" "}
          for the full command list.
        </p>
        <h3 className="mb-2 text-lg">Run the shipped historical baselines</h3>
        <p className="mb-4">
          These commands score the shipped historical inputs on a CPU.
        </p>
        <ArticleBody body={`\`\`\`bash\n${data.quickstart}\n\`\`\``} />
        <h3 className="mt-6 mb-2 text-lg">Replay the registered tables</h3>
        <p className="mb-4">
          The replay regenerates the published leaderboard and results JSON from
          bundled aggregate error receipts. You can run it with the public
          checkout.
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
          describes the public data and its limits. The code is MIT licensed and
          the data retain their{" "}
          <a href={`${source}/DATA_LICENSES.md`} className="underline">
            source licenses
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
