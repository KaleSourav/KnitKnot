import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, PenTool, Undo2, X } from 'lucide-react';
import { NOTE_CARD_STYLES, NOTE_STYLE_MAP } from '../data/catalog';
import type { BouquetNote } from '../types/bouquet';

interface MessageCardEditorProps {
  isOpen: boolean;
  initialNote: BouquetNote;
  onSave: (note: BouquetNote) => void;
  onClose: () => void;
}

interface StrokePoint {
  x: number;
  y: number;
}

interface Stroke {
  color: string;
  width: number;
  points: StrokePoint[];
}

const INK_COLORS = [
  { label: 'Grey / Black', value: '#3B1820' },
  { label: 'Burgundy Ink', value: '#811B2B' },
  { label: 'Blue Ink', value: '#2B4C7E' },
];

/**
 * Generates a continuous wavy scalloped border path matching real die-cut
 * stationery note cards (like reference IMG_0474).
 */
function buildScallopRectPath(w: number, h: number, amp = 7, countX = 16, countY = 10): string {
  const pts: string[] = [];
  const stepX = (w - 24) / countX;
  const stepY = (h - 24) / countY;
  const pad = 12;

  pts.push(`M ${pad} ${pad}`);
  // Top edge
  for (let i = 0; i < countX; i++) {
    const x1 = pad + i * stepX + stepX / 2;
    const x2 = pad + (i + 1) * stepX;
    pts.push(`Q ${x1} ${pad - amp}, ${x2} ${pad}`);
  }
  // Right edge
  for (let i = 0; i < countY; i++) {
    const y1 = pad + i * stepY + stepY / 2;
    const y2 = pad + (i + 1) * stepY;
    pts.push(`Q ${w - pad + amp} ${y1}, ${w - pad} ${y2}`);
  }
  // Bottom edge
  for (let i = 0; i < countX; i++) {
    const x1 = w - pad - i * stepX - stepX / 2;
    const x2 = w - pad - (i + 1) * stepX;
    pts.push(`Q ${x1} ${h - pad + amp}, ${x2} ${h - pad}`);
  }
  // Left edge
  for (let i = 0; i < countY; i++) {
    const y1 = h - pad - i * stepY - stepY / 2;
    const y2 = h - pad - (i + 1) * stepY;
    pts.push(`Q ${pad - amp} ${y1}, ${pad} ${y2}`);
  }
  pts.push('Z');
  return pts.join(' ');
}

const SCALLOP_BORDER_PATH = buildScallopRectPath(560, 340, 7, 15, 9);

export const MessageCardEditor: React.FC<MessageCardEditorProps> = ({
  isOpen,
  initialNote,
  onSave,
  onClose,
}) => {
  const [cardStyleId, setCardStyleId] = useState(initialNote.cardStyleId);
  const [typedMessage, setTypedMessage] = useState(initialNote.typedMessage);
  const [inkColor, setInkColor] = useState(initialNote.inkColor ?? INK_COLORS[0].value);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [preservedDataUrl, setPreservedDataUrl] = useState<string | null>(
    initialNote.handwritingDataUrl
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const isDrawingRef = useRef(false);

  useEffect(() => {
    if (!isOpen) return;
    setCardStyleId(initialNote.cardStyleId);
    setTypedMessage(initialNote.typedMessage);
    setInkColor(initialNote.inkColor ?? INK_COLORS[0].value);
    setPreservedDataUrl(initialNote.strokes?.length ? null : initialNote.handwritingDataUrl);
    setStrokes(initialNote.strokes ?? []);
    activeStrokeRef.current = null;
    isDrawingRef.current = false;
  }, [isOpen, initialNote]);

  // Redraw canvas whenever strokes or preserved image change
  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const drawAllStrokes = () => {
      for (const stroke of strokes) {
        if (stroke.points.length < 2) continue;
        ctx.save();
        ctx.strokeStyle = stroke.color;
        ctx.lineWidth = stroke.width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
        for (let i = 1; i < stroke.points.length; i++) {
          const prev = stroke.points[i - 1];
          const curr = stroke.points[i];
          const midX = (prev.x + curr.x) / 2;
          const midY = (prev.y + curr.y) / 2;
          ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
        }
        const last = stroke.points[stroke.points.length - 1];
        ctx.lineTo(last.x, last.y);
        ctx.stroke();
        ctx.restore();
      }
    };

    if (preservedDataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        drawAllStrokes();
      };
      img.src = preservedDataUrl;
      return () => { img.onload = null; };
    } else {
      drawAllStrokes();
    }
  }, [isOpen, strokes, preservedDataUrl]);

  if (!isOpen) return null;

  const activeStyle =
    NOTE_STYLE_MAP[cardStyleId] ?? NOTE_STYLE_MAP['note-pink-scallop'];

  const getCanvasPoint = (
    e: React.PointerEvent<HTMLCanvasElement>
  ): StrokePoint => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!e.isPrimary) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    isDrawingRef.current = true;
    activeStrokeRef.current = {
      color: inkColor,
      width: 3.4,
      points: [pt],
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    if (!e.isPrimary) return;
    const pt = getCanvasPoint(e);
    const stroke = activeStrokeRef.current;
    const prev = stroke.points[stroke.points.length - 1];
    stroke.points.push(pt);

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (ctx && prev) {
      ctx.save();
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      ctx.restore();
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!e.isPrimary) return;
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    isDrawingRef.current = false;
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    if (finished.points.length >= 2) {
      setStrokes((prev) => [...prev, finished]);
    }
  };

  const handleUndoStroke = () => {
    if (strokes.length > 0) {
      setStrokes((prev) => prev.slice(0, -1));
    } else if (preservedDataUrl) {
      setPreservedDataUrl(null);
    }
  };

  const handleClearCanvas = () => {
    setStrokes([]);
    setPreservedDataUrl(null);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  const hasDrawing = strokes.length > 0 || Boolean(preservedDataUrl);

  const handleSave = () => {
    const canvas = canvasRef.current;
    const handwritingDataUrl =
      hasDrawing && canvas ? canvas.toDataURL('image/png') : null;
    const trimmed = typedMessage.trim();

    onSave({
      cardStyleId,
      inkColor,
      strokes: preservedDataUrl ? undefined : strokes,
      typedMessage: trimmed,
      handwritingDataUrl,
      hasContent: Boolean(trimmed || handwritingDataUrl),
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="note-editor-heading"
      className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 bg-[#2C141A]/55 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[540px] max-h-full overflow-y-auto overscroll-contain rounded-[28px] bg-[#F5CBD2] shadow-[0_28px_70px_rgba(38,14,20,0.42)] p-4 sm:p-7 relative border border-[#FFFEF8]/60"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close note editor"
          className="absolute top-5 right-5 w-9 h-9 rounded-full bg-[#3B1820] text-[#FFFEF8] hover:bg-[#811B2B] flex items-center justify-center transition-colors cursor-pointer shadow-sm"
        >
          <X className="w-4 h-4" />
        </button>

        <h2
          id="note-editor-heading"
          className="font-script text-2xl sm:text-[26px] font-bold text-[#3B1820] pr-10 leading-tight"
        >
          A Little Note. A Lot of Love.
        </h2>
        <p className="text-xs sm:text-sm text-[#5E3841] mt-1">
          Write on the card with your pen, or type a message below.
        </p>

        {/* Stationery Card Style Selector */}
        <div className="mt-3 flex items-center gap-1.5 flex-wrap">
          {NOTE_CARD_STYLES.map((style) => {
            const active = style.id === cardStyleId;
            return (
              <button
                key={style.id}
                type="button"
                onClick={() => setCardStyleId(style.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer border ${
                  active
                    ? 'bg-[#FFFEF8] border-[#811B2B] text-[#811B2B] shadow-xs'
                    : 'bg-[#FFFEF8]/60 border-transparent text-[#5E3841] hover:bg-[#FFFEF8]'
                }`}
              >
                {style.name}
              </button>
            );
          })}
        </div>

        {/* Realistic Cream Note Card Framed by Wavy Scalloped SVG Border (like IMG_0474) */}
        <div
          className="mt-4 mx-auto max-w-[min(100%,90dvh)] rounded-xl shadow-[0_10px_28px_rgba(59,24,32,0.16)] relative overflow-hidden p-2.5"
          style={{ backgroundColor: activeStyle.bgColor }}
        >
          {/* Crisp Wavy Scalloped Stationery Frame */}
          <svg
            viewBox="0 0 560 340"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <path
              d={SCALLOP_BORDER_PATH}
              fill="none"
              stroke={activeStyle.borderColor}
              strokeWidth="4.2"
              strokeDasharray={activeStyle.pattern === 'stitch' ? '10 7' : undefined}
              strokeLinejoin="round"
            />
          </svg>

          <div className="relative w-full aspect-[16/9.7] rounded-lg overflow-hidden bg-transparent">
            <canvas
              ref={canvasRef}
              width={560}
              height={340}
              data-testid="handwriting-canvas"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{ touchAction: 'none' }}
              className="w-full h-full cursor-crosshair block relative z-10"
            />
            {!hasDrawing && !typedMessage.trim() && (
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-[#8A6770]/55">
                <PenTool className="w-5 h-5 mb-1.5" />
                <p className="text-sm font-medium">
                  Draw or sign your note here
                </p>
              </div>
            )}
            {typedMessage.trim() && (
              <div
                className="absolute bottom-3 inset-x-5 text-center pointer-events-none z-20"
                style={{
                  fontFamily: 'var(--font-handwritten)',
                  color: inkColor,
                }}
              >
                <p className="text-2xl sm:text-[26px] leading-snug drop-shadow-[0_1px_0_rgba(255,254,248,0.9)]">
                  {typedMessage}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Minimal Ink & Undo Controls */}
        <div className="mt-3 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-[#5E3841]">Ink:</span>
            {INK_COLORS.map((ink) => (
              <button
                key={ink.value}
                type="button"
                onClick={() => setInkColor(ink.value)}
                aria-label={ink.label}
                aria-pressed={inkColor === ink.value}
                className={`w-8 h-8 rounded-full border-4 cursor-pointer transition-transform ${
                  inkColor === ink.value
                    ? 'border-[#FFFEF8] ring-2 ring-[#3B1820]'
                    : 'border-[#FFFEF8]/80'
                }`}
                style={{ backgroundColor: ink.value }}
              />
            ))}
          </div>

          <button
            type="button"
            disabled={!hasDrawing}
            onClick={handleUndoStroke}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFFEF8]/80 text-[11px] font-semibold text-[#5E3841] hover:text-[#811B2B] disabled:opacity-45 cursor-pointer"
          >
            <Undo2 className="w-3 h-3" />
            <span>Undo stroke</span>
          </button>
        </div>

        {/* Clean Single-Line Typed Message Input (matches reference IMG_0474) */}
        <div className="mt-3.5">
          <label
            htmlFor="bouquet-typed-note"
            className="block text-xs font-bold text-[#3B1820] mb-1.5"
          >
            Your message
          </label>
          <input
            id="bouquet-typed-note"
            type="text"
            maxLength={140}
            value={typedMessage}
            style={{ color: inkColor }}
            onChange={(e) => setTypedMessage(e.target.value)}
            placeholder="Just a little something to make your day brighter."
            className="w-full px-4 py-2.5 rounded-xl bg-[#FFFEF8] border border-[#811B2B]/18 text-base lg:text-sm text-[#3B1820] placeholder:text-[#9A7A82] focus:outline-none focus:border-[#811B2B] shadow-xs"
          />
        </div>

        {/* Footer Actions: Underlined Clear Handwriting + Dark Pill Add This Note */}
        <div className="mt-3 sm:mt-5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleClearCanvas}
            className="text-xs min-h-11 font-semibold text-[#5E3841] underline decoration-[#5E3841]/50 underline-offset-4 hover:text-[#811B2B] cursor-pointer"
          >
            Clear handwriting
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-3 sm:px-6 min-h-11 py-2.5 rounded-full bg-[#3B1820] text-[#FFFEF8] font-script font-semibold text-sm hover:bg-[#811B2B] transition-colors shadow-md cursor-pointer"
          >
            <span>Add This Note</span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
