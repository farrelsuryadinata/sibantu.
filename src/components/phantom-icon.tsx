import { cn } from "@/lib/utils";

/** Phantom's ghost mark, drawn inline so it follows the theme token. */
export function PhantomIcon({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-grid size-5 shrink-0 place-items-center rounded-md bg-phantom text-phantom-foreground",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" className="size-[70%]" fill="currentColor">
        <path d="M12 3.5c-4.6 0-8.2 3.6-8.2 8.3v7.1c0 .9 1 1.4 1.7.8l1.4-1.2c.4-.3.9-.3 1.3 0l1.5 1.3c.4.3.9.3 1.3 0l1.5-1.3c.4-.3.9-.3 1.3 0l1.5 1.3c.4.3.9.3 1.3 0l1.4-1.2c.7-.6 1.7-.1 1.7.8v-7.6c0-4.7-3.6-8.3-8.7-8.3Zm-2.6 9.3c-.7 0-1.2-.8-1.2-1.8s.5-1.8 1.2-1.8 1.2.8 1.2 1.8-.5 1.8-1.2 1.8Zm4.6 0c-.7 0-1.2-.8-1.2-1.8s.5-1.8 1.2-1.8 1.2.8 1.2 1.8-.5 1.8-1.2 1.8Z" />
      </svg>
    </span>
  );
}
