import { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import type { Market, Bet } from '../types';
import { fetchMarket } from '../api/client';
import { CountdownTimer } from '../components/CountdownTimer';
import { PoolBar } from '../components/PoolBar';
import { BetForm } from '../components/BetForm';

const statusBadge: Record<string, string> = {
  OPEN: 'badge-open',
  LOCKED: 'badge-locked',
  RESOLVED: 'badge-resolved',
  CANCELLED: 'badge-cancelled',
};

function BetStatusChip({ status }: { status: string }) {
  const map: Record<string, string> = {
    CONFIRMED: 'bg-yes-500/20 text-yes-400 border-yes-500/30',
    PAID_OUT: 'bg-brand-500/20 text-brand-300 border-brand-500/30',
    LOST: 'bg-gray-500/20 text-gray-500 border-gray-600/30',
    REFUNDED: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
    PENDING: 'bg-yellow-600/20 text-yellow-500 border-yellow-600/30',
    CANCELLED: 'bg-gray-600/20 text-gray-600 border-gray-700/30',
  };
  return (
    <span className={`border text-xs font-semibold px-2 py-0.5 rounded-full ${map[status] ?? ''}`}>
      {status}
    </span>
  );
}

export default function MarketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [market, setMarket] = useState<Market | null>(null);
  const [bets, setBets] = useState<Bet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMarket = useCallback(async () => {
    if (!id) return;
    try {
      const data = await fetchMarket(id);
      setMarket(data.market);
      setBets(data.bets);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load market');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadMarket();
    const interval = setInterval(loadMarket, 15_000);
    return () => clearInterval(interval);
  }, [loadMarket]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-10">
        <div className="glass h-72 animate-pulse rounded-2xl" />
      </div>
    );
  }

  if (error || !market) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-10 text-center">
        <p className="text-no-400 text-xl mb-4">⚠️ {error || 'Market not found'}</p>
        <Link to="/markets" className="btn-ghost">← Back to Markets</Link>
      </div>
    );
  }

  const fmtUCT = (v: string) => (Number(v) / 1_000_000).toFixed(2);
  const totalPool = BigInt(market.totalYesStake) + BigInt(market.totalNoStake);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6 animate-fade-in">
      {/* Back */}
      <Link to="/markets" className="text-sm text-gray-500 hover:text-white transition-colors flex items-center gap-1">
        ← Back to Markets
      </Link>

      {/* Header Card */}
      <div className="glass p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <h1 className="text-xl sm:text-2xl font-bold text-white leading-snug">
            {market.question}
          </h1>
          <span className={`shrink-0 text-sm ${statusBadge[market.status] ?? 'badge-cancelled'}`}>
            {market.status}
          </span>
        </div>

        <p className="text-gray-400 text-sm leading-relaxed">{market.description}</p>

        {/* Timers */}
        <div className="flex flex-wrap gap-4 text-sm">
          {market.status === 'OPEN' && (
            <div className="glass px-4 py-2 rounded-lg">
              <CountdownTimer targetMs={market.deadline} label="Betting closes" />
            </div>
          )}
          {(market.status === 'OPEN' || market.status === 'LOCKED') && (
            <div className="glass px-4 py-2 rounded-lg">
              <CountdownTimer targetMs={market.resolutionTime} label="Resolves" />
            </div>
          )}
          {market.status === 'RESOLVED' && market.resolvedAt && (
            <div className="glass px-4 py-2 rounded-lg text-xs text-gray-400">
              Resolved at {new Date(market.resolvedAt).toLocaleString()}
            </div>
          )}
        </div>

        {/* Pool Bar */}
        <div>
          <PoolBar
            yesStake={market.totalYesStake}
            noStake={market.totalNoStake}
            outcome={market.outcome}
          />
        </div>

        {/* Pool stats */}
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="glass p-3 rounded-xl">
            <p className="text-lg font-bold text-yes-400">{fmtUCT(market.totalYesStake)}</p>
            <p className="text-xs text-gray-400 mt-0.5">YES Pool (UCT)</p>
          </div>
          <div className="glass p-3 rounded-xl">
            <p className="text-lg font-bold text-white">{fmtUCT(totalPool.toString())}</p>
            <p className="text-xs text-gray-400 mt-0.5">Total Pool</p>
          </div>
          <div className="glass p-3 rounded-xl">
            <p className="text-lg font-bold text-no-400">{fmtUCT(market.totalNoStake)}</p>
            <p className="text-xs text-gray-400 mt-0.5">NO Pool (UCT)</p>
          </div>
        </div>

        {/* Resolved outcome */}
        {market.status === 'RESOLVED' && (
          <div className={`rounded-xl p-5 text-center border ${
            market.outcome === 'YES'
              ? 'bg-yes-500/10 border-yes-500/30'
              : 'bg-no-500/10 border-no-500/30'
          }`}>
            <p className="text-sm text-gray-400 mb-1">Final Outcome</p>
            <p className={`text-4xl font-extrabold ${market.outcome === 'YES' ? 'text-yes-400' : 'text-no-400'}`}>
              {market.outcome}
            </p>
            <p className="text-xs text-gray-500 mt-2">
              Resolved by Autonomous Resolver Agent via Crypto-Secure RNG
            </p>
            {market.resolutionSeed && (
              <p className="mono mt-2 text-gray-600 break-all">
                Seed: {market.resolutionSeed}
              </p>
            )}
            <Link
              to={`/resolution-log`}
              className="text-xs text-brand-400 hover:underline mt-2 inline-block"
            >
              View Full Resolution Log →
            </Link>
          </div>
        )}

        {/* Resolution source */}
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <span>🔮</span>
          <span>Resolution: {market.resolutionSource}</span>
        </div>
      </div>

      {/* Bet Form + Bet History side by side */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Bet Form */}
        <div>
          <h2 className="text-lg font-bold text-white mb-3">Place a Bet</h2>
          <BetForm market={market} onBetPlaced={loadMarket} />
        </div>

        {/* Bet History */}
        <div>
          <h2 className="text-lg font-bold text-white mb-3">
            Bets <span className="text-sm text-gray-500 font-normal">({bets.length})</span>
          </h2>
          {bets.length === 0 ? (
            <div className="glass p-6 text-center text-gray-500 text-sm">
              No confirmed bets yet. Be the first!
            </div>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {bets.map(bet => (
                <div key={bet.id} className="glass p-3 flex items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-bold ${bet.side === 'YES' ? 'text-yes-400' : 'text-no-400'}`}>
                      {bet.side}
                    </span>
                    <span className="text-gray-300">@{bet.playerNametag}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-gray-400">{fmtUCT(bet.amount)} UCT</span>
                    <BetStatusChip status={bet.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
