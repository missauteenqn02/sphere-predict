import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ResolutionLogEntry } from '../types';
import { fetchFullResolutionLog } from '../api/client';
import { verifyResolution } from '../lib/rngVerifier';

function fmtUCT(v: string) {
  return (Number(v) / 1_000_000).toFixed(4);
}

function fmtDate(ts: number) {
  return new Date(ts).toLocaleString();
}

export default function ResolutionLogPage() {
  const [log, setLog] = useState<ResolutionLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    fetchFullResolutionLog()
      .then(d => setLog(d.resolutionLog))
      .catch(err => setError(err instanceof Error ? err.message : 'Failed to load log'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-white">
          Resolution <span className="text-brand-400">Log</span>
        </h1>
        <p className="text-gray-400 mt-2 text-sm">
          Full transparency log of all resolved markets. Every outcome is determined by a cryptographically-secure
          random seed that can be independently verified.
        </p>
        <div className="flex items-center gap-2 mt-3 glass px-4 py-2 rounded-lg inline-flex w-fit">
          <span className="text-xs text-gray-300">🤖</span>
          <span className="text-xs text-gray-300">
            All markets are settled <strong>automatically</strong> by the Resolver Agent — no human approval needed.
          </span>
        </div>
      </div>

      {/* Verification explainer */}
      <div className="glass p-5 rounded-xl border border-brand-500/20 space-y-2">
        <p className="text-sm font-semibold text-brand-300">🔍 How to Verify an Outcome</p>
        <p className="text-xs text-gray-400">
          Each market uses a 32-byte cryptographically-secure random seed.
          The outcome is <code className="mono bg-surface-700 px-1 rounded">seed[0] &lt; 128 → YES, else NO</code>.
          Copy any seed below and paste into your terminal:
        </p>
        <pre className="mono bg-surface-800 rounded-lg p-3 text-xs overflow-x-auto text-gray-300">
{`node -e "const s = Buffer.from('<SEED>', 'hex'); console.log(s[0] < 128 ? 'YES' : 'NO')"`}
        </pre>
      </div>

      {/* Log list */}
      {loading && (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => <div key={i} className="glass h-28 animate-pulse rounded-xl" />)}
        </div>
      )}

      {!loading && error && (
        <div className="glass p-8 text-center text-no-400">⚠️ {error}</div>
      )}

      {!loading && !error && log.length === 0 && (
        <div className="glass p-12 text-center space-y-3">
          <p className="text-4xl">📜</p>
          <p className="font-semibold text-white">No resolved markets yet</p>
          <p className="text-sm text-gray-400">
            Markets resolve automatically. Come back after a market deadline passes.
          </p>
          <Link to="/markets" className="btn-primary inline-block mt-2">View Open Markets</Link>
        </div>
      )}

      {!loading && !error && log.length > 0 && (
        <div className="space-y-4">
          {log.map(entry => {
            const isExpanded = expanded === entry.marketId;
            const verified = entry.resolutionSeed
              ? verifyResolution(entry.resolutionSeed, entry.outcome)
              : null;

            return (
              <div key={entry.marketId} className="glass rounded-xl overflow-hidden">
                {/* Summary row */}
                <button
                  onClick={() => setExpanded(isExpanded ? null : entry.marketId)}
                  className="w-full p-5 text-left hover:bg-surface-700/30 transition-colors"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0 space-y-2">
                      <p className="font-semibold text-white text-sm leading-snug">{entry.question}</p>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-gray-400">
                        <span>{fmtDate(entry.resolvedAt)}</span>
                        <span>·</span>
                        <span>{entry.participantCount} players</span>
                        <span>·</span>
                        <span className="font-mono">{fmtUCT(entry.totalPaidOut)} UCT paid out</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full font-bold text-sm ${
                        entry.outcome === 'YES'
                          ? 'bg-yes-500/20 text-yes-400'
                          : 'bg-no-500/20 text-no-400'
                      }`}>
                        {entry.outcome === 'YES' ? '✅' : '❌'} {entry.outcome}
                      </div>
                      {verified !== null && (
                        <div className={`text-xs px-2 py-1 rounded-full border ${
                          verified
                            ? 'border-yes-500/30 text-yes-400 bg-yes-500/10'
                            : 'border-no-500/30 text-no-400 bg-no-500/10'
                        }`}>
                          {verified ? '✓ Verified' : '⚠ Mismatch'}
                        </div>
                      )}
                      <span className="text-gray-600 text-xs">{isExpanded ? '▲' : '▼'}</span>
                    </div>
                  </div>
                </button>

                {/* Expanded details */}
                {isExpanded && (
                  <div className="border-t border-surface-600/50 p-5 space-y-4 animate-fade-in">
                    {/* Pool breakdown */}
                    <div className="grid grid-cols-3 gap-3 text-center text-xs">
                      <div className="glass p-3 rounded-lg">
                        <p className="font-mono font-bold text-yes-400">{fmtUCT(entry.totalYesStake)} UCT</p>
                        <p className="text-gray-400 mt-0.5">YES Pool</p>
                      </div>
                      <div className="glass p-3 rounded-lg">
                        <p className="font-mono font-bold text-white">
                          {fmtUCT((BigInt(entry.totalYesStake) + BigInt(entry.totalNoStake)).toString())} UCT
                        </p>
                        <p className="text-gray-400 mt-0.5">Total Pool</p>
                      </div>
                      <div className="glass p-3 rounded-lg">
                        <p className="font-mono font-bold text-no-400">{fmtUCT(entry.totalNoStake)} UCT</p>
                        <p className="text-gray-400 mt-0.5">NO Pool</p>
                      </div>
                    </div>

                    {/* Seed */}
                    <div>
                      <p className="text-xs font-semibold text-gray-400 mb-2">RNG Seed (for audit)</p>
                      <div className="glass p-3 rounded-lg">
                        <p className="mono break-all text-xs">{entry.resolutionSeed}</p>
                      </div>
                    </div>

                    {/* Market ID */}
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-gray-500">Market ID:</span>
                      <Link to={`/markets/${entry.marketId}`} className="mono text-brand-400 hover:underline">
                        {entry.marketId}
                      </Link>
                    </div>

                    {/* Resolution log detail */}
                    {entry.resolutionLog && (
                      <details className="text-xs">
                        <summary className="text-gray-500 cursor-pointer hover:text-gray-300 transition-colors">
                          Raw resolution data
                        </summary>
                        <pre className="glass mt-2 p-3 rounded-lg text-gray-400 overflow-x-auto">
                          {JSON.stringify(entry.resolutionLog, null, 2)}
                        </pre>
                      </details>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Summary stats */}
      {log.length > 0 && (
        <div className="glass p-5 grid grid-cols-2 md:grid-cols-3 gap-5 text-center">
          <div>
            <p className="text-2xl font-bold text-white">{log.length}</p>
            <p className="text-xs text-gray-400 mt-1">Markets Resolved</p>
          </div>
          <div>
            <p className="text-2xl font-bold font-mono text-brand-300">
              {fmtUCT(log.reduce((s, e) => s + BigInt(e.totalPaidOut), 0n).toString())}
            </p>
            <p className="text-xs text-gray-400 mt-1">Total UCT Paid Out</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-white">
              {log.reduce((s, e) => s + e.participantCount, 0)}
            </p>
            <p className="text-xs text-gray-400 mt-1">Total Participants</p>
          </div>
        </div>
      )}
    </div>
  );
}
