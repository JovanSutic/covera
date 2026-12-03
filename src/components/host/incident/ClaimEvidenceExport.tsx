import { useTranslation } from "react-i18next";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import Button from "@/components/formItems/Button";
import {
  fetchEvidenceArchive,
  saveBlob,
} from "@/lib/helpers/incidentEvidenceDownload";

interface ClaimEvidenceExportProps {
  incidentId: string;
  hasEvidence: boolean;
}

/**
 * D20/D21/D37 (pre-launch prep): hands the claim's evidence to the host as one named zip.
 *
 * `hasEvidence` is the CALLER's answer, not this component's — the page already holds the
 * claim and its items, so re-deriving it here would be a second read of the same fact (D20).
 *
 * The blob goes to the browser untouched: no canvas, no `createImageBitmap`, no re-encode.
 * The archive's whole value is that the stored bytes — and the EXIF in them — arrive as they
 * were saved (invariant 11).
 */
export function ClaimEvidenceExport({
  incidentId,
  hasEvidence,
}: ClaimEvidenceExportProps): React.JSX.Element {
  const { t } = useTranslation("host");

  const exportMutation = useMutation({
    mutationFn: () => fetchEvidenceArchive(incidentId),
    onSuccess: ({ blob, fileName }) => {
      saveBlob(blob, fileName);
      toast.success(t("claimEvidenceExport.toast.success"));
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  return (
    <div>
      <Button
        type="button"
        variant="secondary"
        disabled={!hasEvidence}
        isLoading={exportMutation.isPending}
        onClick={() => exportMutation.mutate()}
      >
        {exportMutation.isPending
          ? t("claimEvidenceExport.preparing")
          : t("claimEvidenceExport.button")}
      </Button>

      {!hasEvidence && (
        <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
          {t("claimEvidenceExport.needsPhotos")}
        </p>
      )}
    </div>
  );
}
