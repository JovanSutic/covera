import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import Drawer from "../Drawer";
import CreateApartmentForm from "../forms/CreateApartmentForm";
import EditApartmentForm from "../forms/EditApartmentForm";
import {
  useApartmentsAll,
  useLocations,
  useUsers,
} from "@/lib/api/queries/admin";
import Button from "../formItems/Button";
import type { SelectOption } from "@/types/component.types";
import type { ApartmentWithLocation } from "@/api/generated/requests/types.gen";
import type { ColumnDef } from "@/types/component.types";
import { DataTable } from "../DataTable";

export default function ApartmentsSection() {
  const { t, i18n } = useTranslation("general");
  const [isApartmentDrawerOpen, setIsApartmentDrawerOpen] = useState(false);
  // D7: the row being edited, held in local state — nothing else reads it, so it is not
  // react-query state. The edit drawer opens on a non-null value.
  const [editingApartment, setEditingApartment] =
    useState<ApartmentWithLocation | null>(null);

  const { data: apartments, isLoading: apartmentsIsLoading } = useApartmentsAll();
  const { data: locations, isLoading: locationsIsLoading } = useLocations();
  const { data: users, isLoading: usersIsLoading } = useUsers({ role: "host" });

  const locationMap = useMemo(() => {
    const map = new Map<string, string>();
    (locations || []).forEach((loc) => map.set(loc.id, loc.name));
    return map;
  }, [locations]);

  const userMap = useMemo(() => {
    const map = new Map<string, { name: string; email: string }>();
    (users || []).forEach((usr) =>
      map.set(usr.id, {
        name: `${usr.firstName} ${usr.lastName}`,
        email: usr.email,
      }),
    );
    return map;
  }, [users]);

  const locationOptions: SelectOption[] = useMemo(() => {
    return (locations || []).map((item) => ({
      value: item.id,
      label: item.name,
    }));
  }, [locations]);

  const userOptions: SelectOption[] = useMemo(() => {
    return (users || []).map((item) => ({
      value: item.id,
      label: `${item.firstName} ${item.lastName}`,
      subLabel: item.email,
    }));
  }, [users]);

  const columns: ColumnDef<ApartmentWithLocation>[] = useMemo(
    () => [
      {
        header: t("apartments.columns.name"),
        accessorKey: "name",
        className: "font-medium text-gray-900",
      },
      {
        header: t("apartments.columns.address"),
        accessorKey: "address",
        className: "text-gray-500",
      },
      {
        header: t("apartments.columns.location"),
        accessorKey: (row) => locationMap.get(row.location.name) || "—",
        className: "text-gray-700 font-medium",
      },
      {
        header: t("apartments.columns.hostOwner"),
        accessorKey: (row) => {
          const owner = userMap.get(row.owner);
          if (!owner) return <span className="text-gray-400">—</span>;
          return (
            <div className="flex flex-col">
              <span className="font-medium text-gray-900">{owner.name}</span>
              <span className="text-xs text-gray-500">{owner.email}</span>
            </div>
          );
        },
      },
      {
        header: t("apartments.columns.externalId"),
        accessorKey: (row) => (
          <span className="text-xs font-mono text-gray-500">
            {row.externalId || "—"}
          </span>
        ),
      },
      {
        header: t("apartments.columns.createdDate"),
        accessorKey: (row) => {
          return new Date(row.createdAt).toLocaleDateString(i18n.language, {
            year: "numeric",
            month: "short",
            day: "numeric",
          });
        },
        className: "text-xs",
      },
      {
        header: t("apartments.columns.actions"),
        accessorKey: (row) => (
          <button
            type="button"
            onClick={() => setEditingApartment(row)}
            className="text-xs font-medium text-gray-700 hover:text-gray-900 border border-gray-300 hover:border-gray-400 rounded-md px-2.5 py-1 transition-colors cursor-pointer"
          >
            {t("editApartmentForm.actions.edit")}
          </button>
        ),
      },
    ],
    [t, i18n.language, locationMap, userMap],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <Button
          onClick={() => setIsApartmentDrawerOpen(true)}
          isLoading={locationsIsLoading || usersIsLoading}
          disabled={locationsIsLoading || usersIsLoading}
          className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-gray-900 border border-transparent rounded-lg shadow-sm hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-900 transition-colors cursor-pointer"
        >
          {t("apartments.createButton")}
        </Button>
      </div>

      <DataTable
        data={apartments}
        columns={columns}
        isLoading={apartmentsIsLoading || locationsIsLoading || usersIsLoading}
        emptyMessage={t("apartments.emptyMessage")}
      />

      <Drawer
        isOpen={isApartmentDrawerOpen}
        onClose={() => setIsApartmentDrawerOpen(false)}
        title={t("apartments.createDrawerTitle")}
      >
        <CreateApartmentForm
          onSuccess={() => {
            setIsApartmentDrawerOpen(false);
          }}
          isOpen={isApartmentDrawerOpen}
          ownerOptions={userOptions}
          locationOptions={locationOptions}
        />
      </Drawer>

      <Drawer
        isOpen={editingApartment !== null}
        onClose={() => setEditingApartment(null)}
        title={t("apartmentsSection.editDrawerTitle")}
      >
        {editingApartment && (
          <EditApartmentForm
            apartment={editingApartment}
            onSuccess={() => setEditingApartment(null)}
            isOpen={editingApartment !== null}
          />
        )}
      </Drawer>
    </div>
  );
}