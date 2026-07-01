import { useEffect, useState } from 'react';

interface CountdownTimerProps {
  targetMs: number;
  label?: string;
  onExpired?: () => void;
}

function pad(n: number) {
  return String(n).padStart(2, '0');
}

export function CountdownTimer({ targetMs, label = 'Closes in', onExpired }: CountdownTimerProps) {
  const [remaining, setRemaining] = useState(Math.max(0, targetMs - Date.now()));

  useEffect(() => {
    if (remaining <= 0) {
      onExpired?.();
      return;
    }

    const interval = setInterval(() => {
      const r = Math.max(0, targetMs - Date.now());
      setRemaining(r);
      if (r === 0) {
        clearInterval(interval);
        onExpired?.();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [targetMs, onExpired, remaining]);

  if (remaining <= 0) {
    return (
      <div className="flex items-center gap-1.5 text-gray-500 text-xs">
        <span className="w-1.5 h-1.5 rounded-full bg-gray-500" />
        <span>Expired</span>
      </div>
    );
  }

  const totalSeconds = Math.floor(remaining / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const isUrgent = remaining < 5 * 60 * 1000; // last 5 minutes

  return (
    <div className="flex items-center gap-1.5">
      <span className={`w-1.5 h-1.5 rounded-full animate-pulse ${isUrgent ? 'bg-no-400' : 'bg-yes-500'}`} />
      <span className={`text-xs font-medium ${isUrgent ? 'text-no-400' : 'text-gray-400'}`}>
        {label}:
      </span>
      <span className={`font-mono text-xs font-semibold ${isUrgent ? 'text-no-300' : 'text-white'}`}>
        {days > 0 ? `${days}d ` : ''}{pad(hours)}:{pad(minutes)}:{pad(seconds)}
      </span>
    </div>
  );
}
