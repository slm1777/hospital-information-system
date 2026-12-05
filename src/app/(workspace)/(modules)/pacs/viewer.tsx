"use client";

import { useEffect, useRef, useState } from "react";
import type { Cornerstone, CornerstoneViewport } from "cornerstone-core";
import { readDicomPixels } from "./dicom";

type ViewerImage = {
  id: string;
  media: "DICOM" | "JPEG" | "PNG";
  seriesNumber: number;
  instanceNumber: number;
  windowCenter: number | null;
  windowWidth: number | null;
};

export function ImageViewer({ images }: { images: ViewerImage[] }) {
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState<"pan" | "zoom" | "window">("window");
  const [note, setNote] = useState("");
  const current = images[Math.min(index, images.length - 1)];
  const elementRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cornerstoneRef = useRef<Cornerstone | null>(null);
  const viewportRef = useRef<CornerstoneViewport | null>(null);
  const dragRef = useRef<{ x: number; y: number; viewport: CornerstoneViewport | null } | null>(null);
  const photoRef = useRef<{ bitmap: ImageBitmap; zoom: number; panX: number; panY: number; center: number; width: number } | null>(null);

  useEffect(() => {
    if (!current) {
      return;
    }
    const element = elementRef.current;
    const canvas = canvasRef.current;
    let cancelled = false;
    let cornerstone: Cornerstone | null = null;

    async function load() {
      const response = await fetch(`/pacs/images/${current.id}`);
      if (!response.ok || cancelled) {
        setNote("The image could not be opened.");
        return;
      }
      if (current.media === "DICOM") {
        const pixels = readDicomPixels(new Uint8Array(await response.arrayBuffer()));
        if (!pixels || !element || cancelled) {
          setNote("The image could not be opened.");
          return;
        }
        const imported = await import("cornerstone-core");
        cornerstone = imported.default;
        cornerstone.enable(element);
        cornerstoneRef.current = cornerstone;
        const center = current.windowCenter ?? pixels.windowCenter;
        const width = current.windowWidth ?? pixels.windowWidth;
        cornerstone.displayImage(element, {
          imageId: current.id,
          minPixelValue: pixels.min,
          maxPixelValue: pixels.max,
          slope: pixels.slope,
          intercept: pixels.intercept,
          windowCenter: center,
          windowWidth: width,
          render: cornerstone.renderGrayscaleImage,
          getPixelData: () => pixels.pixels,
          rows: pixels.rows,
          columns: pixels.columns,
          height: pixels.rows,
          width: pixels.columns,
          color: false,
          columnPixelSpacing: 1,
          rowPixelSpacing: 1,
          invert: pixels.invert,
          sizeInBytes: pixels.pixels.byteLength,
        });
        cornerstone.resize(element, true);
        viewportRef.current = cornerstone.getViewport(element) ?? null;
        setNote("");
        return;
      }
      if (!canvas || cancelled) {
        return;
      }
      const bitmap = await createImageBitmap(await response.blob());
      if (cancelled) {
        bitmap.close();
        return;
      }
      photoRef.current = { bitmap, zoom: 1, panX: 0, panY: 0, center: 127, width: 256 };
      drawPhoto(canvas, photoRef.current);
      setNote("");
    }

    load().catch(() => setNote("The image could not be opened."));
    return () => {
      cancelled = true;
      photoRef.current?.bitmap.close();
      photoRef.current = null;
      if (cornerstone && element) {
        cornerstone.disable(element);
      }
      cornerstoneRef.current = null;
      viewportRef.current = null;
    };
  }, [current]);

  function onWheel(event: React.WheelEvent) {
    event.preventDefault();
    setIndex((value) => {
      const next = value + (event.deltaY > 0 ? 1 : -1);
      return Math.min(Math.max(next, 0), images.length - 1);
    });
  }

  function onPointerDown(event: React.PointerEvent<HTMLElement>) {
    const viewport = viewportRef.current;
    dragRef.current = {
      x: event.clientX,
      y: event.clientY,
      viewport: viewport ? { scale: viewport.scale, translation: { ...viewport.translation }, voi: { ...viewport.voi } } : null,
    };
  }

  function onPointerMove(event: React.PointerEvent<HTMLElement>) {
    const drag = dragRef.current;
    if (!drag || !current) {
      return;
    }
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (current.media === "DICOM" && elementRef.current && drag.viewport && cornerstoneRef.current) {
      const viewport = {
        ...drag.viewport,
        translation: { ...drag.viewport.translation },
        voi: { ...drag.viewport.voi },
      };
      if (mode === "pan") {
        viewport.translation.x += dx;
        viewport.translation.y += dy;
      } else if (mode === "zoom") {
        viewport.scale = Math.min(8, Math.max(0.2, drag.viewport.scale * (1 + -dy / 200)));
      } else {
        viewport.voi.windowWidth = Math.max(1, drag.viewport.voi.windowWidth + dx);
        viewport.voi.windowCenter = drag.viewport.voi.windowCenter + dy;
      }
      cornerstoneRef.current.setViewport(elementRef.current, viewport);
      viewportRef.current = viewport;
      return;
    }
    const photo = photoRef.current;
    const canvas = canvasRef.current;
    if (!photo || !canvas) {
      return;
    }
    if (mode === "pan") {
      photo.panX += dx;
      photo.panY += dy;
    } else if (mode === "zoom") {
      photo.zoom = Math.min(8, Math.max(0.2, photo.zoom * (1 + -dy / 200)));
    } else {
      photo.width = Math.max(1, photo.width + dx);
      photo.center += dy;
    }
    drag.x = event.clientX;
    drag.y = event.clientY;
    drawPhoto(canvas, photo);
  }

  if (!current) {
    return <p className="text-sm text-slate-600">No images stored for this exam.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <ModeButton current={mode} mode="pan" label="Pan" onSelect={setMode} />
        <ModeButton current={mode} mode="zoom" label="Zoom" onSelect={setMode} />
        <ModeButton current={mode} mode="window" label="Window level" onSelect={setMode} />
        <button type="button" className="rounded-md border border-blue-100 px-3 py-1.5 text-sm" onClick={() => setIndex((value) => Math.max(0, value - 1))}>
          Previous image
        </button>
        <button
          type="button"
          className="rounded-md border border-blue-100 px-3 py-1.5 text-sm"
          onClick={() => setIndex((value) => Math.min(images.length - 1, value + 1))}
        >
          Next image
        </button>
      </div>
      <p className="text-sm text-slate-600">
        Series {current.seriesNumber}, image {index + 1} of {images.length}. Scroll to move through the series.
      </p>
      <input
        aria-label="Series image"
        type="range"
        min={0}
        max={Math.max(images.length - 1, 0)}
        value={index}
        onChange={(event) => setIndex(Number(event.target.value))}
      />
      <div className="overflow-hidden rounded-lg border border-slate-300 bg-black" onWheel={onWheel}>
        <div
          ref={elementRef}
          className={`h-[512px] w-full ${current.media === "DICOM" ? "block" : "hidden"}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={() => {
            dragRef.current = null;
          }}
        />
        <canvas
          ref={canvasRef}
          width={512}
          height={512}
          className={`h-[512px] w-full ${current.media === "DICOM" ? "hidden" : "block"}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={() => {
            dragRef.current = null;
          }}
        />
      </div>
      {note ? <p className="text-sm text-destructive">{note}</p> : null}
    </div>
  );
}

function ModeButton({
  current,
  mode,
  label,
  onSelect,
}: {
  current: string;
  mode: "pan" | "zoom" | "window";
  label: string;
  onSelect: (mode: "pan" | "zoom" | "window") => void;
}) {
  return (
    <button
      type="button"
      className={`rounded-md px-3 py-1.5 text-sm ${current === mode ? "bg-blue-700 text-white" : "border border-blue-100"}`}
      onClick={() => onSelect(mode)}
    >
      {label}
    </button>
  );
}

function drawPhoto(
  canvas: HTMLCanvasElement,
  photo: { bitmap: ImageBitmap; zoom: number; panX: number; panY: number; center: number; width: number },
) {
  const context = canvas.getContext("2d");
  if (!context) {
    return;
  }
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.fillStyle = "black";
  context.fillRect(0, 0, canvas.width, canvas.height);
  const contrast = Math.max(0.2, photo.width / 128);
  const brightness = Math.max(0.2, photo.center / 127);
  context.filter = `contrast(${contrast}) brightness(${brightness})`;
  context.translate(canvas.width / 2 + photo.panX, canvas.height / 2 + photo.panY);
  context.scale(photo.zoom, photo.zoom);
  context.drawImage(photo.bitmap, -photo.bitmap.width / 2, -photo.bitmap.height / 2);
  context.filter = "none";
}
