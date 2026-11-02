"""House style for the Elarus analysis notebooks: one look for every figure and table.

Colour has a job or it is not used. Marks are a neutral grey; the single accent (the site's
brick red) marks the one thing a reader should look at (a median, a fit line, a change);
diverging values use a blue <-> red pair around a grey midpoint. All text is horizontal: tick
labels at 0 degrees, the y-axis label laid flat above the axis.

    from report_style import apply_style, title, ylabel_top, log_price_axis, save, table

Figures carry their number in the title ("Figure 2.1  Listed price by segment"); the subtitle
holds n and reading notes. Tables carry the number in their caption.
"""
from __future__ import annotations

from html import escape
from pathlib import Path

import matplotlib as mpl
import matplotlib.pyplot as plt
import pandas as pd
from IPython.display import HTML, display
from matplotlib.colors import LinearSegmentedColormap
from matplotlib.ticker import FixedLocator, FuncFormatter, NullFormatter, NullLocator

# Colours (the ink, muted text, rule and accent tokens of the website, frontend/src/index.css)
INK = "#1C1B19"
MUTED = "#6B675E"
RULE = "#E2DED5"
MARK = "#8C877D"        # data marks with no special meaning
MARK_LIGHT = "#D9D5CC"  # box fills, de-emphasised marks
ACCENT = "#A63A1F"      # the one highlighted element per figure
BLUE, RED, MID = "#2a78d6", "#e34948", "#f0efec"
DIVERGING = LinearSegmentedColormap.from_list("elarus_div", [BLUE, MID, RED])
SEQUENTIAL = LinearSegmentedColormap.from_list("elarus_seq", [MID, "#104281"])   # counts, magnitude
# ordered classes (price tiers): one hue, light to dark; the lightest step still clears 2:1 on white
ORDINAL = ["#86b6ef", "#3987e5", "#1c5cab", "#0d366b"]
# value judgements, as on the website: above its specs = warn, below = success, fair = grey
WARN, SUCCESS = "#9A6200", "#2F6B4F"

FIG_DIR = Path("figures")


def apply_style() -> None:
    mpl.rcParams.update({
        "figure.dpi": 110, "savefig.dpi": 160, "savefig.bbox": "tight", "savefig.pad_inches": 0.15,
        "figure.facecolor": "white", "axes.facecolor": "white",
        "font.family": "sans-serif",
        "font.sans-serif": ["IBM Plex Sans", "Segoe UI", "Arial", "DejaVu Sans"],
        "font.size": 10.5, "text.color": INK,
        "axes.edgecolor": RULE, "axes.linewidth": 0.8, "axes.labelcolor": MUTED,
        "axes.labelsize": 10, "axes.titlesize": 11, "axes.titleweight": "normal",
        "axes.titlelocation": "left", "axes.titlecolor": INK, "axes.titlepad": 22,
        "axes.spines.top": False, "axes.spines.right": False,
        "axes.grid": True, "axes.grid.axis": "y", "axes.axisbelow": True,
        "grid.color": RULE, "grid.linewidth": 0.6,
        "xtick.color": MUTED, "ytick.color": MUTED, "xtick.labelsize": 9.5, "ytick.labelsize": 9.5,
        "xtick.major.size": 0, "ytick.major.size": 0, "xtick.major.pad": 6, "ytick.major.pad": 6,
        "legend.frameon": False, "legend.fontsize": 9.5,
        "lines.linewidth": 1.8, "patch.linewidth": 0,
    })


def title(fig, text: str, subtitle: str | None = None) -> None:
    """Left-aligned figure title and optional grey subtitle, above every axis and its flat
    y-axis label. Call after tight_layout(), since it reads the final axes positions."""
    axes = [ax for ax in fig.axes if ax.get_visible() and ax.get_label() != "<colorbar>"]
    left = min(ax.get_position().x0 for ax in axes)
    top = max(ax.get_position().y1 for ax in axes)
    has_panel_titles = any(ax.get_title(loc="left") for ax in axes)
    h = fig.get_size_inches()[1] * 72                       # figure height in points
    y = top + (44 if has_panel_titles else 24) / h          # clear panel titles / y labels
    if subtitle:
        subtitle = subtitle[0].upper() + subtitle[1:]
        fig.text(left, y, subtitle, ha="left", va="bottom", fontsize=10, color=MUTED)
        y += 17 / h
    fig.text(left, y, text, ha="left", va="bottom", fontsize=12.5, fontweight="semibold", color=INK)


def panel_title(ax, text: str) -> None:
    ax.set_title(text, fontsize=10.5, fontweight="semibold", loc="left", pad=22)


def ylabel_top(ax, text: str) -> None:
    """Y-axis label laid flat above the axis (no rotated text anywhere)."""
    ax.set_ylabel(text, rotation=0, ha="left", va="bottom", color=MUTED)
    ax.yaxis.set_label_coords(0, 1.01)


def horizontal(ax) -> None:
    for lab in ax.get_xticklabels() + ax.get_yticklabels():
        lab.set_rotation(0)


def thousands(ax, axis: str = "y", decimals: int = 0) -> None:
    fmt = FuncFormatter(lambda v, _: f"{v:,.{decimals}f}")
    (ax.yaxis if axis == "y" else ax.xaxis).set_major_formatter(fmt)


def log_price_axis(ax, ticks=(100, 200, 500, 1000, 2000)) -> None:
    """Log-scale price axis with plain readable ticks (100, 200, 500, 1,000 ...), not 10^2."""
    ax.set_yscale("log")
    ax.yaxis.set_major_locator(FixedLocator(ticks))
    ax.yaxis.set_major_formatter(FuncFormatter(lambda v, _: f"{v:,.0f}"))
    ax.yaxis.set_minor_locator(NullLocator())
    ax.yaxis.set_minor_formatter(NullFormatter())


def num(v) -> str:
    """Whole numbers without decimals, others with one (1,084 / 16.5)."""
    return "–" if pd.isna(v) else (f"{v:,.0f}" if float(v).is_integer() else f"{v:,.1f}")


def boxes(ax, data, positions, horizontal=False, seed=42) -> None:
    """Neutral box plot (no colour coding) with the median line in the accent colour and the
    individual models as jittered dots."""
    import numpy as np
    ax.boxplot(data, positions=positions, widths=0.55, showfliers=False, patch_artist=True,
               orientation="horizontal" if horizontal else "vertical",
               medianprops=dict(color=ACCENT, linewidth=2),
               boxprops=dict(facecolor=MARK_LIGHT, edgecolor=MUTED, linewidth=0.8),
               whiskerprops=dict(color=MUTED, linewidth=0.8), capprops=dict(color=MUTED, linewidth=0.8))
    rng = np.random.default_rng(seed)
    for pos, values in zip(positions, data):
        jitter = rng.uniform(-0.18, 0.18, len(values))
        xy = (values, pos + jitter) if horizontal else (pos + jitter, values)
        ax.scatter(*xy, s=11, color=INK, alpha=0.45, linewidths=0, zorder=3)


def save(fig, name: str) -> None:
    FIG_DIR.mkdir(exist_ok=True)
    fig.savefig(FIG_DIR / name)


# ---------------------------------------------------------------- tables

# Every part of a table gets a white background and ink text, so the tables stay readable when
# the notebook is opened in a dark editor theme (VS Code, JupyterLab dark).
_TABLE_CSS = [
    {"selector": "", "props": [("border-collapse", "collapse"), ("font-size", "12.5px"),
                               ("font-family", "'IBM Plex Sans', 'Segoe UI', Arial, sans-serif"),
                               ("color", INK), ("background", "white"), ("margin", "4px 0 18px 0")]},
    {"selector": "caption", "props": [("caption-side", "top"), ("text-align", "left"),
                                      ("font-weight", "600"), ("font-size", "13px"),
                                      ("padding", "6px 10px 6px 10px"), ("color", INK),
                                      ("background", "white")]},
    {"selector": "td", "props": [("background", "white"), ("color", INK)]},
    {"selector": "th", "props": [("background", "white"), ("color", INK)]},
    {"selector": "thead th", "props": [("border-top", f"1.5px solid {INK}"),
                                       ("border-bottom", f"1px solid {INK}"),
                                       ("font-weight", "600"), ("padding", "5px 10px"),
                                       ("text-align", "right"), ("background", "white")]},
    {"selector": "thead th.blank, thead th.index_name", "props": [("text-align", "left")]},
    {"selector": "tbody td", "props": [("padding", "4px 10px"), ("text-align", "right"),
                                       ("border-bottom", f"1px solid {RULE}"),
                                       ("font-variant-numeric", "tabular-nums")]},
    {"selector": "tbody th", "props": [("padding", "4px 10px"), ("text-align", "left"),
                                       ("font-weight", "normal"),
                                       ("border-bottom", f"1px solid {RULE}")]},
    {"selector": "tbody tr:last-child td, tbody tr:last-child th",
     "props": [("border-bottom", f"1.5px solid {INK}")]},
]


def table(df: pd.DataFrame, caption: str, formats: dict | None = None, note: str | None = None,
          text_cols: list[str] | tuple = (), highlight: dict | None = None) -> None:
    """Display a report table: numbered caption on top, hairline rules, right-aligned numbers.

    formats    column -> format string or callable ("{:,.0f}", "{:.3f}", fmt_p ...)
    text_cols  columns aligned left (names, labels)
    highlight  column -> boolean Series (same index); True cells are set in the accent colour
    note       grey footnote under the table
    """
    if not df.index.is_unique:
        # Styler needs a unique index: turn the keys into columns and blank repeated values
        keys = [n for n in df.index.names if n]
        df = df.reset_index()
        same = pd.Series(True, index=df.index)
        for k in keys:
            same &= df[k].eq(df[k].shift())
            df[k] = df[k].where(~same, "")
        text_cols = list(keys) + list(text_cols)
    css = _TABLE_CSS + ([{"selector": "", "props": [("margin-bottom", "2px")]}] if note else [])
    sty = df.style.format(formats or {}, na_rep="–").set_caption(caption).set_table_styles(css)
    for c in text_cols:
        sty = sty.set_properties(subset=[c], **{"text-align": "left"})
    for c, mask in (highlight or {}).items():
        sty = sty.apply(lambda s, m=mask: [f"color: {ACCENT}; font-weight: 600" if m.get(i, False) else ""
                                           for i in s.index], subset=[c])
    if isinstance(df.index, pd.RangeIndex) and df.index.name is None:   # a plain row counter
        sty = sty.hide(axis="index")
    display(sty)
    if note:
        display(HTML(f'<div style="font-size:11.5px;color:{MUTED};background:white;padding:4px 10px;'
                     f"display:inline-block;margin:0 0 18px 0;"
                     f"font-family:'IBM Plex Sans','Segoe UI',Arial,sans-serif\">{escape(note)}</div>"))


def fmt_p(p: float) -> str:
    return "< 0.001" if p < 0.001 else f"{p:.3f}"


def fmt_signed(v: float, decimals: int = 2) -> str:
    """Signed number with a true minus sign."""
    if round(v, decimals) == 0:
        return f"{0:.{decimals}f}"
    return f"{v:+.{decimals}f}".replace("-", "−")


__all__ = ["INK", "MUTED", "RULE", "MARK", "MARK_LIGHT", "ACCENT", "DIVERGING", "SEQUENTIAL", "ORDINAL",
           "WARN", "SUCCESS", "apply_style", "title", "panel_title", "ylabel_top", "horizontal",
           "thousands", "log_price_axis", "num", "boxes", "save", "table", "fmt_p", "fmt_signed"]
