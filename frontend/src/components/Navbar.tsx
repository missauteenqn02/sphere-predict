import { Link, useLocation } from 'react-router-dom';
import { useWallet } from '../context/WalletContext';

export function Navbar() {
  const { isConnected, identity, balance } = useWallet();
  const location = useLocation();

  const navLinks = [
    { to: '/markets', label: '📊 Markets' },
    { to: '/my-bets', label: '🎯 My Bets' },
    { to: '/resolution-log', label: '📜 Resolution Log' },
  ];

  return (
    <nav className="sticky top-0 z-50 border-b border-surface-600/50 backdrop-blur-xl bg-surface-900/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 group">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center text-lg shadow-lg group-hover:shadow-brand-500/30 transition-all">
              🔮
            </div>
            <span className="font-bold text-lg text-white">
              Sphere<span className="text-brand-400">Predict</span>
            </span>
          </Link>

          {/* Nav Links */}
          <div className="hidden md:flex items-center gap-1">
            {navLinks.map(link => (
              <Link
                key={link.to}
                to={link.to}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                  location.pathname.startsWith(link.to)
                    ? 'bg-brand-600/20 text-brand-300 border border-brand-500/30'
                    : 'text-gray-400 hover:text-white hover:bg-surface-700'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </div>

          {/* Wallet Status */}
          <div className="flex items-center gap-3">
            {isConnected ? (
              <div className="flex items-center gap-2">
                <div className="glass px-3 py-1.5 flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-yes-500 animate-pulse" />
                  <span className="text-xs font-mono text-yes-400">
                    @{identity?.nametag ?? identity?.directAddress?.slice(0, 12) + '...'}
                  </span>
                </div>
                <div className="glass px-3 py-1.5">
                  <span className="text-xs font-semibold text-brand-300">
                    {(parseInt(balance) / 1_000_000).toFixed(2)} UCT
                  </span>
                </div>
              </div>
            ) : (
              <Link to="/onboarding" className="btn-primary text-sm">
                Connect Wallet
              </Link>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
