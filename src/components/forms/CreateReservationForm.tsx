/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import Input from "@/components/formItems/Input";
import Button from "@/components/formItems/Button";
import { withAuth } from "@/lib/api/api";
import { postReservations } from "@/api/generated/requests/services.gen";
import { QUERY_ACTIONS } from "@/lib/api/queryKeys";
import { appPaths, buildPath } from "@/lib/router";
import { withLang } from "@/lib/router/lang";
import { useApartment } from "@/lib/api/queries/apartment";
import { composeStayRange } from "@/lib/helpers/stayTimes";

/** The composed pair, derived from the helper rather than restated, so the two cannot drift. */
type StayRange = NonNullable<ReturnType<typeof composeStayRange>>;

// Formats the current local date into 'YYYY-MM-DD' required by the date input's min attribute.
const getMinDate = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 10);
};

const createReservationSchema = z.object({
  guestName: z
    .string()
    .min(1, "createReservationForm.validation.guestNameRequired"),
  guestEmail: z
    .string()
    .optional()
    .refine(
      (val) => !val || z.string().email().safeParse(val).success,
      "createReservationForm.validation.invalidEmail",
    ),
  platformReservationId: z.string().optional(),
  checkInDate: z
    .string()
    .min(1, "createReservationForm.validation.checkInRequired"),
  checkOutDate: z
    .string()
    .min(1, "createReservationForm.validation.checkOutRequired"),
});

type CreateReservationFormValues = z.infer<typeof createReservationSchema>;

interface CreateReservationFormProps {
  onSuccess: () => void;
  isOpen: boolean;
  apartmentId: string;
}

const DEFAULT_FORM_VALUES: CreateReservationFormValues = {
  guestName: "",
  guestEmail: "",
  platformReservationId: "",
  checkInDate: "",
  checkOutDate: "",
};

export default function CreateReservationForm({
  onSuccess,
  isOpen,
  apartmentId,
}: CreateReservationFormProps) {
  const { t, i18n } = useTranslation("host");
  const [minDate, setMinDate] = useState(getMinDate());

  // D3: the times belong to the APARTMENT, so they are read from the cache the route
  // already prefetched rather than asked for here — no second request.
  const { data: apartment } = useApartment(apartmentId);
  const checkInTime = apartment?.checkInTime ?? "";
  const checkOutTime = apartment?.checkOutTime ?? "";

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setError,
    formState: { errors, isSubmitting, isValid },
  } = useForm<CreateReservationFormValues>({
    resolver: zodResolver(createReservationSchema),
    defaultValues: DEFAULT_FORM_VALUES,
    mode: "onChange",
  });

  const selectedCheckIn = watch("checkInDate");

  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { mutate, isPending } = useMutation({
    mutationFn: async ({
      formData,
      range,
    }: {
      formData: CreateReservationFormValues;
      range: StayRange;
    }) => {
      const config = await withAuth();

      const body: Record<string, any> = {
        apartmentId,
        guestName: formData.guestName,
        checkInDatetime: range.checkInDatetime,
        checkOutDatetime: range.checkOutDatetime,
      };

      if (formData.guestEmail?.trim()) {
        body.guestEmail = formData.guestEmail.trim();
      }

      if (formData.platformReservationId?.trim()) {
        body.platformReservationId = formData.platformReservationId.trim();
      }

      const response = await postReservations({
        ...config,
        body: body as any,
      });
      return response.data;
    },
    onSuccess: (created) => {
      queryClient.invalidateQueries({
        queryKey: [...QUERY_ACTIONS.RESERVATIONS_GET_BY_APARTMENT, apartmentId],
      });

      // Prep §2: no success toast on this path — the host is taken to the new
      // reservation instead, which is a better confirmation than a snackbar and
      // saves the trip through the table.
      reset(DEFAULT_FORM_VALUES);
      onSuccess();

      // The drawer this form lives in is the composing page's state, so it is told
      // before we leave; otherwise it stays open behind the page we navigate to.
      if (created?.id) {
        navigate(
          withLang(
            buildPath(appPaths.hostReservation, {
              id: apartmentId,
              reservationId: created.id,
            }),
            i18n.language,
          ),
        );
      }
    },
    onError: (error: any) => {
      console.error("Mutation failed:", error);
      toast.error(
        error?.error?.message || t("createReservationForm.toast.error"),
      );
    },
  });

  const onSubmit = (formData: CreateReservationFormValues) => {
    // D3/D5: the four inputs (two dates, two apartment times) become the two instants the
    // API stores. `composeStayRange` owns the same-day rollover, so this form never sends
    // a pair the API would reject with a range error the host cannot act on.
    //
    // Composed HERE rather than inside `mutationFn` so a `null` result can refuse to
    // submit at all: returning early from the mutation would still resolve it, and
    // `onSuccess` would close the drawer and navigate as though the stay was booked.
    const range = composeStayRange({
      checkInDate: formData.checkInDate,
      checkInTime,
      checkOutDate: formData.checkOutDate,
      checkOutTime,
    });

    if (!range) {
      // The apartment carries no usable time. The failure belongs on a field the host
      // can see, and nothing is sent.
      setError("checkInDate", {
        message: "createReservationForm.validation.apartmentTimesMissing",
      });
      return;
    }

    mutate({ formData, range });
  };

  useEffect(() => {
    if (isOpen) {
      setMinDate(getMinDate());
    } else {
      reset(DEFAULT_FORM_VALUES);
    }
  }, [isOpen, reset]);

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="flex flex-col gap-5 w-full max-w-xl bg-white dark:bg-transparent"
    >
      <Input
        label={t("createReservationForm.labels.guestName")}
        type="text"
        placeholder={t("createReservationForm.placeholders.guestName")}
        error={errors.guestName?.message ? t(errors.guestName.message) : undefined}
        {...register("guestName")}
      />

      <Input
        label={t("createReservationForm.labels.guestEmail")}
        type="email"
        placeholder={t("createReservationForm.placeholders.guestEmail")}
        error={
          errors.guestEmail?.message ? t(errors.guestEmail.message) : undefined
        }
        {...register("guestEmail")}
      />

      <Input
        label={t("createReservationForm.labels.platformReservationId")}
        type="text"
        placeholder={t(
          "createReservationForm.placeholders.platformReservationId",
        )}
        error={
          errors.platformReservationId?.message
            ? t(errors.platformReservationId.message)
            : undefined
        }
        {...register("platformReservationId")}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          label={t("createReservationForm.labels.checkInDate")}
          type="date"
          min={minDate}
          error={
            errors.checkInDate?.message ? t(errors.checkInDate.message) : undefined
          }
          {...register("checkInDate")}
        />

        <Input
          label={t("createReservationForm.labels.checkOutDate")}
          type="date"
          min={selectedCheckIn || minDate}
          error={
            errors.checkOutDate?.message
              ? t(errors.checkOutDate.message)
              : undefined
          }
          {...register("checkOutDate")}
        />
      </div>

      <Button
        type="submit"
        className="w-full py-3 mt-2 disabled:opacity-50 disabled:cursor-not-allowed"
        disabled={isSubmitting || isPending || !isValid || !apartment}
        isLoading={isPending}
      >
        {isSubmitting || isPending
          ? t("createReservationForm.button.submitting")
          : t("createReservationForm.button.submit")}
      </Button>
    </form>
  );
}