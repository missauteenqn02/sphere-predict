import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '../context/WalletContext';
import { initBrowserWallet, registerNametag, getBalance, mintTestTokens } from '../lib/sphereClient';
import { claimFaucet } from '../api/client';

type Step = 'choose' | 'creating' | 'register' | 'funding' | 'done' | 'error';

export default function OnboardingPage() {
  const navigate = useNavigate();
  const { connect, setBalance, sphereRef } = useWallet();
  const [step, setStep] = useState<Step>('choose');
  const [nametag, setNametag] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [generatedMnemonic, setGeneratedMnemonic] = useState('');

  async function handleCreateWallet() {
    setStep('creating');
    setError('');
    setStatus('Connecting to Unicity Testnet v2...');

    try {
      const result = await initBrowserWallet();
      sphereRef.current = result.sphere;

      if (result.created && result.generatedMnemonic) {
        setGeneratedMnemonic(result.generatedMnemonic);
      }

      setStatus('Wallet ready!');
      connect(result.identity);
      setStep('register');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
      setStep('error');
    }
  }

  async function handleRegisterNametag() {
    if (!nametag.trim() || !sphereRef.current) return;
    setStatus('Registering nametag on Unicity Testnet v2...');

    try {
      await registerNametag(sphereRef.current, nametag.trim());
      connect({
        ...(sphereRef.current as { identity?: { directAddress?: string; chainPubkey?: string } }).identity
          ? {
              directAddress: (sphereRef.current as { identity: { directAddress?: string } }).identity.directAddress ?? '',
              chainPubkey: (sphereRef.current as { identity: { chainPubkey?: string } }).identity.chainPubkey,
            }
          : { directAddress: '' },
        nametag: nametag.trim(),
      });
      setStep('funding');
      setStatus('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
      // Non-fatal — nametag may already exist, continue to funding
      setStep('funding');
    }
  }

  async function handleGetTestTokens() {
    if (!sphereRef.current) return;
    setStatus('Minting UCT testnet tokens...');

    try {
      const mintResult = await mintTestTokens(sphereRef.current, 1_000_000n); // 1 UCT
      if (mintResult.success) {
        const bal = await getBalance(sphereRef.current);
        setBalance(bal);
      }
    } catch {
      // Ignore mint errors — try faucet
    }

    // Also claim from backend faucet
    try {
      const identity = (sphereRef.current as { identity?: { directAddress?: string; nametag?: string } }).identity;
      if (identity?.directAddress) {
        await claimFaucet(identity.directAddress, nametag.trim() || identity.nametag);
        const bal = await getBalance(sphereRef.current);
        setBalance(bal);
      }
    } catch {
      // Ignore faucet errors
    }

    setStep('done');
    setStatus('');
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        {/* Hero */}
        <div className="text-center mb-10 animate-fade-in">
          <div className="text-6xl mb-4">🔮</div>
          <h1 className="text-4xl font-extrabold text-white text-glow mb-2">
            Sphere<span className="text-brand-400">Predict</span>
          </h1>
          <p className="text-gray-400 text-lg">
            On-chain prediction markets powered by Unicity Testnet v2
          </p>
          <div className="flex items-center justify-center gap-2 mt-4">
            <div className="w-2 h-2 rounded-full bg-yes-500 animate-pulse" />
            <span className="text-xs text-gray-500">Live on Unicity Testnet v2 · Autonomous Settlement</span>
          </div>
        </div>

        {/* Steps */}
        <div className="glass p-8 space-y-6 animate-slide-up">

          {/* Step: Choose wallet mode */}
          {step === 'choose' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-white text-center">Connect Your Wallet</h2>
              <p className="text-sm text-gray-400 text-center">
                Create an in-browser Sphere wallet to start predicting.
                Your wallet is stored locally in your browser.
              </p>

              <button
                id="create-browser-wallet"
                onClick={handleCreateWallet}
                className="btn-primary w-full py-4 text-base"
              >
                🌐 Create In-Browser Wallet
              </button>

              <div className="divider" />

              <div className="glass p-4 rounded-xl space-y-2">
                <p className="text-xs font-semibold text-gray-300">What you'll get:</p>
                <ul className="space-y-1.5 text-xs text-gray-400">
                  <li>✅ On-chain identity (Unicity ID / nametag)</li>
                  <li>✅ UCT testnet tokens for betting</li>
                  <li>✅ Automatic settlement — no gas, no manual claims</li>
                  <li>✅ Winnings sent directly to your wallet by the agent</li>
                </ul>
              </div>

              <p className="text-xs text-gray-600 text-center">
                Already have a Sphere wallet?{' '}
                <a href="https://sphere.unicity.network" target="_blank" rel="noreferrer"
                  className="text-brand-400 hover:underline">
                  Install the extension
                </a>
              </p>
            </div>
          )}

          {/* Step: Creating */}
          {step === 'creating' && (
            <div className="text-center space-y-4 py-4">
              <div className="text-4xl animate-spin">⚙️</div>
              <p className="font-semibold text-white">{status}</p>
              <p className="text-sm text-gray-400">Connecting to Unicity Testnet v2...</p>
            </div>
          )}

          {/* Step: Register nametag */}
          {step === 'register' && (
            <div className="space-y-5">
              <div className="text-center">
                <div className="text-3xl mb-2">🏷️</div>
                <h2 className="text-xl font-bold text-white">Choose Your Nametag</h2>
                <p className="text-sm text-gray-400 mt-1">
                  Your nametag is your on-chain identity. Other players will see this.
                </p>
              </div>

              {generatedMnemonic && (
                <div className="glass p-4 rounded-xl border border-yellow-500/30">
                  <p className="text-xs font-bold text-yellow-400 mb-2">⚠️ Save Your Recovery Phrase!</p>
                  <p className="font-mono text-xs text-yellow-200 break-all">{generatedMnemonic}</p>
                  <p className="text-xs text-gray-500 mt-2">This is shown only once. Store it safely.</p>
                </div>
              )}

              <div>
                <label className="text-xs text-gray-400 mb-2 block font-medium uppercase tracking-wider">
                  Nametag (letters, numbers, hyphens only)
                </label>
                <input
                  id="nametag-input"
                  type="text"
                  value={nametag}
                  onChange={e => setNametag(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                  placeholder="e.g. alice, crypto-whale, predictor42"
                  className="input"
                  maxLength={32}
                />
              </div>

              {error && <p className="text-no-400 text-sm text-center">{error}</p>}

              <button
                id="register-nametag-btn"
                onClick={handleRegisterNametag}
                disabled={!nametag.trim()}
                className="btn-primary w-full py-3"
              >
                Register @{nametag || 'nametag'}
              </button>

              <button onClick={() => setStep('funding')} className="btn-ghost text-sm w-full">
                Skip (use address)
              </button>
            </div>
          )}

          {/* Step: Get tokens */}
          {step === 'funding' && (
            <div className="space-y-5">
              <div className="text-center">
                <div className="text-3xl mb-2">💰</div>
                <h2 className="text-xl font-bold text-white">Get Testnet UCT</h2>
                <p className="text-sm text-gray-400 mt-1">
                  You need UCT testnet tokens to place bets. Get some for free!
                </p>
              </div>

              <div className="glass p-4 rounded-xl space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Faucet amount</span>
                  <span className="font-mono text-brand-300">1.00 UCT</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Self-mint (bonus)</span>
                  <span className="font-mono text-brand-300">1.00 UCT</span>
                </div>
                <div className="divider" />
                <div className="flex justify-between text-sm font-bold">
                  <span className="text-white">Total</span>
                  <span className="font-mono text-yes-400">~2.00 UCT</span>
                </div>
              </div>

              {status && <p className="text-center text-sm text-brand-300 animate-pulse">{status}</p>}

              <button
                id="get-tokens-btn"
                onClick={handleGetTestTokens}
                className="btn-primary w-full py-3"
              >
                Get Free UCT Tokens
              </button>
            </div>
          )}

          {/* Step: Done */}
          {step === 'done' && (
            <div className="text-center space-y-5 py-2">
              <div className="text-5xl">🎉</div>
              <h2 className="text-2xl font-bold text-yes-400">You're all set!</h2>
              <p className="text-gray-400">
                Your wallet is connected and funded. Start predicting!
              </p>
              <div className="flex gap-3">
                <button
                  id="go-to-markets"
                  onClick={() => navigate('/markets')}
                  className="btn-primary flex-1 py-3"
                >
                  View Markets →
                </button>
              </div>
            </div>
          )}

          {/* Step: Error */}
          {step === 'error' && (
            <div className="text-center space-y-4">
              <div className="text-4xl">❌</div>
              <p className="text-no-400 font-semibold">Connection Failed</p>
              <p className="text-sm text-gray-400">{error}</p>
              <button onClick={() => { setStep('choose'); setError(''); }} className="btn-ghost w-full">
                Try Again
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
