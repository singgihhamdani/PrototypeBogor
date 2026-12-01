"use client";
import React from "react";
import { Trash2, X, CheckSquare } from "lucide-react";

export interface BulkActionBarProps {
  selectedCount: number;
  onClearSelection: () => void;
  onDeleteClick?: () => void;
  deleteLabel?: string;
  entityLabel?: string;
  disabled?: boolean;
  extraActions?: React.ReactNode;
}

/**
 * Bilah aksi kontekstual yang muncul saat >= 1 baris dipilih pada tabel.
 */
export default function BulkActionBar({
  selectedCount,
  onClearSelection,
  onDeleteClick,
  deleteLabel,
  entityLabel = "data",
  disabled = false,
  extraActions
}: BulkActionBarProps) {
  if (selectedCount <= 0) return null;

  return (
    <div
      data-testid="bulk-action-bar"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: "10px",
        padding: "10px 14px",
        borderRadius: "12px",
        backgroundColor: "#EFF6FF",
        border: "1px solid #BFDBFE",
        boxShadow: "0 2px 8px rgba(15, 46, 92, 0.06)"
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            padding: "4px 10px",
            borderRadius: "9999px",
            backgroundColor: "#0F2E5C",
            color: "#FFFFFF",
            fontSize: "11px",
            fontWeight: 800
          }}
        >
          <CheckSquare style={{ width: "13px", height: "13px", color: "#FFC000" }} />
          <span>{selectedCount} {entityLabel} terpilih</span>
        </span>

        <button
          type="button"
          onClick={onClearSelection}
          disabled={disabled}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
            padding: "5px 10px",
            borderRadius: "8px",
            backgroundColor: "#FFFFFF",
            border: "1px solid #CBD5E1",
            color: "#475569",
            fontSize: "11px",
            fontWeight: 700,
            cursor: disabled ? "not-allowed" : "pointer"
          }}
        >
          <X style={{ width: "12px", height: "12px" }} />
          <span>Batal Pilih</span>
        </button>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
        {extraActions}

        {onDeleteClick && (
          <button
            type="button"
            data-testid="bulk-delete-trigger"
            onClick={onDeleteClick}
            disabled={disabled}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "6px 14px",
              borderRadius: "8px",
              backgroundColor: "#DC2626",
              border: "none",
              color: "#FFFFFF",
              fontSize: "12px",
              fontWeight: 800,
              cursor: disabled ? "not-allowed" : "pointer",
              boxShadow: "0 2px 6px rgba(220, 38, 38, 0.25)"
            }}
          >
            <Trash2 style={{ width: "13px", height: "13px" }} />
            <span>{deleteLabel || `Hapus Terpilih (${selectedCount})`}</span>
          </button>
        )}
      </div>
    </div>
  );
}
