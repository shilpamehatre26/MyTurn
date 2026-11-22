import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { api } from "../api/client";
import { useAuth } from "./AuthContext";
import type { Department } from "../types/catalog";

interface StaffDepartmentState {
  departments: Department[];
  selectedDepartmentId: string;
  selectedDepartment: Department | null;
  setSelectedDepartmentId: (id: string) => void;
  loading: boolean;
  error: string;
  reloadDepartments: () => void;
}

const StaffDepartmentContext = createContext<StaffDepartmentState | null>(null);

export function StaffDepartmentProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError("");

    api<{ departments: Department[] }>("/departments")
      .then((result) => {
        if (!active) return;

        const available = (result.departments ?? []).filter((department) => department.isActive);
        setDepartments(available);

        setSelectedDepartmentId((current) => {
          if (available.some((department) => department.id === current)) return current;

          const assignedId = user?.staff?.departmentId ?? "";
          if (available.some((department) => department.id === assignedId)) return assignedId;

          return available[0]?.id ?? "";
        });
      })
      .catch((e: Error) => {
        if (active) setError(e.message || "Could not load departments.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id, user?.staff?.departmentId, reloadKey]);

  const reloadDepartments = useCallback(() => {
    setReloadKey((key) => key + 1);
  }, []);

  const selectedDepartment =
    departments.find((department) => department.id === selectedDepartmentId) ?? null;

  return (
    <StaffDepartmentContext.Provider
      value={{
        departments,
        selectedDepartmentId,
        selectedDepartment,
        setSelectedDepartmentId,
        loading,
        error,
        reloadDepartments,
      }}
    >
      {children}
    </StaffDepartmentContext.Provider>
  );
}

export function useStaffDepartment() {
  const context = useContext(StaffDepartmentContext);
  if (!context) {
    throw new Error("useStaffDepartment must be used inside StaffDepartmentProvider");
  }
  return context;
}