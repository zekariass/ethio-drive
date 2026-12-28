import { cn } from '@/lib/utils';

/** Zey Drive mark: a steering wheel in the flag's colours with a road through it (store-assets/brand). */
export function LogoMark({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a small static SVG, nothing to optimise
    <img src="/logo.svg?v=2" alt="" width={48} height={48} className={cn('size-9 shrink-0', className)} />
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
