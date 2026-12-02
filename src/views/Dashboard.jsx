import { useEffect, useRef, useState } from "react";
import {
  LineChart,
  AreaChart,
  ComposedChart,
  Bar,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Header } from "../components/Header";
import { AiAnalysis } from "../components/AiAnalysis";
import MarqueeModule from "react-fast-marquee";
import toast from "react-hot-toast";
import { apiFetch } from "../helper/api-fetch";
import { HoldingStatus } from "../components/HoldingStatus";

const Marquee = MarqueeModule.default ?? MarqueeModule;

const RANGES = { "1W": 7, "1M": 30, "3M": 90, "1Y": 365 };
const DEFAULT_ASSETS = {
  SPY: { symbol: "SPY", asset_type: "stock" },
  BTC: { symbol: "BTC", asset_type: "crypto" },
};

const SENTIMENT_STYLES = {
  positive: "border-emerald-500 bg-emerald-500/15 text-emerald-300",
  negative: "border-red-500 bg-red-500/15 text-red-300",
  neutral: "border-slate-500 bg-slate-500/15 text-slate-300",
};

const timeAgo = (iso) => {
  const mins = Math.max(1, Math.floor((Date.now() - new Date(iso)) / 60000));
  if (mins < 60) return `${mins}m ago`;
  if (mins < 1440) return `${Math.floor(mins / 60)}h ago`;
  return `${Math.floor(mins / 1440)}d ago`;
};

const Candle = ({ x, y, width, height, payload }) => {
  const { open, close, high, low } = payload;
  const up = close >= open;
  const color = up ? "#34d399" : "#f87171";
  // y and height describe the [low, high] bar, so scale the rest from them
  const ratio = high === low ? 0 : height / (high - low);
  const bodyTop = y + (high - Math.max(open, close)) * ratio;
  const bodyHeight = Math.max(Math.abs(open - close) * ratio, 1);
  const cx = x + width / 2;
  return (
    <g>
      <line
        x1={cx}
        x2={cx}
        y1={y}
        y2={y + height}
        stroke={color}
        strokeWidth={1}
      />
      <rect
        x={x + width * 0.15}
        y={bodyTop}
        width={width * 0.7}
        height={bodyHeight}
        fill={color}
      />
    </g>
  );
};

export const Dashboard = () => {
  const [items, setItems] = useState([]);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);

  const [defaultKey, setDefaultKey] = useState("SPY");
  const chartAsset = selected ?? DEFAULT_ASSETS[defaultKey];
  const [history, setHistory] = useState([]);
  const [note, setNote] = useState("");
  const [analysis, setAnalysis] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingChart, setLoadingChart] = useState(false);
  const [chartError, setChartError] = useState("");
  const [noteStatus, setNoteStatus] = useState("idle"); // idle | saving | saved | error
  const [savedNote, setSavedNote] = useState("");
  const [prices, setPrices] = useState({}); // { [symbol]: { price, changePct } }
  const [news, setNews] = useState({}); // { [symbol]: Article[] }
  const [range, setRange] = useState("1Y"); // 1W | 1M | 3M | 1Y
  const [chartType, setChartType] = useState("line"); // line | area | candle
  const [newsFilter, setNewsFilter] = useState("ALL");
  const [assetToRemove, setAssetToRemove] = useState(null);
  const [removing, setRemoving] = useState(false);
  const removeDialogRef = useRef(null);

  const loadWatchlist = async () => {
    try {
      const jsonRes = await apiFetch(`watchlist`, "Failed to load watchlist");

      setItems(jsonRes);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadWatchlist();
  }, []);

  useEffect(() => {
    if (items.length === 0) return;
    let cancelled = false;

    const loadPrices = async () => {
      // Promise.allSettled so one bad symbol doesn't break the rest
      const results = await Promise.allSettled(
        items.map(async (item) => {
          const jsonRes = await apiFetch(
            `market/price/${item.symbol}?type=${item.asset_type}`,
            "Price failed",
          );

          return [item.symbol, jsonRes];
        }),
      );
      if (cancelled) return;
      setPrices(
        Object.fromEntries(
          results.filter((r) => r.status === "fulfilled").map((r) => r.value),
        ),
      );
    };

    loadPrices();
    const id = setInterval(loadPrices, 5 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [items]);

  useEffect(() => {
    if (items.length === 0) return;
    let cancelled = false;

    const loadNews = async () => {
      const results = await Promise.allSettled(
        items.map(async (item) => {
          const data = await apiFetch(
            `market/news/${item.symbol}?type=${item.asset_type}&limit=3`,
            "News failed",
          );

          return [item.symbol, data.results];
        }),
      );
      if (cancelled) return;
      setNews(
        Object.fromEntries(
          results.filter((r) => r.status === "fulfilled").map((r) => r.value),
        ),
      );
    };

    loadNews();
    return () => {
      cancelled = true;
    };
  }, [items]);

  // useEffect(() => {
  //   if (!selected) {
  //     // eslint-disable-next-line react-hooks/set-state-in-effect
  //     setHistory([]);
  //     return;
  //   }
  //   const loadHistory = async () => {
  //     setLoadingChart(true);
  //     setChartError("");
  //     setHistory([]);
  //     try {
  //       const jsonRes = await apiFetch(
  //         `market/stocks/history/${selected.symbol}?type=${selected.asset_type}`,
  //         "Failed to load price history",
  //       );

  //       const data = jsonRes ?? {};

  //       setHistory(data.results ?? []);
  //     } catch (err) {
  //       setChartError(err.message);
  //     } finally {
  //       setLoadingChart(false);
  //     }
  //   };
  //   loadHistory();
  // }, [selected]);

  const chartSymbol = chartAsset.symbol;
  const chartAssetType = chartAsset.asset_type;

  useEffect(() => {
    const loadHistory = async () => {
      setLoadingChart(true);
      setChartError("");
      setHistory([]);
      try {
        const jsonRes = await apiFetch(
          `market/stocks/history/${chartSymbol}?type=${chartAssetType}`,
          "Failed to load price history",
        );
        const data = jsonRes ?? {};
        setHistory(data.results ?? []);
      } catch (err) {
        setChartError(err.message);
      } finally {
        setLoadingChart(false);
      }
    };
    loadHistory();
  }, [chartSymbol, chartAssetType]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNote(selected?.notes_content ?? "");
    setSavedNote(selected?.notes_content ?? "");
    setNoteStatus("idle");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id]);

  const [symbol, setSymbol] = useState("");
  const [assetType, setAssetType] = useState("stock");
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    const q = symbol.trim();
    if (q.length < 1) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSuggestions([]);
      return;
    }
    let cancelled = false;
    const id = setTimeout(async () => {
      try {
        const data = await apiFetch(
          `market/search?q=${encodeURIComponent(q)}&type=${assetType}`,
          "Failed to search",
        );

        if (!cancelled) setSuggestions(data.results);
      } catch {
        // suggestions are optional; ignore failures
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [symbol, assetType]);

  const handleAdd = async (e) => {
    e.preventDefault();

    try {
      await apiFetch(`watchlist`, "Failed to add asset", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ symbol, asset_type: assetType }),
      });

      toast.success(`${symbol.toUpperCase()} added`);
      setSymbol("");
      loadWatchlist();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (id) => {
    try {
      await apiFetch(`watchlist/${id}`, "Failed to remove asset", {
        method: "DELETE",
      });

      if (selected?.id === id) setSelected(null);
      toast.success("Asset removed");
      loadWatchlist();
      return true;
    } catch (err) {
      toast.error(err.message);
      return false;
    }
  };

  const confirmRemove = async () => {
    if (!assetToRemove || removing) return;

    setRemoving(true);
    try {
      const removed = await handleDelete(assetToRemove.id);
      if (removed) {
        removeDialogRef.current.close();
      }
    } finally {
      setRemoving(false);
    }
  };

  const handleSaveNote = async () => {
    setError("");
    setNoteStatus("saving");
    try {
      await apiFetch(`watchlist/notes`, "Failed to save note", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          watchlist_id: selected.id,
          notes_content: note,
        }),
      });

      setSavedNote(note);
      setNoteStatus("saved");
      toast.success("Note saved");
      setTimeout(() => setNoteStatus("idle"), 2000);
      loadWatchlist();
    } catch (err) {
      toast.error(err.message);
      setNoteStatus("error");
    }
  };

  const handleAnalyze = async () => {
    setError("");
    setAnalysis("");
    setAnalyzing(true);
    try {
      const data = await apiFetch(`ai/analyze`, "Failed to generate analysis", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          portfolioContext: items.map((i) => ({
            ...i,
            quantity: i.quantity == null ? null : Number(i.quantity),
            buy_price: i.buy_price == null ? null : Number(i.buy_price),
            current_price: prices[i.symbol]?.price ?? null,
          })),
        }),
      });

      setAnalysis(data.analysis);
    } catch (err) {
      setError(err.message);
    } finally {
      setAnalyzing(false);
    }
  };

  const [now] = useState(() => Date.now()); // lazy initializer runs once

  const cutoff = now - RANGES[range] * 24 * 60 * 60 * 1000;
  const chartData = history
    .filter((p) => p.t >= cutoff)
    .map((p) => ({
      date: new Date(p.t).toLocaleDateString(),
      close: p.c,
      open: p.o,
      high: p.h,
      low: p.l,
      range: [p.l, p.h], // Bar needs a [min, max] value so the axis fits the full wick
    }));

  const axes = (
    <>
      <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
      <YAxis stroke="#94a3b8" fontSize={11} domain={["auto", "auto"]} />
      <Tooltip
        contentStyle={{
          background: "rgba(255, 255, 255, 0)",
          border: "none",
          // borderRadius: 6,
          // backdropFilter: "blur(4px)",
        }}
        itemStyle={{
          color: "#f1f5f9",
          textShadow: "0 1px 2px rgba(0,0,0,0.8)",
          fontSize: "0.7rem",
        }}
        labelStyle={{
          color: "#e2e8f0",
          textShadow: "0 1px 2px rgba(0,0,0,0.8)",
          fontSize: "0.7rem",
        }}
        formatter={(value, name, item) => {
          const d = item.payload;
          return name === "range"
            ? [
                <div key="ohlc" className="text-right font-mono tabular-nums">
                  <div>Open: {d.open}</div>
                  <div>High: {d.high}</div>
                  <div>Low: {d.low}</div>
                  <div>Close: {d.close}</div>
                </div>,
                "OHLC",
              ]
            : [value, name];
        }}
      />
    </>
  );

  const newsList = Object.entries(news)
    .filter(([sym]) => newsFilter === "ALL" || sym === newsFilter)
    .flatMap(([sym, articles]) => articles.map((a) => ({ ...a, symbol: sym })))
    .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
  return (
    <div className="min-h-screen p-4">
      <Header />

      {items.length > 0 && (
        <Marquee
          className="mb-4 rounded border border-slate-700 bg-slate-800 py-2"
          speed={40}
          pauseOnHover
          gradient={false}
        >
          {items.map((item) => {
            const p = prices[item.symbol];
            const up = (p?.changePct ?? 0) >= 0;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setSelected(item);
                  setNewsFilter(item.symbol);
                }}
                className="mx-6 flex items-center gap-2 text-sm font-semibold text-slate-200 hover:text-emerald-400"
              >
                {item.symbol}
                {p?.price != null ? (
                  <>
                    <span className="font-normal text-slate-300">
                      ${p.price.toFixed(2)}
                    </span>
                    {p.changePct != null && (
                      <span
                        className={up ? "text-emerald-400" : "text-red-400"}
                      >
                        {up ? "▲" : "▼"} {Math.abs(p.changePct).toFixed(2)}%
                      </span>
                    )}
                  </>
                ) : (
                  <span className="text-xs text-slate-500">—</span>
                )}
              </button>
            );
          })}
        </Marquee>
      )}

      <main className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="rounded-lg bg-slate-800 p-4">
          <h2 className="mb-2 font-semibold">Watchlist</h2>
          <form onSubmit={handleAdd} className="mb-3 flex gap-2">
            <div className="relative w-full">
              <input
                value={symbol}
                onChange={(e) => {
                  setSymbol(e.target.value);
                  setShowSuggestions(true);
                }}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                placeholder="Symbol (e.g. TSLA)"
                required
                autoComplete="off"
                className="w-full rounded bg-slate-700 px-2 py-1"
              />
              {showSuggestions && suggestions.length > 0 && (
                <ul className="absolute z-10 mt-1 max-h-60 w-full overflow-auto rounded border border-slate-600 bg-slate-800 shadow-lg">
                  {suggestions.map((s) => (
                    <li key={s.symbol}>
                      <button
                        type="button"
                        onMouseDown={() => {
                          setSymbol(s.symbol);
                          setShowSuggestions(false);
                        }}
                        className="flex w-full items-center justify-between gap-2 px-2 py-1 text-left text-sm hover:bg-slate-700"
                      >
                        <span className="font-semibold">{s.symbol}</span>
                        <span className="truncate text-xs text-slate-400">
                          {s.name}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <select
              value={assetType}
              onChange={(e) => setAssetType(e.target.value)}
              className="rounded bg-slate-700 px-2 py-1"
            >
              <option value="stock">stock</option>
              <option value="crypto">crypto</option>
            </select>
            <button className="rounded bg-blue-600 px-3 py-1 hover:bg-blue-500">
              Add
            </button>
          </form>
          {error && <p className="text-sm text-red-400">{error}</p>}
          {loadingList && (
            <p className="text-sm text-slate-400">Loading watchlist...</p>
          )}
          {!loadingList && items.length === 0 && !error && (
            <p className="text-sm text-slate-400">
              No assets yet. Add one above.
            </p>
          )}
          <ul className="space-y-1">
            {items.map((item) => {
              const p = prices[item.symbol];
              return (
                <li
                  key={item.id}
                  onClick={() => {
                    setSelected(item);
                    setNewsFilter(item.symbol);
                  }}
                  className={`flex cursor-pointer items-center justify-between gap-2 rounded px-3 py-2 ${
                    selected?.id === item.id ? "bg-blue-700" : "bg-slate-700"
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">
                      {item.symbol}
                    </span>
                    <HoldingStatus item={item} />
                  </span>
                  <span className="flex min-w-0 flex-1 items-center justify-end gap-2 overflow-hidden">
                    <span className="shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-slate-300">
                      {p?.price != null ? `$${p.price.toFixed(2)}` : "—"}
                    </span>
                    <span
                      className={`w-[4.5rem] shrink-0 whitespace-nowrap text-right font-mono text-sm tabular-nums ${
                        p?.changePct == null
                          ? "text-slate-500"
                          : p.changePct >= 0
                            ? "text-emerald-400"
                            : "text-red-400"
                      }`}
                    >
                      {p?.changePct != null
                        ? `${p.changePct >= 0 ? "▲" : "▼"} ${Math.abs(p.changePct).toFixed(2)}%`
                        : ""}
                    </span>
                    <span className="hidden shrink-0 rounded bg-slate-600 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-300 min-[480px]:inline-block">
                      {item.asset_type === "crypto" ? "CRY" : "STK"}
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${item.symbol} from watchlist`}
                      onClick={(event) => {
                        event.stopPropagation();
                        setAssetToRemove(item);
                        removeDialogRef.current.showModal();
                      }}
                      className="shrink-0 text-red-400 hover:text-red-300"
                    >
                      ✕
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="rounded-lg bg-slate-800 p-4">
          <h2 className="mb-2 font-semibold">Market Chart</h2>
          <div>
            {!selected && (
              <div className="mb-2 flex items-center gap-2">
                <span className="text-sm text-slate-400">Market overview</span>
                {Object.keys(DEFAULT_ASSETS).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setDefaultKey(key)}
                    className={`rounded px-2 py-1 text-xs ${
                      defaultKey === key
                        ? "bg-blue-600"
                        : "bg-slate-700 hover:bg-slate-600"
                    }`}
                  >
                    {key}
                  </button>
                ))}
              </div>
            )}
            <p className="font-semibold">{chartAsset.symbol}</p>
            <p
              className={`text-sm ${chartError ? "text-red-400" : "text-slate-400"}`}
            >
              {loadingChart
                ? "Loading chart..."
                : chartError
                  ? chartError
                  : `${chartData.length} data points`}
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <div className="flex gap-1">
                {Object.keys(RANGES).map((r) => (
                  <button
                    key={r}
                    onClick={() => setRange(r)}
                    className={`shrink-0 rounded px-2 py-1 text-xs ${
                      range === r
                        ? "bg-blue-600"
                        : "bg-slate-700 hover:bg-slate-600"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <div className="flex gap-1">
                {["line", "area", "candle"].map((t) => (
                  <button
                    key={t}
                    onClick={() => setChartType(t)}
                    className={`shrink-0 rounded px-2 py-1 text-xs capitalize ${
                      chartType === t
                        ? "bg-blue-600"
                        : "bg-slate-700 hover:bg-slate-600"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <div
              className="mt-2 h-64"
              hidden={loadingChart || history.length === 0}
            >
              <ResponsiveContainer width="100%" height="100%">
                {chartType === "candle" ? (
                  <ComposedChart data={chartData}>
                    {axes}
                    <Bar
                      dataKey="range"
                      shape={<Candle />}
                      isAnimationActive={false}
                    />
                  </ComposedChart>
                ) : chartType === "area" ? (
                  <AreaChart data={chartData}>
                    {axes}
                    <Area
                      type="monotone"
                      dataKey="close"
                      stroke="#3b82f6"
                      fill="#3b82f6"
                      fillOpacity={0.2}
                    />
                  </AreaChart>
                ) : (
                  <LineChart data={chartData}>
                    {axes}
                    <Line
                      type="monotone"
                      dataKey="close"
                      stroke="#3b82f6"
                      dot={false}
                    />
                  </LineChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        <section className="rounded-lg bg-slate-800 p-4">
          <h2 className="mb-2 font-semibold">Strategy Notes</h2>
          {selected ? (
            <div>
              <p className="mb-1 text-sm text-slate-400">{selected.symbol}</p>
              <textarea
                value={note}
                onChange={(e) => {
                  setNote(e.target.value);
                  if (noteStatus !== "saving") setNoteStatus("idle");
                }}
                rows={5}
                placeholder="e.g. Buy the dip"
                className="w-full rounded bg-slate-700 p-2 text-sm"
              />
              <div className="mt-2 flex items-center gap-3">
                <div className="mt-2">
                  <button
                    onClick={handleSaveNote}
                    disabled={
                      (note === savedNote && noteStatus !== "saved") ||
                      noteStatus === "saving"
                    }
                    className={`w-28 rounded px-3 py-1 transition-colors disabled:opacity-50 ${
                      noteStatus === "saved"
                        ? "bg-green-600"
                        : noteStatus === "error"
                          ? "bg-red-600"
                          : "bg-blue-600 hover:bg-blue-500"
                    }`}
                  >
                    {noteStatus === "saving" && "Saving..."}
                    {noteStatus === "saved" && "✓ Saved"}
                    {noteStatus === "error" && "Retry"}
                    {noteStatus === "idle" && "Save note"}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-400">
              Select an asset to write a note.
            </p>
          )}
          <div className="mt-6 border-t border-slate-700 pt-4">
            <h2 className="mb-2 font-semibold">AI Risk Analysis</h2>
            <button
              onClick={handleAnalyze}
              disabled={analyzing || items.length === 0}
              className="rounded bg-purple-600 px-3 py-1 hover:bg-purple-500 disabled:opacity-50"
            >
              {analyzing ? "Analyzing..." : "Analyze portfolio"}
            </button>
            <AiAnalysis loading={analyzing} text={analysis} />
          </div>
        </section>
      </main>
      <dialog
        ref={removeDialogRef}
        aria-labelledby="remove-asset-title"
        aria-describedby="remove-asset-description"
        onCancel={(event) => {
          if (removing) event.preventDefault();
        }}
        onClose={() => setAssetToRemove(null)}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg border border-slate-600 bg-slate-800 p-6 text-slate-100 shadow-xl backdrop:bg-black/70"
      >
        <h2 id="remove-asset-title" className="text-lg font-semibold">
          Remove {assetToRemove?.symbol}?
        </h2>

        <p
          id="remove-asset-description"
          className="mt-2 text-sm text-slate-300"
        >
          This removes the asset from your watchlist, along with its saved
          holding details and strategy notes. This action cannot be undone.
        </p>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            autoFocus
            disabled={removing}
            onClick={() => removeDialogRef.current.close()}
            className="rounded bg-slate-700 px-4 py-2 hover:bg-slate-600 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={removing}
            onClick={confirmRemove}
            className="rounded bg-red-600 px-4 py-2 font-semibold hover:bg-red-500 disabled:opacity-50"
          >
            {removing ? "Removing..." : "Remove asset"}
          </button>
        </div>
      </dialog>
      {items.length > 0 && (
        <section id="news-section" className="mt-4 rounded-lg bg-slate-800 p-4">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h2 className="mr-2 font-semibold">Latest News</h2>
            {["ALL", ...items.map((i) => i.symbol)].map((s) => (
              <button
                key={s}
                onClick={() => setNewsFilter(s)}
                className={`rounded-full px-3 py-1 text-xs ${
                  newsFilter === s
                    ? "bg-blue-600"
                    : "bg-slate-700 hover:bg-slate-600"
                }`}
              >
                {s === "ALL" ? "All" : s}
              </button>
            ))}
          </div>

          {newsList.length === 0 ? (
            <p className="text-sm text-slate-400">No news available.</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {newsList.map((a) => (
                <a
                  key={`${a.symbol}-${a.url}`}
                  href={a.url}
                  target="_blank"
                  rel="noreferrer"
                  className={`block rounded border-l-4 bg-slate-700 p-3 transition hover:bg-slate-600 ${
                    (
                      SENTIMENT_STYLES[a.sentiment] ?? SENTIMENT_STYLES.neutral
                    ).split(" ")[0]
                  }`}
                >
                  <div className="mb-1 flex items-center gap-2 text-xs">
                    <span className="rounded bg-blue-600 px-2 py-0.5 font-semibold">
                      {a.symbol}
                    </span>
                    {a.sentiment && (
                      <span
                        className={`rounded border px-2 py-0.5 capitalize ${
                          SENTIMENT_STYLES[a.sentiment] ??
                          SENTIMENT_STYLES.neutral
                        }`}
                      >
                        {a.sentiment}
                      </span>
                    )}
                  </div>
                  <p className="line-clamp-2 text-sm font-medium">{a.title}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    {a.publisher} · {timeAgo(a.publishedAt)}
                  </p>
                </a>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
