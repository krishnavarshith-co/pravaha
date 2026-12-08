"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { Camera, UploadCloud } from "lucide-react";

export function EvidenceUpload({
  id,
  label,
  file,
  onChange,
  disabled = false,
}: {
  id: string;
  label: string;
  file: File | null;
  onChange: (file: File | null) => void;
  disabled?: boolean;
}) {
  const [preview, setPreview] = useState(""),
    [error, setError] = useState(""),
    [dragging, setDragging] = useState(false);
  // Blob URLs are external resources and are revoked when the selected file changes.
  useEffect(() => {
    if (!file) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Clear the preview when its external resource is removed.
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  function choose(next: File | undefined) {
    if (!next) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(next.type) ||
      next.size > 10 * 1024 * 1024
    ) {
      setError("Choose a JPEG, PNG or WebP image smaller than 10 MB.");
      return;
    }
    setError("");
    onChange(next);
  }
  return (
    <div>
      <label htmlFor={id} className="block text-sm text-muted-silver mb-2">
        {label}
      </label>
      <div
        className="upload-zone"
        data-dragging={dragging}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!disabled) choose(e.dataTransfer.files[0]);
        }}
      >
        {preview ? (
          <Image src={preview} alt={`${label} preview`} width={320} height={180} unoptimized />
        ) : (
          <UploadCloud size={26} />
        )}
        <strong className="text-sm">
          {file?.name || "Drop an image or browse files"}
        </strong>
        <p>JPEG, PNG or WebP · Up to 10 MB</p>
        <input
          id={id}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={disabled}
          onChange={(e) => choose(e.target.files?.[0])}
          aria-describedby={error ? `${id}-error` : undefined}
        />
      </div>
      <div className="flex justify-between items-center mt-2">
        <label className="inline-flex items-center gap-2 text-xs text-sea-glass cursor-pointer relative">
          <Camera size={14} /> Use camera
          <input
            type="file"
            accept="image/*"
            capture="environment"
            aria-label={`Capture ${label.toLowerCase()}`}
            disabled={disabled}
            onChange={(e) => choose(e.target.files?.[0])}
            className="absolute inset-0 opacity-0 w-full cursor-pointer"
          />
        </label>
        {file && (
          <button
            type="button"
            className="text-xs text-muted-silver"
            disabled={disabled}
            onClick={() => onChange(null)}
          >
            Remove image
          </button>
        )}
      </div>
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-xs text-risk-critical mt-2"
        >
          {error}
        </p>
      )}
    </div>
  );
}

export function EvidenceComparison({
  before,
  after,
}: {
  before: string;
  after: string;
}) {
  const [position, setPosition] = useState(50);
  return (
    <div>
      <div className="evidence-compare">
        <Image src={after} alt="After cleaning evidence" width={640} height={360} unoptimized />
        <Image
          src={before}
          alt="Before cleaning evidence"
          width={640}
          height={360}
          unoptimized
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        />
        <div
          style={{
            position: "absolute",
            left: `${position}%`,
            height: "100%",
            borderLeft: "2px solid var(--color-platinum)",
          }}
        />
        <span style={{ left: 12 }}>Before</span>
        <span style={{ right: 12 }}>After</span>
      </div>
      <label className="text-xs text-muted-silver block mt-3">
        Compare before and after
        <input
          aria-label="Before and after comparison"
          className="w-full"
          type="range"
          min={0}
          max={100}
          value={position}
          onChange={(e) => setPosition(Number(e.target.value))}
        />
      </label>
    </div>
  );
}
