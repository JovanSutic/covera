/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import Input from "@/components/formItems/Input";
import Button from "@/components/formItems/Button";
import { withAuth } from "@/lib/api/api";
import { patchApartmentsById } from "@/api/generated/requests/services.gen";
import { QUERY_ACTIONS } from "@/lib/api/queryKeys";
import {
  updateApartmentSchema,
  type UpdateApartmentValues,
} from "@/lib/validations/apartment";
import type { ApartmentWithLocation } from "@/api/generated/requests/types.gen";

interface EditApartmentFormProps {
  apartment: ApartmentWithLocation;
  onSuccess: () => void;
  isOpen: boolean;
}

/**
 * D7/D8 (pre-launch prep): the edit path for an apartment, added because the two times now
 * define every reservation's check-in — an uncorrectable typo would be worse than no field.
 *
 * `owner` and `location` are deliberately absent: `UpdateApartment` does not accept them
 * (phase 1, step 1.3), so a field the API strips must not be rendered.
 */
export default function EditApartmentForm({
  apartment,
  onSuccess,
  isOpen,
}: EditApartmentFormProps): React.JSX.Element {
  const { t } = useTranslation("host");

  // The row is the source of truth for the fields. The times fall back to the backend's own
  // defaults so the form renders against a response that predates phase 1 instead of
  // crashing on `undefined`.
  const defaultValues: UpdateApartmentValues = useMemo(
    () => ({
      name: apartment.name,
      address: apartment.address,
      externalId: apartment.externalId ?? "",
      checkInTime: apartment.checkInTime || "15:00",
      checkOutTime: apartment.checkOutTime || "11:00",
    }),
    [apartment],
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty, isValid },
  } = useForm<UpdateApartmentValues>({
    resolver: zodResolver(updateApartmentSchema),
    defaultValues,
  });

  const queryClient = useQueryClient();

  const { mutate, isPending } = useMutation({
    mutationFn: async (values: UpdateApartmentValues) => {
      const config = await withAuth();
      const response = await patchApartmentsById({
        ...config,
        path: { id: apartment.id },
        body: values,
      });
      return response.data;
    },
    onSuccess: () => {
      // Both keys: the table's row shows the new values, and the detail entry is what a
      // page opened on this apartment renders.
      queryClient.invalidateQueries({
        queryKey: [...QUERY_ACTIONS.APARTMENTS_GET_ALL],
      });
      queryClient.invalidateQueries({
        queryKey: [...QUERY_ACTIONS.APARTMENTS_GET_ID, apartment.id],
      });

      toast.success(t("editApartmentForm.toast.success"));
      onSuccess();
    },
    onError: (error: any) => {
      console.error("Mutation failed:", error);
      toast.error(error?.error?.message || t("editApartmentForm.toast.error"));
    },
  });

  const onSubmit = (values: UpdateApartmentValues) => {
    mutate(values);
  };

  useEffect(() => {
    if (!isOpen && isDirty) {
      reset(defaultValues);
    }
  }, [isOpen, reset, isDirty, defaultValues]);

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="flex flex-col gap-5 max-w-xl bg-white"
    >
      <Input
        label={t("createApartmentForm.labels.name")}
        type="text"
        error={errors.name?.message ? t(errors.name.message) : undefined}
        {...register("name")}
      />

      <Input
        label={t("createApartmentForm.labels.address")}
        type="text"
        error={errors.address?.message ? t(errors.address.message) : undefined}
        {...register("address")}
      />

      <Input
        label={t("createApartmentForm.labels.externalId")}
        type="text"
        error={
          errors.externalId?.message ? t(errors.externalId.message) : undefined
        }
        {...register("externalId")}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          label={t("createApartmentForm.labels.checkInTime")}
          type="time"
          error={
            errors.checkInTime?.message
              ? t(errors.checkInTime.message)
              : undefined
          }
          {...register("checkInTime")}
        />

        <Input
          label={t("createApartmentForm.labels.checkOutTime")}
          type="time"
          error={
            errors.checkOutTime?.message
              ? t(errors.checkOutTime.message)
              : undefined
          }
          {...register("checkOutTime")}
        />
      </div>

      <Button
        type="submit"
        className="w-full py-3 mt-2 disabled:opacity-50 disabled:cursor-not-allowed"
        disabled={isSubmitting || isPending || !isValid}
        isLoading={isPending}
      >
        {isSubmitting || isPending
          ? t("editApartmentForm.button.submitting")
          : t("editApartmentForm.button.submit")}
      </Button>
    </form>
  );
}
