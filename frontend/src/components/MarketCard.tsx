import { Link } from 'react-router-dom';
import type { Market } from '../types';
import { CountdownTimer } from './CountdownTimer';
import { PoolBar } from './PoolBar';

interface MarketCardProps {
  market: Market;
}

const statusBadge: Record<string, string> = {
  OPEN: 'badge-open',
  LOCKED: 'badge-locked',
  RESOLVED: 'badge-resolved',
  CANCELLED: 'badge-cancelled',
};

const statusLabel: Record<string, string> = {
  OPEN: '🟢 Open',
  LOCKED: '🔒 Locked',
  RESOLVED: '✅ Resolved',
  CANCELLED: '❌ Cancelled',
};

export function MarketCard({ market }: MarketCardProps) {
  const totalUCT = (BigInt(market.totalYesStake) + BigInt(market.totalNoStake));
  const fmtUCT = (v: bigint) => (Number(v) / 1_000_000).toFixed(2);

  return (
    <Link to={`/markets/${market.id}`} className="block">
      <div className="glass-hover p-5 h-full flex flex-col gap-4 animate-slide-up">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-white leading-snug line-clamp-2 text-sm sm:text-base">
              {market.question}
            </p>
          </div>
          <span className={`shrink-0 ${statusBadge[market.status] ?? 'badge-cancelled'}`}>
            {statusLabel[market.status]}
          </span>
        </div>

        {/* Pool Bar */}
        <PoolBar
          yesStake={market.totalYesStake}
          noStake={market.totalNoStake}
          outcome={market.outcome}
        />

        {/* Footer */}
        <div className="flex items-center justify-between mt-auto pt-2 border-t border-surface-600/50">
          <div className="text-xs text-gray-400">
            {market.status === 'OPEN' && (
              <CountdownTimer targetMs={market.deadline} label="Closes" />
            )}
            {market.status === 'LOCKED' && (
              <CountdownTimer targetMs={market.resolutionTime} label="Resolves" />
            )}
            {market.status === 'RESOLVED' && (
              <span>
                Outcome: <span className={`font-bold ${market.outcome === 'YES' ? 'text-yes-400' : 'text-no-400'}`}>
                  {market.outcome}
                </span>
              </span>
            )}
          </div>
          <div className="text-xs text-gray-500 font-mono">
            {fmtUCT(totalUCT)} UCT pool
            {market.totalBets !== undefined && (
              <span className="ml-2 text-gray-600">· {market.totalBets} bets</span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
