import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Bet } from '../types';
import { fetchPlayerBets } from '../api/client';
import { useWallet } from '../context/WalletContext';

const statusConfig: Record<string, { label: string; cls: string; icon: string }> = {
  PENDING:   { label: 'Pending',   cls: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',  icon: '⏳' },
  CONFIRMED: { label: 'Confirmed', cls: 'bg-yes-500/20 text-yes-400 border-yes-500/30',            icon: '✅' },
  PAID_OUT:  { label: 'Won 🎉',   cls: 'bg-brand-500/20 text-brand-300 border-brand-500/30',      icon: '🏆' },
  LOST:      { label: 'Lost',      cls: 'bg-gray-600/20 text-gray-500 border-gray-700/30',         icon: '❌' },
  REFUNDED:  { label: 'Refunded', cls: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',   icon: '↩️' },
  CANCELLED: { label: 'Cancelled', cls: 'bg-gray-700/20 text-gray-600 border-gray-700/30',         icon: '🚫' },
};

function fmtUCT(v: string | undefined) {
  if (!v) return '—';
  return (Number(v) / 1_000_000).toFixed(4);
}

export default function MyBetsPage() {
  const { identity, isConnected } = useWallet();
  const [bets, setBets] = useState<Bet[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!identity?.nametag) return;
    setLoading(true);
    fetchPlayerBets(identity.nametag)
      .then(d => setBets(d.bets))
      .catch(err => setError(err instanceof Error ? err.message : 'Failed to load bets'))
      .finally(() => setLoading(false));
  }, [identity?.nametag]);

  if (!isConnected) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <p className="text-4xl mb-4">🎯</p>
        <h1 className="text-2xl font-bold text-white mb-2">My Bets</h1>
        <p className="text-gray-400 mb-6">Connect your wallet to view your betting history.</p>
        <Link to="/onboarding" className="btn-primary">Connect Wallet</Link>
      </div>
    );
  }

  // Compute stats
  const totalBets = bets.length;
  const wins = bets.filter(b => b.status === 'PAID_OUT').length;
  const losses = bets.filter(b => b.status === 'LOST').length;
  const totalWon = bets
    .filter(b => b.status === 'PAID_OUT')
    .reduce((s, b) => s + BigInt(b.payoutAmount ?? '0'), 0n);
  const totalStaked = bets
    .filter(b => ['CONFIRMED', 'PAID_OUT', 'LOST'].includes(b.status))
    .reduce((s, b) => s + BigInt(b.amount), 0n);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-white">
          My <span className="text-brand-400">Bets</span>
        </h1>
        <p className="text-gray-400 mt-1">
          Betting history for <span className="text-brand-300 font-mono">@{identity?.nametag}</span>
        </p>
      </div>

      {/* Stats */}
      {totalBets > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 animate-slide-up">
          <div className="glass p-4 text-center rounded-xl">
            <p className="text-2xl font-bold text-white">{totalBets}</p>
            <p className="text-xs text-gray-400 mt-1">Total Bets</p>
          </div>
          <div className="glass p-4 text-center rounded-xl">
            <p className="text-2xl font-bold text-yes-400">{wins}</p>
            <p className="text-xs text-gray-400 mt-1">Wins</p>
          </div>
          <div className="glass p-4 text-center rounded-xl">
            <p className="text-2xl font-bold text-no-400">{losses}</p>
            <p className="text-xs text-gray-400 mt-1">Losses</p>
          </div>
          <div className="glass p-4 text-center rounded-xl">
            <p className="text-2xl font-bold font-mono text-brand-300">
              {fmtUCT(totalWon.toString())}
            </p>
            <p className="text-xs text-gray-400 mt-1">UCT Won</p>
          </div>
        </div>
      )}

      {/* Bet List */}
      {loading && (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="glass h-16 animate-pulse rounded-xl" />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="glass p-8 text-center text-no-400">
          <p>⚠️ {error}</p>
        </div>
      )}

      {!loading && !error && bets.length === 0 && (
        <div className="glass p-12 text-center space-y-4">
          <p className="text-4xl">🎯</p>
          <p className="font-semibold text-white">No bets yet</p>
          <p className="text-sm text-gray-400">Place your first bet on an open market!</p>
          <Link to="/markets" className="btn-primary inline-block mt-2">Browse Markets</Link>
        </div>
      )}

      {!loading && !error && bets.length > 0 && (
        <div className="space-y-3">
          {bets.map(bet => {
            const cfg = statusConfig[bet.status] ?? statusConfig['CANCELLED'];
            return (
              <div key={bet.id} className="glass p-4 flex items-center gap-4 animate-slide-up">
                {/* Side indicator */}
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-xl font-bold shrink-0 ${
                  bet.side === 'YES' ? 'bg-yes-500/20 text-yes-400' : 'bg-no-500/20 text-no-400'
                }`}>
                  {bet.side === 'YES' ? '✅' : '❌'}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`border text-xs font-semibold px-2 py-0.5 rounded-full ${cfg.cls}`}>
                      {cfg.icon} {cfg.label}
                    </span>
                    <span className={`text-xs font-bold ${bet.side === 'YES' ? 'text-yes-400' : 'text-no-400'}`}>
                      {bet.side}
                    </span>
                  </div>
                  <Link
                    to={`/markets/${bet.marketId}`}
                    className="text-xs text-gray-400 hover:text-brand-300 transition-colors truncate block"
                  >
                    Market: {bet.marketId.slice(0, 20)}...
                  </Link>
                  {bet.payoutTxId && (
                    <p className="mono mt-0.5 truncate">
                      TX: {bet.payoutTxId.slice(0, 24)}...
                    </p>
                  )}
                </div>

                {/* Amounts */}
                <div className="text-right shrink-0">
                  <p className="font-mono text-sm text-gray-300">{fmtUCT(bet.amount)} UCT</p>
                  <p className="text-xs text-gray-500">staked</p>
                  {bet.payoutAmount && (
                    <>
                      <p className="font-mono text-sm font-bold text-brand-300 mt-1">
                        {fmtUCT(bet.payoutAmount)} UCT
                      </p>
                      <p className="text-xs text-gray-500">
                        {bet.status === 'REFUNDED' ? 'refunded' : 'won'}
                      </p>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* UCT total staked */}
      {totalStaked > 0n && (
        <div className="glass p-4 flex justify-between items-center text-sm">
          <span className="text-gray-400">Total UCT staked across all bets</span>
          <span className="font-mono font-semibold text-white">{fmtUCT(totalStaked.toString())} UCT</span>
        </div>
      )}
    </div>
  );
}
