"use client";
import React, { useEffect, useState } from "react";
import { Trash2, AlertTriangle, Loader2, X } from "lucide-react";

export interface BulkDeletePreviewItem {
  id: string;
  label: string;
  subLabel?: string;
}

export interface BulkDeleteDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  items: BulkDeletePreviewItem[];
  entityLabel?: string;
  warningText?: string;
  isLoading?: boolean;
  /** Jika aktif saat jumlah >= largeBatchThreshold, pengguna harus mengetik "HAPUS" */
  requireConfirmWordForLargeBatch?: boolean;
  largeBatchThreshold?: number;
}

function BulkDeleteDialogContent({
  onClose,
  onConfirm,
  items,
  entityLabel = "data",
  warningText = "Seluruh data yang dipilih akan dihapus secara permanen dari basis data dan tidak dapat dibatalkan.",
  isLoading = false,
  requireConfirmWordForLargeBatch = true,
  largeBatchThreshold = 5
}: Omit<BulkDeleteDialogProps, "isOpen">) {
  const [confirmWord, setConfirmWord] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isLoading) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isLoading, onClose]);

  const needsConfirmWord = requireConfirmWordForLargeBatch && items.length >= largeBatchThreshold;
  const isConfirmReady = !needsConfirmWord || confirmWord.trim().toUpperCase() === "HAPUS";
  const previewItems = items.slice(0, 5);
  const remainingCount = Math.max(0, items.length - previewItems.length);

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="bulk-delete-dialog"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        backgroundColor: "rgba(15, 23, 42, 0.65)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px"
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isLoading) {
          onClose();
        }
      }}
    >
      <div
        style={{
          backgroundColor: "#FFFFFF",
          borderRadius: "18px",
          width: "100%",
          maxWidth: "480px",
          overflow: "hidden",
          boxShadow: "0 24px 48px -12px rgba(15, 23, 42, 0.3)",
          border: "1px solid #FECACA"
        }}
      >
        {/* Header */}
        <div
          style={{
            backgroundColor: "#991B1B",
            padding: "16px 20px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            color: "#FFFFFF"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div
              style={{
                width: "34px",
                height: "34px",
                borderRadius: "10px",
                backgroundColor: "rgba(255,255,255,0.16)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center"
              }}
            >
              <AlertTriangle style={{ width: "18px", height: "18px", color: "#FDE68A" }} />
            </div>
            <div>
              <h4 style={{ margin: 0, fontSize: "15px", fontWeight: 900, color: "#FFFFFF" }}>
                Hapus {items.length} {entityLabel} Terpilih?
              </h4>
              <p style={{ margin: "2px 0 0 0", fontSize: "11px", color: "#FECACA" }}>
                Konfirmasi penghapusan data massal
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            style={{
              background: "transparent",
              border: "none",
              color: "#FFFFFF",
              cursor: isLoading ? "not-allowed" : "pointer",
              padding: "4px",
              opacity: 0.85
            }}
          >
            <X style={{ width: "18px", height: "18px" }} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
          <p style={{ margin: 0, fontSize: "12.5px", color: "#334155", lineHeight: 1.55 }}>
            {warningText}
          </p>

          {/* Preview daftar item */}
          <div
            style={{
              backgroundColor: "#F8FAFC",
              borderRadius: "12px",
              border: "1px solid #E2E8F0",
              padding: "10px 12px",
              maxHeight: "180px",
              overflowY: "auto"
            }}
          >
            <div
              style={{
                fontSize: "10px",
                fontWeight: 800,
                color: "#64748B",
                textTransform: "uppercase",
                letterSpacing: "0.5px",
                marginBottom: "8px"
              }}
            >
              Ringkasan Data yang Akan Dihapus:
            </div>
            <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: "6px" }}>
              {previewItems.map((item) => (
                <li
                  key={item.id}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    padding: "6px 8px",
                    borderRadius: "8px",
                    backgroundColor: "#FFFFFF",
                    border: "1px solid #E2E8F0"
                  }}
                >
                  <span style={{ fontSize: "12px", fontWeight: 800, color: "#0F2E5C", lineHeight: 1.3 }}>
                    {item.label}
                  </span>
                  {item.subLabel && (
                    <span style={{ fontSize: "10.5px", color: "#64748B", marginTop: "2px", fontFamily: "monospace" }}>
                      {item.subLabel}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            {remainingCount > 0 && (
              <div style={{ marginTop: "8px", fontSize: "11px", fontWeight: 700, color: "#991B1B", textAlign: "center" }}>
                ...dan {remainingCount} {entityLabel} lainnya
              </div>
            )}
          </div>

          {/* Proteksi ketik HAPUS untuk jumlah besar */}
          {needsConfirmWord && (
            <div
              style={{
                backgroundColor: "#FEF2F2",
                borderRadius: "10px",
                border: "1px solid #FECACA",
                padding: "10px 12px",
                display: "flex",
                flexDirection: "column",
                gap: "6px"
              }}
            >
              <label style={{ fontSize: "11.5px", fontWeight: 700, color: "#991B1B" }}>
                Karena memilih {items.length} data sekaligus, ketik <strong>HAPUS</strong> untuk melanjutkan:
              </label>
              <input
                type="text"
                value={confirmWord}
                onChange={(e) => setConfirmWord(e.target.value)}
                placeholder="Ketik HAPUS"
                disabled={isLoading}
                data-testid="bulk-delete-confirm-input"
                style={{
                  width: "100%",
                  height: "36px",
                  borderRadius: "8px",
                  border: "1px solid #FCA5A5",
                  padding: "0 10px",
                  fontSize: "12px",
                  fontWeight: 800,
                  color: "#7F1D1D",
                  backgroundColor: "#FFFFFF",
                  outline: "none"
                }}
              />
            </div>
          )}

          {/* Footer Buttons */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "10px", marginTop: "4px" }}>
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              style={{
                padding: "8px 16px",
                borderRadius: "8px",
                border: "1px solid #CBD5E1",
                backgroundColor: "#FFFFFF",
                color: "#475569",
                fontSize: "12px",
                fontWeight: 700,
                cursor: isLoading ? "not-allowed" : "pointer"
              }}
            >
              Batal
            </button>
            <button
              type="button"
              data-testid="bulk-delete-confirm-button"
              onClick={onConfirm}
              disabled={isLoading || !isConfirmReady}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 16px",
                borderRadius: "8px",
                border: "none",
                backgroundColor: isConfirmReady ? "#DC2626" : "#FCA5A5",
                color: "#FFFFFF",
                fontSize: "12px",
                fontWeight: 800,
                cursor: isLoading || !isConfirmReady ? "not-allowed" : "pointer"
              }}
            >
              {isLoading ? (
                <>
                  <Loader2 style={{ width: "14px", height: "14px", animation: "spin 1s linear infinite" }} />
                  <span>Menghapus...</span>
                </>
              ) : (
                <>
                  <Trash2 style={{ width: "14px", height: "14px" }} />
                  <span>Ya, Hapus {items.length} Data</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Dialog konfirmasi hapus massal terstandar dengan pratinjau item dan proteksi jumlah besar.
 */
export default function BulkDeleteDialog({
  isOpen,
  items,
  ...rest
}: BulkDeleteDialogProps) {
  if (!isOpen || items.length === 0) return null;
  return <BulkDeleteDialogContent items={items} {...rest} />;
}
