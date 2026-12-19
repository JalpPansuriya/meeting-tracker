interface LineArtProps {
  variant: "todo" | "progress" | "done" | "filtered";
  className?: string;
}

/**
 * Small monochrome line drawings for empty states. Drawn in currentColor so
 * they inherit the page tokens in both themes.
 */
export function LineArt({ variant, className = "h-16 w-24" }: LineArtProps) {
  return (
    <svg
      viewBox="0 0 120 80"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M42 12h27l11 11v43H42z" />
      <path d="M69 12v11h11" />
      <path d="M50 30h19M50 38h14M50 46h20M50 54h11" opacity="0.55" />

      {variant === "todo" && (
        <>
          <path d="M82 70L89.8 66.4L103.9 52.3L99.7 48.1L85.6 62.2Z" />
          <path d="M99.7 48.1l3.4-3.4a1.5 1.5 0 0 1 2.1 0l1.6 1.6a1.5 1.5 0 0 1 0 2.1l-3.4 3.4" />
          <path d="M82 70l2.2-7.4" opacity="0.55" />
        </>
      )}

      {variant === "progress" && (
        <>
          <circle cx="96" cy="54" r="12" />
          <path d="M96 47v7l4.5 3" />
        </>
      )}

      {variant === "done" && (
        <>
          <circle cx="96" cy="54" r="12" />
          <path d="M90.5 54.2l4 4 8.3-8.4" />
        </>
      )}

      {variant === "filtered" && (
        <>
          <circle cx="94" cy="52" r="10" />
          <path d="M101.2 59.2L109 67" />
        </>
      )}
    </svg>
  );
}
