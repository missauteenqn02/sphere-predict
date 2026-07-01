import { useState } from 'react';
import type { Market } from '../types';
import { useWallet } from '../context/WalletContext';
import { createBetIntent } from '../api/client';
import { payPaymentRequest } from '../lib/sphereClient';

interface BetFormProps {
  market: Market;
  onBetPlaced?: () => void;
}

type Step = 'form' | 'paying' | 'waiting' | 'done' | 'error';

export function BetForm({ market, onBetPlaced }: BetFormProps) {
  const { identity, sphereRef, isConnected } = useWallet();
  const [side, setSide] = useState<'YES' | 'NO' | null>(null);
  const [amount, setAmount] = useState('');
  const [step, setStep] = useState<Step>('form');
  const [errorMsg, setErrorMsg] = useState('');
  const [paymentRequestId, setPaymentRequestId] = useState('');
  const [txInfo, setTxInfo] = useState('');

  const amountUCT = parseFloat(amount) || 0;
  const amountBase = Math.floor(amountUCT * 1_000_000);

  // Estimated payout preview (pari-mutuel approximation)
  function estimatedPayout(): string {
    if (!side || amountBase <= 0) return '—';
    const yes = BigInt(market.totalYesStake);
    const no = BigInt(market.totalNoStake);
    const betAmt = BigInt(amountBase);
    const [winPool, losePool] = side === 'YES' ? [yes + betAmt, no] : [no + betAmt, yes];
    if (winPool === 0n) return '—';
    const share = (betAmt * losePool) / winPool;
    const total = betAmt + share;
    return (Number(total) / 1_000_000).toFixed(2);
  }

  async function handleSubmit() {
    if (!side || amountBase <= 0 || !isConnected || !identity) return;
    setStep('paying');
    setErrorMsg('');

    try {
      // 1. Request payment request from backend
      const result = await createBetIntent(market.id, {
        side,
        amount: amountBase.toString(),
        playerNametag: identity.nametag ?? '',
        playerAddress: identity.directAddress,
      });

      const reqId = result.bet.paymentRequestId;
      setPaymentRequestId(reqId);
      setStep('waiting');

      // 2. Pay the payment request from player's wallet
      if (sphereRef.current) {
        await payPaymentRequest(sphereRef.current, reqId);
        setStep('done');
        setTxInfo(reqId);
        onBetPlaced?.();
      } else {
        // Fallback: show request ID for manual payment via Sphere wallet app
        setStep('waiting');
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unknown error');
      setStep('error');
    }
  }

  if (market.status !== 'OPEN') {
    return (
      <div className="glass p-5 text-center text-gray-400 text-sm">
        Betting is closed for this market.
      </div>
    );
  }

  if (!isConnected) {
    return (
      <div className="glass p-5 text-center">
        <p className="text-gray-400 text-sm mb-3">Connect your wallet to place a bet</p>
        <a href="/onboarding" className="btn-primary text-sm">Connect Wallet</a>
      </div>
    );
  }

  if (step === 'done') {
    return (
      <div className="glass p-6 text-center space-y-3 animate-fade-in">
        <div className="text-4xl">🎉</div>
        <p className="font-semibold text-yes-400">Bet Confirmed!</p>
        <p className="text-sm text-gray-400">
          Your stake is in the escrow pool. Results will be automatically settled at resolution time.
        </p>
        <p className="mono">req: {txInfo.slice(0, 20)}...</p>
        <button onClick={() => { setStep('form'); setSide(null); setAmount(''); }}
          className="btn-ghost text-sm w-full">
          Place Another Bet
        </button>
      </div>
    );
  }

  if (step === 'waiting' && paymentRequestId) {
    return (
      <div className="glass p-6 space-y-4 animate-fade-in">
        <p className="font-semibold text-yellow-400 text-center">⏳ Awaiting Payment</p>
        <p className="text-sm text-gray-400 text-center">
          A payment request was sent to your Sphere wallet. Please approve it to confirm your bet.
        </p>
        <div className="glass p-3 rounded-lg">
          <p className="text-xs text-gray-500 mb-1">Payment Request ID:</p>
          <p className="mono break-all">{paymentRequestId}</p>
        </div>
        <p className="text-xs text-gray-500 text-center">
          If you have the Sphere extension, check your wallet for the request. Otherwise, use the request ID above.
        </p>
        <button onClick={() => setStep('form')} className="btn-ghost text-sm w-full">Cancel</button>
      </div>
    );
  }

  return (
    <div className="glass p-5 space-y-5 animate-fade-in">
      <h3 className="font-bold text-white">Place Your Bet</h3>

      {/* Side Selection */}
      <div>
        <p className="text-xs text-gray-400 mb-2 font-medium uppercase tracking-wider">Your Prediction</p>
        <div className="grid grid-cols-2 gap-3">
          <button
            id="bet-yes"
            onClick={() => setSide('YES')}
            className={`py-3 rounded-xl font-bold text-sm transition-all duration-200 border ${
              side === 'YES'
                ? 'bg-yes-600/30 border-yes-500 text-yes-300 shadow-lg shadow-yes-500/20'
                : 'border-surface-500 text-gray-400 hover:border-yes-500/50 hover:text-yes-400'
            }`}
          >
            ✅ YES
          </button>
          <button
            id="bet-no"
            onClick={() => setSide('NO')}
            className={`py-3 rounded-xl font-bold text-sm transition-all duration-200 border ${
              side === 'NO'
                ? 'bg-no-600/30 border-no-500 text-no-300 shadow-lg shadow-no-500/20'
                : 'border-surface-500 text-gray-400 hover:border-no-500/50 hover:text-no-400'
            }`}
          >
            ❌ NO
          </button>
        </div>
      </div>

      {/* Amount */}
      <div>
        <label className="text-xs text-gray-400 mb-2 font-medium uppercase tracking-wider block">
          Amount (UCT)
        </label>
        <div className="relative">
          <input
            id="bet-amount"
            type="number"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            placeholder="0.00"
            className="input pr-16"
          />
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-gray-400 font-semibold">UCT</span>
        </div>
        <div className="flex gap-2 mt-2">
          {['1', '5', '10', '50'].map(v => (
            <button key={v} onClick={() => setAmount(v)}
              className="glass px-2.5 py-1 text-xs text-gray-400 hover:text-white rounded-md transition-colors">
              {v}
            </button>
          ))}
        </div>
      </div>

      {/* Estimated Payout */}
      {side && amountBase > 0 && (
        <div className="glass p-3 rounded-lg space-y-1 animate-fade-in">
          <div className="flex justify-between text-xs text-gray-400">
            <span>Your stake</span>
            <span className="font-mono">{amountUCT.toFixed(2)} UCT</span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-gray-400">Est. payout if {side} wins</span>
            <span className="font-mono font-semibold text-brand-300">{estimatedPayout()} UCT</span>
          </div>
          <p className="text-xs text-gray-600 pt-1">* Estimate based on current pool. Final payout depends on total stakes at close.</p>
        </div>
      )}

      {/* Error */}
      {step === 'error' && (
        <div className="glass p-3 rounded-lg text-no-400 text-sm text-center">
          ❌ {errorMsg}
        </div>
      )}

      {/* Submit */}
      <button
        id="bet-submit"
        onClick={handleSubmit}
        disabled={!side || amountBase <= 0 || step === 'paying'}
        className={`w-full py-3 rounded-xl font-bold text-sm transition-all ${
          side === 'YES' ? 'btn-yes' : side === 'NO' ? 'btn-no' : 'btn-primary'
        }`}
      >
        {step === 'paying' ? '⏳ Sending Request...' : `Bet ${amountUCT.toFixed(2)} UCT on ${side ?? '...'}`}
      </button>
    </div>
  );
}
