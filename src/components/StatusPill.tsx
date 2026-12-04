type PillVariant = 'green' | 'amber' | 'grey' | 'purple' | 'red';

const VARIANT_CLASSES: Record<PillVariant, { wrap: string; dot: string }> = {
  green: {
    wrap: 'bg-academy-pill-greenBg text-academy-pill-greenText border border-emerald-500/20',
    dot: 'bg-[#6ee7a0]',
  },
  amber: {
    wrap: 'bg-academy-pill-amberBg text-academy-pill-amberText border border-amber-400/20',
    dot: 'bg-[#fcd34d]',
  },
  grey: {
    wrap: 'bg-academy-pill-greyBg text-academy-pill-greyText border border-white/10',
    dot: 'bg-[#c0bbd0]',
  },
  purple: {
    wrap: 'bg-academy-pill-purpleBg text-academy-pill-purpleText border border-academy-primary/25',
    dot: 'bg-[#c4b5fd]',
  },
  red: {
    wrap: 'bg-academy-pill-redBg text-academy-pill-redText border border-red-400/25',
    dot: 'bg-[#fca5a5]',
  },
};

export function StatusPill({
  label,
  variant,
  className = '',
}: {
  label: string;
  variant: PillVariant;
  className?: string;
}) {
  const styles = VARIANT_CLASSES[variant];
  return (
    <span
      className={`inline-flex items-center gap-1.5 h-6 px-[10px] py-0 rounded-full text-xs font-semibold leading-none whitespace-nowrap w-fit ${styles.wrap} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${styles.dot}`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function statusToPill(status: string): { label: string; variant: PillVariant } {
  switch (status) {
    case 'VERIFIED':
      return { label: 'Verified', variant: 'green' };
    case 'ACTIVE':
      return { label: 'Active', variant: 'green' };
    case 'COVERED':
      return { label: 'Covered', variant: 'green' };
    case 'LIVE':
      return { label: 'Live now', variant: 'green' };
    case 'SUBMITTED':
      return { label: 'Submitted', variant: 'amber' };
    case 'PENDING':
      return { label: 'Pending', variant: 'amber' };
    case 'STARTING_SOON':
      return { label: 'Starting soon', variant: 'amber' };
    case 'INACTIVE':
      return { label: 'Inactive', variant: 'grey' };
    case 'COMPLETED':
      return { label: 'Completed', variant: 'grey' };
    case 'UPCOMING':
      return { label: 'Upcoming', variant: 'purple' };
    case 'SCHEDULED':
      return { label: 'Scheduled', variant: 'purple' };
    case 'CANCELLED':
      return { label: 'Cancelled', variant: 'red' };
    case 'ENDED':
      return { label: 'Ended', variant: 'grey' };
    case 'IMPORTANT':
      return { label: 'Important', variant: 'red' };
    case 'LOCKED':
      return { label: 'Locked', variant: 'red' };
    default:
      return { label: status, variant: 'purple' };
  }
}
