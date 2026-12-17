import { useMemo, useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  postInspectionsByIdFlags,
  postInspectionsByIdPing,
} from "@/api/generated/requests/services.gen";
import PageLayout from "@/components/layout/PageLayout";
import PageTitle from "@/components/PageTitle";
import { publicApi } from "@/lib/api/api";
import {
  inspectionQueryKey,
  useInspection,
} from "@/lib/api/queries/inspection";
import { appPaths, useRouteParams } from "@/lib/router";
import {
  RoomFlowList,
  type RoomFlowStep,
} from "@/components/guest/RoomFlowList";
import { RoomDetails } from "@/components/guest/RoomDetails";
import type {
  ApartmentShot,
  DetailedInspection,
  InspectionFlag,
  ShotWithAssets,
  StandardError,
} from "@/api/generated/requests/types.gen";
import { mapShotsToRoomFlowSteps } from "@/lib/helpers/shots";
import { InspectionIntroduction } from "@/components/guest/InspectionIntroduction";
import { Modal } from "@/components/Modal";
import {
  FlagContentForm,
  type FlagFormData,
} from "@/components/forms/FlagContentForm";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { isFlagWindowOpen as isFlagWindowOpenFor } from "@/lib/helpers/flagWindow";
import type { PendingFlag } from "@/lib/helpers/inspectionFlags";

/**
 * `StandardError.error.code` is an untyped `string` in the generated client, so the two codes the
 * Accept path branches on are named here rather than spelled inline twice.
 */
const FLAG_ALREADY_EXISTS = "FLAG_ALREADY_EXISTS";
const FLAG_WINDOW_EXPIRED = "FLAG_WINDOW_EXPIRED";

type InspectionStep = "intro" | "rooms" | "details";

function InspectionPage() {
  const { id } = useRouteParams(appPaths.inspection) as { id: string };
  const { t } = useTranslation(["assets", "guest"]);

  const [currentStep, setCurrentStep] = useState<InspectionStep>("intro");
  const [selectedRoomLocation, setSelectedRoomLocation] = useState<
    ApartmentShot["roomLocation"] | null
  >(null);
  const [flaggedShot, setFlaggedShot] = useState<ShotWithAssets | null>(null);
  // D8: an array, not a slot — the guest may leave one report unconfirmed and report another room.
  const [pendingFlags, setPendingFlags] = useState<PendingFlag[]>([]);
  // D10: forced closed when the API says the window expired. The window below is captured once per
  // render, so without this the button would come straight back for a request that can only fail.
  const [isWindowClosed, setIsWindowClosed] = useState(false);

  const queryClient = useQueryClient();

  const {
    data: inspection,
    isLoading,
    isError,
    error,
  } = useInspection(id);

  // Ping mutation
  const { mutate: pingInspection } = useMutation({
    mutationFn: async (inspectionId: string) => {
      return await postInspectionsByIdPing({
        ...publicApi(),
        path: { id: inspectionId },
      });
    },
    onError: (err) => {
      console.error("Failed to send inspection ping:", err);
    },
  });

  useEffect(() => {
    if (!isLoading && inspection && id) {
      const currentUserAgent = navigator.userAgent;

      const existingPings = (inspection as DetailedInspection & { pings?: Array<{ userAgent: string }> }).pings || [];

      const userAgentExists = existingPings.some(
        (ping) => ping.userAgent === currentUserAgent
      );

      if (!userAgentExists) {
        pingInspection(id);
      }
    }
  }, [isLoading, inspection, id, pingInspection]);

  // The feature's ONLY write (D1, D9). Submitting the form does not reach it; Accepting the
  // unconfirmed report does. Pessimistic on purpose: no optimistic flag is written into the query
  // cache, so the invalidated read stays the single source of truth (which is what makes a `409`
  // correct without special handling).
  //
  // The three generics are spelled out because TypeScript does not infer a thrown type: without
  // them `error` is react-query's `defaultError` (`Error`), and the API's own code and message —
  // the two things D10 branches on — would not be reachable.
  const acceptFlagMutation = useMutation<
    InspectionFlag | undefined,
    StandardError,
    { shotId: string; report: PendingFlag }
  >({
    mutationFn: async ({ report }) => {
      const res = await postInspectionsByIdFlags({
        // Anonymous base URL, like the read. `throwOnError` is put back to the client
        // default AFTER the spread so this call keeps resolving with `{ error }`: the
        // `if (res.error)` branch below is the one place D10's FLAG_ALREADY_EXISTS /
        // FLAG_WINDOW_EXPIRED codes are read, and it needs a resolved 409, not a throw.
        ...publicApi(),
        throwOnError: false,
        path: { id },
        body: {
          shotId: report.shotId,
          assetIds: report.assetIds,
          reason: report.reason,
          details: report.details,
        },
      });

      if (res.error) {
        throw res.error;
      }

      return res.data;
    },
    onSuccess: (_, { shotId }) => {
      setPendingFlags((prev) =>
        prev.filter((report) => report.shotId !== shotId),
      );
      queryClient.invalidateQueries({ queryKey: inspectionQueryKey(id) });

      // The only thing Accept says is that the report went: no description, because the guest has
      // nothing left to do with it.
      toast.success(t("guest:flagNotice.toast.acceptedTitle"));
    },
    // D10 — three different facts, three different answers.
    onError: (error, { shotId }) => {
      if (error?.error?.code === FLAG_ALREADY_EXISTS) {
        // Someone got there first. Dropping the stale report lets the invalidated read render the
        // SAVED card instead of a pending one that masks it.
        setPendingFlags((prev) =>
          prev.filter((report) => report.shotId !== shotId),
        );
        queryClient.invalidateQueries({ queryKey: inspectionQueryKey(id) });
        toast.error(error?.error?.message);
        return;
      }

      if (error?.error?.code === FLAG_WINDOW_EXPIRED) {
        // The window closed while the guest was typing. The local override is what keeps the flag
        // button from reappearing to offer a request that can only fail again.
        setPendingFlags((prev) =>
          prev.filter((report) => report.shotId !== shotId),
        );
        setIsWindowClosed(true);
        queryClient.invalidateQueries({ queryKey: inspectionQueryKey(id) });
        toast.error(error?.error?.message);
        return;
      }

      // Anything else: the report was not saved, but it is still the guest's to retry.
      toast.error(t("guest:flagNotice.toast.acceptFailedTitle"), {
        description: error?.error?.message,
      });
    },
  });

  const rawShots = useMemo(() => {
    return ((inspection as DetailedInspection)?.shots ||
      []) as ShotWithAssets[];
  }, [inspection]);

  const inspectionFlags = useMemo(() => {
    return ((inspection as DetailedInspection)?.flags ||
      []) as InspectionFlag[];
  }, [inspection]);

  const reservation = useMemo(() => {
    return (inspection as DetailedInspection)?.reservation ?? null;
  }, [inspection]);

  // D16: captured once per render, the way `actionWindows` is. A page left open across the boundary
  // keeps offering the button until the next load, where the API's `400` is the backstop — cheaper
  // than a timer for a six-hour window.
  const isFlagWindowOpen = useMemo(
    () => !isWindowClosed && isFlagWindowOpenFor(reservation, Date.now()),
    [reservation, isWindowClosed],
  );

  const flowData = useMemo(() => {
    if (!rawShots.length) return { steps: [] };
    return mapShotsToRoomFlowSteps(rawShots, t);
  }, [rawShots, t]);

  const allRoomLocations = useMemo(() => {
    return flowData.steps.map(
      (step) => step.id as ApartmentShot["roomLocation"],
    );
  }, [flowData.steps]);

  const currentRoomShots = useMemo(() => {
    if (!selectedRoomLocation) return [];
    return rawShots.filter(
      (shot) => shot.roomLocation === selectedRoomLocation,
    );
  }, [rawShots, selectedRoomLocation]);

  const handleStartHandover = () => {
    setCurrentStep("rooms");
  };

  const handleSelectRoom = (step: RoomFlowStep) => {
    setSelectedRoomLocation(step.id as ApartmentShot["roomLocation"]);
    setCurrentStep("details");
  };

  const handleBackToRooms = () => {
    setSelectedRoomLocation(null);
    setCurrentStep("rooms");
  };

  const handleFlagShot = (shotOrId: ShotWithAssets | string) => {
    if (typeof shotOrId === "string") {
      const match = rawShots.find((s) => s.id === shotOrId) || null;
      setFlaggedShot(match);
    } else {
      setFlaggedShot(shotOrId);
    }
  };

  const handleCloseFlagModal = () => {
    setFlaggedShot(null);
  };

  /** Submitting only stages the report: nothing is written until it is accepted (D1). */
  const handleFlagSubmit = (data: FlagFormData) => {
    setPendingFlags((prev) => [
      ...prev,
      {
        shotId: data.shotId,
        reason: data.reason,
        details: data.details,
        assetIds: data.assetIds,
      },
    ]);
    setFlaggedShot(null);

    // Saving only stages the report (D1), so the toast says exactly that and nothing more: the
    // report is prepared, and the guest still has to accept it. It stays until dismissed because
    // the Accept it asks for is on the card below, not in the toast.
    toast.info(t("guest:flagNotice.toast.readyTitle"), {
      description: t("guest:flagNotice.toast.readyDescription"),
      duration: Infinity,
      dismissible: true,
      action: {
        label: t("guest:flagContentForm.buttons.gotIt"),
        onClick: () => toast.dismiss(),
      },
    });
  };

  const handleAcceptFlag = (shotId: string) => {
    const report = pendingFlags.find((pending) => pending.shotId === shotId);

    if (!report) return;

    acceptFlagMutation.mutate({ shotId, report });
  };

  // Declining is silent on purpose: the card disappearing is the whole answer, and a toast for an
  // action the guest just took on purpose is noise.
  const handleDeclineFlag = (shotId: string) => {
    setPendingFlags((prev) =>
      prev.filter((report) => report.shotId !== shotId),
    );
  };

  // Derived, never stored: which shot's card is disabled while its Accept is in flight.
  const acceptingShotId = acceptFlagMutation.isPending
    ? (acceptFlagMutation.variables?.shotId ?? null)
    : null;

  if (!isLoading && (isError || !inspection)) {
    return (
      <PageLayout size="lg">
        <PageTitle
          title="Handover Not Found"
          subtitle="Unable to load the requested property details."
        />
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-900/50 dark:bg-red-950/30">
          <p className="text-sm text-red-600 dark:text-red-400">
            {error?.message ||
              "An error occurred while fetching the inspection."}
          </p>
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout size="sm">

      {currentStep === "intro" && (
        <InspectionIntroduction
          apartmentName={(inspection as DetailedInspection)?.apartment?.name || ""}
          onStartWalkthrough={handleStartHandover}
          isLoading={isLoading}
        />
      )}

      {currentStep === "rooms" && (
        <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
          <div className="mt-3">
            <RoomFlowList
              steps={flowData.steps}
              onSelectRoom={handleSelectRoom}
            />
          </div>
        </div>
      )}

      {currentStep === "details" && selectedRoomLocation && (
        <RoomDetails
          roomLocation={selectedRoomLocation}
          shots={currentRoomShots}
          allRooms={allRoomLocations}
          onBackToList={handleBackToRooms}
          onSelectRoom={(location) => setSelectedRoomLocation(location)}
          onFlagShot={handleFlagShot}
          flags={inspectionFlags}
          pendingFlags={pendingFlags}
          isFlagWindowOpen={isFlagWindowOpen}
          acceptingShotId={acceptingShotId}
          onAcceptFlag={handleAcceptFlag}
          onDeclineFlag={handleDeclineFlag}
        />
      )}

      <Modal
        isOpen={Boolean(flaggedShot)}
        onClose={handleCloseFlagModal}
        title={t("guest:flagContentForm.title")}
        size="md"
        bodyClassName="p-6"
      >
        {flaggedShot && id && (
          <FlagContentForm
            shot={flaggedShot}
            onSubmit={handleFlagSubmit}
            onSubmitSuccess={handleCloseFlagModal}
            onCancel={handleCloseFlagModal}
          />
        )}
      </Modal>
    </PageLayout>
  );
}

export default InspectionPage;