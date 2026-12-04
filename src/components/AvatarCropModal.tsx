import React, { useEffect, useRef, useState } from 'react';
import { ZoomIn } from 'lucide-react';
import { Button } from './Button';
import { Modal } from './Modal';

interface AvatarCropModalProps {
  file: File | null;
  onClose: () => void;
  onSave: (croppedBlob: Blob) => Promise<void>;
}

export function AvatarCropModal({ file, onClose, onSave }: AvatarCropModalProps) {
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [saving, setSaving] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!file) {
      setImgSrc(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setImgSrc(url);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    return () => URL.revokeObjectURL(url);
  }, [file]);

  if (!file || !imgSrc) return null;

  const handleSave = async () => {
    const img = imgRef.current;
    if (!img) return;
    setSaving(true);
    try {
      const outSize = 320;
      const previewSize = 240;
      const canvas = document.createElement('canvas');
      canvas.width = outSize;
      canvas.height = outSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const baseScale = Math.max(previewSize / img.naturalWidth, previewSize / img.naturalHeight);
      const drawW = img.naturalWidth * baseScale * zoom;
      const drawH = img.naturalHeight * baseScale * zoom;
      const ratio = outSize / previewSize;

      const drawX = (previewSize - drawW) / 2 + offset.x;
      const drawY = (previewSize - drawH) / 2 + offset.y;

      ctx.fillStyle = '#0e0b1a';
      ctx.fillRect(0, 0, outSize, outSize);
      ctx.drawImage(img, drawX * ratio, drawY * ratio, drawW * ratio, drawH * ratio);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/webp', 0.92),
      );
      if (blob) {
        await onSave(blob);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={Boolean(file && imgSrc)}
      onClose={onClose}
      size="sm"
      title="Crop profile photo"
      description="Drag to reposition inside the circular frame. Square crop is saved privately."
      closeLabel="Close crop dialog"
      footer={
        <>
          <Button type="button" variant="secondary" size="md" onClick={onClose} className="w-full sm:w-auto">
            Cancel
          </Button>
          <Button type="button" size="md" disabled={saving} onClick={handleSave} className="w-full sm:w-auto">
            {saving ? 'Saving...' : 'Save photo'}
          </Button>
        </>
      }
    >
      {/* Square Crop Canvas with Circular Preview Mask */}
      <div
        className="relative mx-auto w-[240px] h-[240px] rounded-2xl overflow-hidden bg-academy-bg border border-academy-border cursor-move select-none touch-none"
        onPointerDown={(e) => {
          setDragging(true);
          setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y });
        }}
        onPointerMove={(e) => {
          if (!dragging) return;
          setOffset({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
        }}
        onPointerUp={() => setDragging(false)}
        onPointerLeave={() => setDragging(false)}
      >
        <img
          ref={imgRef}
          src={imgSrc}
          alt="Crop preview"
          draggable={false}
          className="absolute top-1/2 left-1/2 max-w-none pointer-events-none"
          style={{
            minWidth: '100%',
            minHeight: '100%',
            transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px)) scale(${zoom})`,
          }}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            boxShadow: '0 0 0 9999px rgba(14, 11, 26, 0.65)',
            borderRadius: '9999px',
            border: '2px solid rgba(196, 181, 253, 0.8)',
          }}
        />
      </div>

      <div className="flex items-center gap-3">
        <ZoomIn className="w-4 h-4 text-academy-muted shrink-0" />
        <input
          type="range"
          min={1}
          max={2.6}
          step={0.05}
          value={zoom}
          aria-label="Zoom photo"
          onChange={(e) => setZoom(Number(e.target.value))}
          className="w-full accent-academy-primary"
        />
      </div>
    </Modal>
  );
}

