"use client";
import { useState, useCallback, useMemo } from "react";

export interface TableSelectionResult {
  selectedIds: Set<string>;
  selectedCount: number;
  setSelectedIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  isSelected: (id: string) => boolean;
  toggleRow: (id: string, checked?: boolean) => void;
  togglePage: (pageIds: string[], checked: boolean) => void;
  clearSelection: () => void;
  isAllPageSelected: (pageIds: string[]) => boolean;
  isSomePageSelected: (pageIds: string[]) => boolean;
}

/**
 * Hook pengelola multiple-select baris tabel berbasis Set<string>.
 * Otomatis mengabaikan ID yang sudah tidak ada ketika `validIds` berubah (mis. setelah hapus/reload).
 */
export function useTableSelection(validIds?: string[]): TableSelectionResult {
  const [rawSelectedIds, setRawSelectedIds] = useState<Set<string>>(new Set());

  const validIdSet = useMemo(() => {
    if (!validIds) return null;
    return new Set(validIds);
  }, [validIds]);

  const selectedIds = useMemo(() => {
    if (!validIdSet || rawSelectedIds.size === 0) return rawSelectedIds;
    let allValid = true;
    rawSelectedIds.forEach((id) => {
      if (!validIdSet.has(id)) allValid = false;
    });
    if (allValid) return rawSelectedIds;

    const next = new Set<string>();
    rawSelectedIds.forEach((id) => {
      if (validIdSet.has(id)) next.add(id);
    });
    return next;
  }, [rawSelectedIds, validIdSet]);

  const isSelected = useCallback((id: string) => selectedIds.has(id), [selectedIds]);

  const toggleRow = useCallback((id: string, checked?: boolean) => {
    setRawSelectedIds((prev) => {
      const next = new Set(prev);
      const shouldSelect = checked !== undefined ? checked : !next.has(id);
      if (shouldSelect) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }, []);

  const togglePage = useCallback((pageIds: string[], checked: boolean) => {
    setRawSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) {
        pageIds.forEach((id) => next.add(id));
      } else {
        pageIds.forEach((id) => next.delete(id));
      }
      return next;
    });
  }, []);

  const clearSelection = useCallback(() => {
    setRawSelectedIds(new Set());
  }, []);

  const isAllPageSelected = useCallback(
    (pageIds: string[]) => pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id)),
    [selectedIds]
  );

  const isSomePageSelected = useCallback(
    (pageIds: string[]) => {
      if (pageIds.length === 0) return false;
      const selectedOnPage = pageIds.filter((id) => selectedIds.has(id)).length;
      return selectedOnPage > 0 && selectedOnPage < pageIds.length;
    },
    [selectedIds]
  );

  return {
    selectedIds,
    selectedCount: selectedIds.size,
    setSelectedIds: setRawSelectedIds,
    isSelected,
    toggleRow,
    togglePage,
    clearSelection,
    isAllPageSelected,
    isSomePageSelected
  };
}
