import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import type { SystemStatus } from '../types';
import { fetchSystemStatus } from '../api/client';

export default function HomePage() {
  const [status, setStatus] = useState<SystemStatus | null>(null);

  useEffect(() => {
    fetchSystemStatus().then(setStatus).catch(() => null);
  }, []);

  const features = [
    { icon: '🔮', title: 'On-Chain Identity', desc: 'Every player gets a Unicity ID nametag — your on-chain identity tied to a real cryptographic keypair.' },
    { icon: '💰', title: 'Real Stakes', desc: 'Bet UCT testnet tokens on YES/NO outcomes. Every stake is a real blockchain transaction on Unicity Testnet v2.' },
    { icon: '🤖', title: 'Autonomous Settlement', desc: 'The Resolver Agent automatically settles markets and pays out winners — no human button-pressing, fully agentic.' },
    { icon: '🔍', title: 'Provably Fair', desc: 'Outcomes are determined by a cryptographically-secure RNG with a public seed — anyone can audit the result.' },
  ];

  return (
    <div className="min-h-screen">
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-radial from-brand-900/30 via-transparent to-transparent" />
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-24 text-center relative">
          <div className="inline-flex items-center gap-2 glass px-4 py-2 rounded-full text-xs text-brand-300 mb-8 border border-brand-500/30">
            <div className="w-1.5 h-1.5 rounded-full bg-yes-500 animate-pulse" />
            Live on Unicity Testnet v2 · Unicity Builder Program — Track Games
          </div>

          <h1 className="text-5xl sm:text-7xl font-extrabold text-white leading-tight mb-6">
            Predict.{' '}
            <span className="bg-gradient-to-r from-brand-400 to-brand-300 bg-clip-text text-transparent text-glow">
              Stake.
            </span>{' '}
            Win.
          </h1>

          <p className="text-xl text-gray-400 max-w-2xl mx-auto mb-10 leading-relaxed">
            The first fully autonomous prediction market on <strong className="text-white">Unicity Testnet v2</strong>.
            Markets settle automatically — no admin, no delay, just code.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link to="/markets" id="cta-markets" className="btn-primary text-lg px-8 py-4">
              🚀 View Markets
            </Link>
            <Link to="/onboarding" id="cta-connect" className="btn-ghost text-lg px-8 py-4 border border-surface-500">
              Connect Wallet →
            </Link>
          </div>

          {/* Live system stats */}
          {status && (
            <div className="mt-12 grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-2xl mx-auto">
              {[
                { label: 'Open Markets', value: status.stats.openMarkets, color: 'text-yes-400' },
                { label: 'Resolved', value: status.stats.resolvedMarkets, color: 'text-brand-300' },
                { label: 'Total Markets', value: status.stats.totalMarkets, color: 'text-white' },
                { label: 'UCT Balance', value: status.agent.balance.find(b => b.symbol === 'UCT')?.amount
                    ? (Number(status.agent.balance.find(b => b.symbol === 'UCT')!.amount) / 1e6).toFixed(0)
                    : '—', color: 'text-brand-300' },
              ].map(s => (
                <div key={s.label} className="glass px-4 py-3 rounded-xl text-center">
                  <p className={`text-2xl font-extrabold ${s.color}`}>{s.value}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Features */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <h2 className="text-3xl font-extrabold text-white text-center mb-12">
          How It <span className="text-brand-400">Works</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((f, i) => (
            <div key={i} className="glass-hover p-6 text-center animate-slide-up" style={{ animationDelay: `${i * 100}ms` }}>
              <div className="text-4xl mb-4">{f.icon}</div>
              <h3 className="font-bold text-white mb-2">{f.title}</h3>
              <p className="text-sm text-gray-400 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Agent info */}
      {status?.agent && (
        <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
          <div className="glass p-6 rounded-2xl border border-brand-500/20">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center text-2xl shrink-0">
                🤖
              </div>
              <div className="flex-1">
                <p className="font-semibold text-white">Market Agent — @{status.agent.nametag ?? 'spherepredict'}</p>
                <p className="text-xs text-gray-400 mono mt-0.5 break-all">{status.agent.address}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-500">Escrow balance</p>
                <p className="font-mono font-bold text-brand-300">
                  {status.agent.balance.find(b => b.symbol === 'UCT')
                    ? (Number(status.agent.balance.find(b => b.symbol === 'UCT')!.amount) / 1e6).toFixed(2)
                    : '—'} UCT
                </p>
              </div>
            </div>
            <div className="mt-4 text-xs text-gray-500 leading-relaxed">
              The Market Agent holds all bet funds in escrow and automatically distributes winnings when markets resolve.
              It runs 24/7 without any human intervention — true autonomous agent behavior.
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
