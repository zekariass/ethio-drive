import { cn } from '@/lib/utils';

/** Zey Drive mark: an emerald tile with a road curving to an amber horizon. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={cn('size-9 shrink-0', className)}>
      <rect width="48" height="48" rx="14" fill="#047857" />
      <path d="M14 38 C 20 30, 28 26, 34 12" stroke="#ECFDF5" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M14 38 C 20 30, 28 26, 34 12" stroke="#047857" strokeWidth="1.4" strokeDasharray="3 3.2" strokeLinecap="round" fill="none" />
      <circle cx="35" cy="11" r="4" fill="#F59E0B" />
    </svg>
  );
}

interface LogoProps {
  className?: string;
  markClassName?: string;
  /** Show the Amharic wordmark under the Latin one. */
  showAmharic?: boolean;
}

export function Logo({ className, markClassName, showAmharic = true }: LogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark className={markClassName} />
      <span className="flex flex-col leading-none">
        <span className="text-base font-bold tracking-tight text-foreground">Zey Drive</span>
        {showAmharic && <span className="mt-1 text-[11px] font-semibold text-muted-foreground">ዜይ ድራይቭ</span>}
      </span>
    </span>
  );
}
