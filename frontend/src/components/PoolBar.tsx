interface PoolBarProps {
  yesStake: string;
  noStake: string;
  outcome?: 'YES' | 'NO';
  showAmounts?: boolean;
}

export function PoolBar({ yesStake, noStake, outcome, showAmounts = true }: PoolBarProps) {
  const yes = BigInt(yesStake || '0');
  const no = BigInt(noStake || '0');
  const total = yes + no;

  const yesPct = total === 0n ? 50 : Number((yes * 100n) / total);
  const noPct = 100 - yesPct;

  const fmtUCT = (v: bigint) => (Number(v) / 1_000_000).toFixed(2);

  return (
    <div className="space-y-2">
      {/* Labels */}
      <div className="flex justify-between text-xs font-semibold">
        <div className={`flex items-center gap-1.5 ${outcome === 'YES' ? 'text-yes-300' : outcome === 'NO' ? 'text-gray-500' : 'text-yes-400'}`}>
          {outcome === 'YES' && <span>✓</span>}
          <span>YES</span>
          <span className="font-mono text-gray-400">{yesPct}%</span>
        </div>
        <div className={`flex items-center gap-1.5 ${outcome === 'NO' ? 'text-no-300' : outcome === 'YES' ? 'text-gray-500' : 'text-no-400'}`}>
          <span className="font-mono text-gray-400">{noPct}%</span>
          <span>NO</span>
          {outcome === 'NO' && <span>✓</span>}
        </div>
      </div>

      {/* Bar */}
      <div className="h-2 bg-surface-600 rounded-full overflow-hidden flex">
        <div
          className="pool-bar-yes"
          style={{ width: `${yesPct}%` }}
        />
        <div
          className="pool-bar-no flex-1"
        />
      </div>

      {/* Amounts */}
      {showAmounts && (
        <div className="flex justify-between text-xs text-gray-500 font-mono">
          <span>{fmtUCT(yes)} UCT</span>
          <span>{fmtUCT(no)} UCT</span>
        </div>
      )}
    </div>
  );
}
