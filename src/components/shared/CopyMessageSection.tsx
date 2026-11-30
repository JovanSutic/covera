import type { ReactNode } from "react";
import { Copy } from "lucide-react";
import { toast } from "sonner";

import { ActionButton } from "@/components/shared/ActionButton";
import { SectionCard } from "@/components/shared/SectionCard";

export interface CopyMessageBodyProps {
  /** The text to show and copy. */
  message: string;
  /** An already-translated accessible name for the textarea. */
  label: string;
  /** Already-translated copy control label. */
  copyLabel: string;
  /** Already-translated toast copy, on success. */
  copySuccess: string;
  /** Already-translated toast copy, on failure. */
  copyError: string;
  /** Optional guidance, rendered below the text and above the copy control. */
  hint?: string;
  /** Textarea rows. Defaults to 10. */
  rows?: number;
  /** Optional secondary action rendered beside the copy control. */
  action?: ReactNode;
}

/**
 * The message, its guidance and its copy control — everything the "message + copy"
 * pattern puts inside its card, and nothing that needs a card of its own.
 *
 * It takes an ALREADY-BUILT message and ALREADY-TRANSLATED strings: the incident's
 * text is assembled from the claim's items, the guest's from the inspection link's
 * template, so this has nothing to translate or compute. It owns only the clipboard
 * write and its toast.
 *
 * The body is separate from `CopyMessageSection`'s card because the reservation page's
 * Guest inspection section renders it INSIDE its own card, under its own heading: there
 * the message is one part of a section — the part that only exists once a link has been
 * minted — rather than a section of its own. Two layouts, one clipboard write and one
 * set of strings.
 */
export function CopyMessageBody({
  message,
  label,
  copyLabel,
  copySuccess,
  copyError,
  hint,
  rows = 10,
  action,
}: CopyMessageBodyProps) {
  const copyMessage = async () => {
    try {
      await navigator.clipboard.writeText(message);
      toast.success(copySuccess);
    } catch {
      toast.error(copyError);
    }
  };

  return (
    <>
      <textarea
        readOnly
        rows={rows}
        value={message}
        aria-label={label}
        className="w-full resize-y rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs text-gray-700 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-300"
      />

      {hint && (
        <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">{hint}</p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <ActionButton
          variant="info"
          size="md"
          icon={<Copy className="h-4 w-4 shrink-0" />}
          label={copyLabel}
          onClick={copyMessage}
        />
        {action}
      </div>
    </>
  );
}

interface CopyMessageSectionProps extends Omit<CopyMessageBodyProps, "label"> {
  /** Already-translated section title — and the textarea's accessible name. */
  title: string;
}

/**
 * The "message + copy" pattern as a self-contained section, for callers whose message
 * IS the section (the incident page's Request text).
 */
export function CopyMessageSection({ title, ...body }: CopyMessageSectionProps) {
  return (
    <SectionCard title={title}>
      <CopyMessageBody label={title} {...body} />
    </SectionCard>
  );
}
