import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "brand-mark inline-flex shrink-0 items-center justify-center rounded-xl",
        className,
      )}
      aria-hidden="true"
    >
      <svg viewBox="0 0 32 32" fill="none" className="h-7 w-7">
        <path
          d="M5 27V9L13 5V27M19 27V5L27 9V27M4 27H28"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M13 17H19" stroke="#79e1d2" strokeWidth="3" />
        <path
          d="M8.5 12V14M8.5 18V20M23.5 12V14M23.5 18V20"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}
