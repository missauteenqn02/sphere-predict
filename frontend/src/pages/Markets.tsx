import { useEffect, useState } from 'react';
import type { Market } from '../types';
import { fetchMarkets } from '../api/client';
import { MarketCard } from '../components/MarketCard';

type Filter = 'ALL' | 'OPEN' | 'LOCKED' | 'RESOLVED';

const filters: { label: string; value: Filter }[] = [
  { label: '🌐 All', value: 'ALL' },
  { label: '🟢 Open', value: 'OPEN' },
  { label: '🔒 Locked', value: 'LOCKED' },
  { label: '✅ Resolved', value: 'RESOLVED' },
];

export default function MarketsPage() {
  const [markets, setMarkets] = useState<Market[]>([]);
  const [filter, setFilter] = useState<Filter>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const data = await fetchMarkets(filter === 'ALL' ? undefined : filter);
        if (!cancelled) setMarkets(data.markets);
      } catch (err: unknown) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load markets');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    // Poll every 30s for live updates
    const interval = setInterval(load, 30_000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [filter]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="mb-8 animate-fade-in">
        <h1 className="text-3xl font-extrabold text-white">
          Prediction <span className="text-brand-400">Markets</span>
        </h1>
        <p className="text-gray-400 mt-2">
          Stake UCT testnet tokens on YES/NO outcomes. Winners are paid automatically by the Resolver Agent.
        </p>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 mb-8 flex-wrap">
        {filters.map(f => (
          <button
            key={f.value}
            id={`filter-${f.value.toLowerCase()}`}
            onClick={() => setFilter(f.value)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
              filter === f.value
                ? 'bg-brand-600 text-white shadow-lg shadow-brand-500/20'
                : 'glass text-gray-400 hover:text-white'
            }`}
          >
            {f.label}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-2 text-xs text-gray-500">
          <div className="w-1.5 h-1.5 rounded-full bg-yes-500 animate-pulse" />
          Auto-refreshes every 30s
        </div>
      </div>

      {/* Content */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="glass h-48 animate-pulse" />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="glass p-8 text-center text-no-400">
          <p className="text-2xl mb-2">⚠️</p>
          <p className="font-semibold">Failed to load markets</p>
          <p className="text-sm text-gray-500 mt-1">{error}</p>
          <p className="text-xs text-gray-600 mt-3">Make sure the backend is running at localhost:3001</p>
        </div>
      )}

      {!loading && !error && markets.length === 0 && (
        <div className="glass p-12 text-center">
          <p className="text-4xl mb-4">🔮</p>
          <p className="font-semibold text-white">No markets yet</p>
          <p className="text-sm text-gray-400 mt-2">
            Run <code className="mono bg-surface-700 px-2 py-0.5 rounded">npm run seed</code> in the backend to create demo markets.
          </p>
        </div>
      )}

      {!loading && !error && markets.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {markets.map(market => (
            <MarketCard key={market.id} market={market} />
          ))}
        </div>
      )}

      {/* Stats bar */}
      {!loading && markets.length > 0 && (
        <div className="mt-10 glass p-5 grid grid-cols-2 md:grid-cols-4 gap-5 text-center animate-fade-in">
          <div>
            <p className="text-2xl font-bold text-white">{markets.length}</p>
            <p className="text-xs text-gray-400 mt-1">Total Markets</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-yes-400">{markets.filter(m => m.status === 'OPEN').length}</p>
            <p className="text-xs text-gray-400 mt-1">Open</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-brand-400">{markets.filter(m => m.status === 'RESOLVED').length}</p>
            <p className="text-xs text-gray-400 mt-1">Resolved</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-white font-mono">
              {(markets.reduce((s, m) => s + Number(m.totalYesStake) + Number(m.totalNoStake), 0) / 1_000_000).toFixed(2)}
            </p>
            <p className="text-xs text-gray-400 mt-1">Total UCT Staked</p>
          </div>
        </div>
      )}
    </div>
  );
}
