"use client";
/* eslint-disable */

import React, { useState, useRef } from "react";
import {
  Upload,
  X,
  Camera,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Trash2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/Components/ui/button";

/**
 * Professional Photo Upload & Crop Modal
 * Handles drag-and-drop, format validation (JPG, JPEG, PNG, WebP up to 5MB),
 * live zoom scaling, and exports a high-quality base64 image into resumeData.personalInfo.photo.
 */
export function PhotoUploadModal({
  isOpen,
  onClose,
  onConfirm,
  currentPhoto = /** @type {string | null} */ (null),
  templateName = "Selected Template",
}) {
  const [dragActive, setDragActive] = useState(false);
  const [photoPreview, setPhotoPreview] = useState(currentPhoto);
  const [zoom, setZoom] = useState(1);
  const [errorMsg, setErrorMsg] = useState("");
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const validateAndProcessFile = (file) => {
    setErrorMsg("");
    if (!file) return;

    const validTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!validTypes.includes(file.type.toLowerCase())) {
      setErrorMsg("Please upload a valid image (JPG, PNG, or WebP).");
      return;
    }

    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      setErrorMsg("Image size exceeds 5MB. Please choose a smaller photo.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      setPhotoPreview(e.target.result);
      setZoom(1);
    };
    reader.onerror = () => {
      setErrorMsg("Failed to read image file. Please try again.");
    };
    reader.readAsDataURL(file);
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndProcessFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInput = (e) => {
    if (e.target.files && e.target.files[0]) {
      validateAndProcessFile(e.target.files[0]);
    }
  };

  const handleRemovePhoto = () => {
    setPhotoPreview(null);
    setZoom(1);
    setErrorMsg("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleConfirm = () => {
    if (!photoPreview) {
      setErrorMsg("Please upload a photo before continuing.");
      return;
    }
    onConfirm(photoPreview);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="relative w-full max-w-lg bg-[var(--ui-surface)] border border-[var(--ui-border)] text-[var(--ui-text)] rounded-2xl shadow-[var(--ui-shadow-lg)] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--ui-border)] bg-[var(--ui-surface)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--ui-brand-soft)] border border-[var(--ui-brand)]/30 flex items-center justify-center text-[var(--ui-brand)] shrink-0">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[var(--ui-text)] tracking-tight">
                Profile Photo Required
              </h2>
              <p className="text-xs text-[var(--ui-text-muted)]">
                Upload a professional photo to continue with {templateName}.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--ui-text-muted)] hover:text-[var(--ui-text)] hover:bg-[var(--ui-surface-muted)] transition cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5 bg-[var(--ui-surface)]">
          {errorMsg && (
            <div className="flex items-center gap-2 p-3 text-xs rounded-xl bg-[var(--ui-danger-soft)] border border-[var(--ui-danger)]/30 text-[var(--ui-danger)]">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!photoPreview ? (
            /* Drag and drop upload area */
            <div
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition flex flex-col items-center justify-center gap-3 ${
                dragActive
                  ? "border-[var(--ui-brand)] bg-[var(--ui-brand-soft)]"
                  : "border-[var(--ui-border-strong)] bg-[var(--ui-surface-muted)] hover:border-[var(--ui-brand)]"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleFileInput}
              />
              <div className="w-12 h-12 rounded-full bg-[var(--ui-surface)] border border-[var(--ui-border)] shadow-[var(--ui-shadow-sm)] flex items-center justify-center text-[var(--ui-brand)]">
                <Upload className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[var(--ui-text)]">
                  Click to upload or drag &amp; drop photo
                </p>
                <p className="text-xs text-[var(--ui-text-muted)] mt-1">
                  JPG, JPEG, PNG, or WebP (max 5 MB)
                </p>
              </div>
              <Button type="button" variant="primary" size="sm" className="mt-1">
                Select Photo from Computer
              </Button>
            </div>
          ) : (
            /* Image Preview & Zoom Slider */
            <div className="space-y-4">
              <div className="flex flex-col items-center justify-center p-4 bg-[var(--ui-surface-muted)] rounded-xl border border-[var(--ui-border)]">
                <div className="w-36 h-36 rounded-full overflow-hidden border-4 border-[var(--ui-brand)] shadow-inner relative flex items-center justify-center bg-[var(--ui-surface)]">
                  <img
                    src={photoPreview}
                    alt="Preview"
                    className="w-full h-full object-cover transition-transform duration-100"
                    style={{ transform: `scale(${zoom})` }}
                  />
                </div>
                <span className="text-[11px] text-[var(--ui-text-muted)] mt-3">
                  Circular Preview as it will appear on your resume header
                </span>
              </div>

              {/* Zoom & Adjustment Controls */}
              <div className="flex items-center gap-3 px-3 py-2 bg-[var(--ui-surface-muted)] rounded-xl border border-[var(--ui-border)]">
                <ZoomOut className="w-4 h-4 text-[var(--ui-text-muted)]" />
                <input
                  type="range"
                  min="1"
                  max="2.5"
                  step="0.05"
                  value={zoom}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  className="flex-1 h-1.5 bg-[var(--ui-border-strong)] rounded-lg appearance-none cursor-pointer accent-[var(--ui-brand)]"
                />
                <ZoomIn className="w-4 h-4 text-[var(--ui-text-muted)]" />
                <span className="text-xs font-semibold text-[var(--ui-text)] w-10 text-right">
                  {Math.round(zoom * 100)}%
                </span>
              </div>

              {/* Action Buttons: Replace / Remove */}
              <div className="flex items-center justify-between gap-3 pt-1">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Replace Photo</span>
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleFileInput}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleRemovePhoto}
                  className="text-[var(--ui-danger)] hover:bg-[var(--ui-danger-soft)] hover:text-[var(--ui-danger)]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[var(--ui-surface-muted)] border-t border-[var(--ui-border)] flex items-center justify-end gap-3">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            disabled={!photoPreview}
            onClick={handleConfirm}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Confirm and Continue</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
