"""Render the Opal-Bench social cards from the tagged benchmark sources."""
import argparse
import json
from pathlib import Path
import re
from urllib.request import urlopen

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.font_manager import FontProperties
from matplotlib.lines import Line2D
from PIL import Image, ImageChops

OUT = Path(__file__).resolve().parent
SOURCE = "https://raw.githubusercontent.com/TheTinyIntelLab/opal-bench/v1.1.0/"
BG, INK, MUTED, GREEN, RUST, RULE = "#FCFBF7", "#182625", "#586561", "#315E55", "#B04E35", "#DDDCD5"

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--fonts", type=Path, default=OUT.parents[2] / "opal/release-social/fonts")
fonts = parser.parse_args().fonts
HEADING = FontProperties(fname=fonts / "InterTight-Semibold.ttf")
BODY = FontProperties(fname=fonts / "Newsreader-Regular.ttf")


def fetch(path):
    with urlopen(SOURCE + path, timeout=30) as response:
        return response.read().decode("utf-8-sig")


def copy(fig, x, y, value, *, size=26, heading=False, color=INK, **kwargs):
    fig.text(x, y, value, va="top", fontproperties=HEADING if heading else BODY,
             fontsize=size, color=color, linespacing=1.2, **kwargs)


def rule(fig, x1, y1, x2, y2):
    fig.add_artist(Line2D([x1, x2], [y1, y2], transform=fig.transFigure, color=RULE, lw=1))


def canvas(title, subtitle):
    fig = plt.figure(figsize=(16, 9), dpi=120, facecolor=BG)
    copy(fig, .055, .876, title, size=43, heading=True)
    copy(fig, .055, .779, subtitle, size=25, color=MUTED)
    rule(fig, .055, .711, .945, .711)
    rule(fig, .648, .667, .648, .146)
    return fig


def save(fig, name):
    fig.canvas.draw()
    renderer = fig.canvas.get_renderer()
    for label in fig.texts:
        box = label.get_window_extent(renderer)
        assert box.xmin >= 0 and box.xmax < fig.bbox.width, (name, label.get_text())
        assert box.ymin >= 0 and box.ymax < fig.bbox.height, (name, label.get_text())
    artwork = Image.frombuffer("RGBA", fig.canvas.get_width_height(), fig.canvas.buffer_rgba()).convert("RGB")
    background = Image.new("RGB", artwork.size, BG)
    bounds = ImageChops.difference(artwork, background).getbbox()
    assert bounds and all(edge > 0 for edge in bounds)
    content = artwork.crop(bounds)
    offset = ((background.width - content.width) // 2, (background.height - content.height) // 2)
    background.paste(content, offset)
    background.save(OUT / f"{name}.png")
    plt.close(fig)


def rows(fig, entries):
    for index, (title, detail) in enumerate(entries):
        y = .658 - index * .166
        copy(fig, .055, y, title, size=26, heading=True)
        copy(fig, .055, y - .057, detail, size=23, color=MUTED)
        if index < len(entries) - 1:
            rule(fig, .055, y - .137, .616, y - .137)


def sidebar(fig, title, body, note=""):
    copy(fig, .679, .662, title, size=31, heading=True, color=GREEN)
    copy(fig, .679, .500, body, size=24)
    copy(fig, .679, .278, note, size=21, color=MUTED)


def bars(fig, names, values, colors, xmax, ticks, formatter, reference=None):
    ax = fig.add_axes([.215, .193, .392, .462], facecolor=BG)
    ax.barh(range(len(names)), values, height=.53, color=colors)
    ax.set_yticks(range(len(names)), names)
    ax.invert_yaxis()
    ax.set_xlim(0, xmax)
    ax.set_xticks(ticks, [formatter(tick) for tick in ticks])
    ax.set_axisbelow(True)
    ax.grid(axis="x", color=RULE, lw=.8)
    ax.tick_params(length=0, pad=9)
    for spine in ax.spines.values():
        spine.set_visible(False)
    for label in ax.get_yticklabels() + ax.get_xticklabels():
        label.set_fontproperties(BODY)
        label.set_fontsize(19)
        label.set_color(INK)
    if reference is not None:
        ax.axvline(reference, color=GREEN, ls="--", lw=1)
    for index, value in enumerate(values):
        ax.text(value + xmax * .022, index, formatter(value), va="center",
                fontproperties=BODY, fontsize=19, color=INK)


evidence = json.loads(fetch("images/figure_data.json"))
leaderboard = fetch("leaderboard/LEADERBOARD.md")
readme = fetch("README.md")

fig = canvas("What does the model get to see?", "Predict CRISPR gene-pair growth in a held-out lab.")
rows(fig, [
    ("Train on allowed labs", "The test lab is held out from training."),
    ("Give every method the same inputs", "Single-gene growth and the same k measured pairs."),
    ("Score the remaining pairs", "The scorer keeps the other pair outcomes hidden."),
])
sidebar(fig, "0, 5, 10, 20 or 50",
        "Measured pairs per target lab.\nAvailable budgets vary\nby track.",
        "The main score compares mean\nsquared error with MID.")
save(fig, "benchmark-overview")

zero = sorted((row for row in evidence["ratios"] if row["split"] == "test" and row["k"] == 0
               and row["model"] not in {"ADD", "MIN"}), key=lambda row: row["ratio"])
assert zero[0]["model"] == "MID" and all(row["ratio"] > 1 for row in zero[1:])
fig = canvas("MID leads at zero measured pairs", "Historical locked test  /  MSE relative to MID  /  Lower is better")
bars(fig, [row["model"].removeprefix("EMB_") for row in zero], [row["ratio"] for row in zero],
     [GREEN] + [RUST] * (len(zero) - 1), 2.42, [0, .5, 1, 1.5, 2], lambda n: f"{n:.2f}", 1)
sidebar(fig, f"0 of {len(zero) - 1} beat MID",
        "Every tested learner had\nhigher aggregate error\nthan MID.",
        "MID averages the ADD\nand MIN baselines.")
save(fig, "zero-pair-results")

locked = leaderboard.split("### Locked test:", 1)[1].split("#### k = 20", 1)[1].split("#### k = 50", 1)[0]
ranked = []
for line in locked.splitlines():
    cells = [cell.strip() for cell in line.strip("|").split("|")]
    if len(cells) != 5 or not re.fullmatch(r"\d+\.\d+", cells[1]):
        continue
    ranked.append((cells[0].split()[0], float(cells[1]), cells[2]))
table = ranked[:6] + [row for row in ranked if row[0] == "MID"]
assert len(table) == 7 and table[-1][0] == "MID"
fig = canvas("The locked test at 20 pairs", "Historical results  /  Four labs and 31 cell lines  /  Selected methods")
for x, label in zip((.055, .305, .462), ("Method", "MSE / MID", "Rank [95% CI]")):
    copy(fig, x, .668, label, size=20, heading=True, color=GREEN)
for index, (name, value, rank) in enumerate(table):
    y = .603 - index * .066
    rule(fig, .055, y + .021, .615, y + .021)
    for x, label in zip((.055, .305, .462), (name, f"{value:.3f}", rank)):
        copy(fig, x, y, label, size=22)
sidebar(fig, "Read the intervals",
        "NET_ATT and the\nsingles-only ridge overlap\nat rank 4.",
        "The table reports bootstrap\nintervals for rank.")
save(fig, "leaderboard")

ridge = {row["split"]: row["ratio"] for row in evidence["budget_figure_ratios"]
         if row["model"] == "FS_LIN5_lam" and row["k"] == 20}
fig = canvas("The ridge result changed on SHEN26", "Singles-only ridge at 20 measured pairs  /  Shipped data only")
bars(fig, ["Locked test", "Fresh SHEN26"], [ridge["test"], ridge["fresh"]], [GREEN, RUST],
     1.27, [0, .25, .5, .75, 1], lambda n: f"{n:.3f}", 1)
sidebar(fig, f"{ridge['fresh']:.3f} on SHEN26",
        "The ridge beat MID on\nthe shipped locked test.\nOn SHEN26 it had higher error.",
        "MSE / MID  /  Lower is better")
save(fig, "fresh-screen")

fig = canvas("What else does the benchmark measure?", "Use the supplemental scores alongside average prediction error.")
rows(fig, [
    ("Unseen genes", "How well does a method predict pairs with unseen genes?"),
    ("Top-5% hits", "Does it put strong synergy and buffering hits near the top?"),
    ("90% prediction intervals", "How often do the intervals cover the measured values?"),
])
sidebar(fig, "Cost to run",
        "The leaderboard also lists\nparameter counts, peak RAM\nand CPU time.",
        "CPU time and peak RAM include\nscorer overhead.")
save(fig, "supplemental-metrics")

labs = evidence["shipped_pairs_by_lab"]
public_pairs = sum(labs.values())
assert f"{public_pairs:,}" in readme
largest = sorted(labs.items(), key=lambda item: item[1], reverse=True)[:5]
fig = canvas("The public data spans 17 labs", "Pair counts for the five largest labs in the public checkout.")
bars(fig, [name for name, _ in largest], [count for _, count in largest], [GREEN] * len(largest),
     181000, [0, 50000, 100000, 150000], lambda n: f"{n:,.0f}")
sidebar(fig, f"{public_pairs:,} pairs",
        "The public checkout includes\nBURGOLD25 as the locked test.\nSHEN26 adds a fresh track.",
        "Each source keeps its own licence.")
save(fig, "dataset-coverage")
print("Rendered six 1920 x 1080 PNGs.")
