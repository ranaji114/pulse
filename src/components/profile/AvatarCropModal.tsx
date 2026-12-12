'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

interface AvatarCropModalProps {
  src: string;
  onCancel: () => void;
  onSave: (dataUrl: string) => void;
}

const VIEW = 320;
const OUTPUT = 512;
const MAX_ZOOM = 3;

// Shows the picked photo in a square box. Drag to move, use the slider to zoom,
// then save. The saved picture is a 512x512 JPEG, like Instagram's avatar crop.
export default function AvatarCropModal({ src, onCancel, onSave }: AvatarCropModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; offsetX: number; offsetY: number } | null>(
    null
  );
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const image = new Image();
    image.onload = () => {
      imageRef.current = image;
      setReady(true);
    };
    image.onerror = () => setFailed(true);
    image.src = src;
  }, [src]);

  const clamp = useCallback((next: { x: number; y: number }, level: number) => {
    const image = imageRef.current;
    if (!image) return next;

    const base = Math.max(VIEW / image.width, VIEW / image.height) * level;
    const maxX = Math.max(0, (image.width * base - VIEW) / 2);
    const maxY = Math.max(0, (image.height * base - VIEW) / 2);

    return {
      x: Math.min(maxX, Math.max(-maxX, next.x)),
      y: Math.min(maxY, Math.max(-maxY, next.y)),
    };
  }, []);

  useEffect(() => {
    setOffset((current) => clamp(current, zoom));
  }, [zoom, clamp]);

  // Draw the preview with the same math that the saved picture uses.
  useEffect(() => {
    const canvas = canvasRef.current;
    const image = imageRef.current;
    if (!canvas || !image) return;

    const context = canvas.getContext('2d');
    if (!context) return;

    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = VIEW * ratio;
    canvas.height = VIEW * ratio;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);

    context.fillStyle = '#111827';
    context.fillRect(0, 0, VIEW, VIEW);

    const base = Math.max(VIEW / image.width, VIEW / image.height) * zoom;
    const width = image.width * base;
    const height = image.height * base;

    context.drawImage(
      image,
      VIEW / 2 + offset.x - width / 2,
      VIEW / 2 + offset.y - height / 2,
      width,
      height
    );
  }, [offset, zoom, ready]);

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      offsetX: offset.x,
      offsetY: offset.y,
    };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;

    setOffset(
      clamp(
        {
          x: drag.offsetX + (event.clientX - drag.startX),
          y: drag.offsetY + (event.clientY - drag.startY),
        },
        zoom
      )
    );
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleSave = () => {
    const image = imageRef.current;
    if (!image) return;

    const ratio = OUTPUT / VIEW;
    const canvas = document.createElement('canvas');
    canvas.width = OUTPUT;
    canvas.height = OUTPUT;

    const context = canvas.getContext('2d');
    if (!context) return;

    context.fillStyle = '#111827';
    context.fillRect(0, 0, OUTPUT, OUTPUT);

    const base = Math.max(VIEW / image.width, VIEW / image.height) * zoom * ratio;
    const width = image.width * base;
    const height = image.height * base;

    context.drawImage(
      image,
      OUTPUT / 2 + offset.x * ratio - width / 2,
      OUTPUT / 2 + offset.y * ratio - height / 2,
      width,
      height
    );

    onSave(canvas.toDataURL('image/jpeg', 0.9));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
      <div className="w-full max-w-md rounded-xl bg-white p-4 shadow-xl">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-semibold text-gray-900">Edit photo</h3>
          <button
            type="button"
            onClick={onCancel}
            className="text-sm font-medium text-gray-500 hover:text-gray-700"
          >
            Cancel
          </button>
        </div>

        {failed ? (
          <p className="py-10 text-center text-sm text-red-600">Could not open this image.</p>
        ) : (
          <div className="relative mx-auto" style={{ width: VIEW, height: VIEW }}>
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="rounded-md touch-none cursor-move"
              style={{ width: VIEW, height: VIEW }}
            />
            <div className="pointer-events-none absolute inset-0 rounded-full border-2 border-white/80" />
          </div>
        )}

        <div className="mt-4">
          <label htmlFor="avatar-zoom" className="block text-xs text-gray-500 mb-1">
            Zoom
          </label>
          <input
            id="avatar-zoom"
            type="range"
            min={1}
            max={MAX_ZOOM}
            step={0.01}
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
            className="w-full accent-pink-600"
          />
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={!ready}
          className="mt-4 w-full rounded-md bg-pink-600 px-4 py-2 text-sm font-semibold text-white hover:bg-pink-700 disabled:opacity-50"
        >
          Save photo
        </button>
      </div>
    </div>
  );
}
