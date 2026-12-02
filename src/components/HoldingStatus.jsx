export const HoldingStatus = ({ item }) => {
  const hasHolding = item.quantity != null && item.buy_price != null;
  const watchlistOnly = item.quantity == null && item.buy_price == null;

  if (watchlistOnly) {
    return (
      <span className="mt-1 block w-fit rounded bg-slate-600 px-2 py-0.5 text-xs text-slate-200">
        Watchlist only
      </span>
    );
  }

  if (!hasHolding) {
    return (
      <span className="mt-1 block w-fit rounded bg-amber-900 px-2 py-0.5 text-xs text-amber-200">
        Incomplete holding
      </span>
    );
  }

  return null;
};
