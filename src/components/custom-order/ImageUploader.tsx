import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, ImagePlus, Loader2, UploadCloud, X } from 'lucide-react';
import {
  MAX_CUSTOM_ORDER_IMAGES,
  type CustomOrderImageRef,
  validateImageMeta,
} from '../../../shared/customOrders';
import { uploadReferenceImage } from '../../lib/customOrdersApi';

interface UploadItem {
  id: string;
  name: string;
  previewUrl: string;
  progress: number;
  status: 'uploading' | 'success' | 'error';
  error?: string;
  ref?: CustomOrderImageRef;
}

interface ImageUploaderProps {
  images: CustomOrderImageRef[];
  onChange: (images: CustomOrderImageRef[]) => void;
  onUploadingChange?: (uploading: boolean) => void;
  disabled?: boolean;
}

let seq = 0;
const nextId = () => `img_${Date.now()}_${seq++}`;

export const ImageUploader: React.FC<ImageUploaderProps> = ({
  images,
  onChange,
  onUploadingChange,
  disabled,
}) => {
  const [items, setItems] = useState<UploadItem[]>(() =>
    images.map((ref) => ({
      id: nextId(),
      name: ref.name || 'reference image',
      previewUrl: ref.url,
      progress: 100,
      status: 'success' as const,
      ref,
    }))
  );
  const [isDragging, setIsDragging] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const successfulRefs = items.filter((i) => i.status === 'success' && i.ref).map((i) => i.ref!);
  const isUploading = items.some((i) => i.status === 'uploading');
  const successSignature = successfulRefs.map((r) => `${r.url}:${r.name}:${r.size}`).join('|');

  useEffect(() => {
    onChange(successfulRefs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [successSignature]);

  useEffect(() => {
    onUploadingChange?.(isUploading);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isUploading]);

  const acceptedCount = items.length;

  const startUpload = useCallback(
    async (file: File) => {
      const id = nextId();
      const previewUrl = URL.createObjectURL(file);
      setItems((prev) => [...prev, { id, name: file.name, previewUrl, progress: 0, status: 'uploading' }]);

      try {
        const ref = await uploadReferenceImage(file, (percent) => {
          setItems((prev) => prev.map((it) => (it.id === id ? { ...it, progress: percent } : it)));
        });
        setItems((prev) =>
          prev.map((it) => (it.id === id ? { ...it, status: 'success', progress: 100, ref } : it))
        );
      } catch (err: any) {
        setItems((prev) =>
          prev.map((it) =>
            it.id === id
              ? { ...it, status: 'error', error: err?.message || 'Upload failed. Please try again.' }
              : it
          )
        );
      }
    },
    []
  );

  const handleFiles = useCallback(
    (fileList: FileList | File[]) => {
      const incoming = Array.from(fileList);
      setNotice(null);

      const room = MAX_CUSTOM_ORDER_IMAGES - acceptedCount;
      if (room <= 0) {
        setNotice(`You can add up to ${MAX_CUSTOM_ORDER_IMAGES} reference images.`);
        return;
      }

      const queued: File[] = [];
      for (const file of incoming) {
        if (queued.length >= room) {
          setNotice(`You can add up to ${MAX_CUSTOM_ORDER_IMAGES} reference images.`);
          break;
        }
        const metaError = validateImageMeta({ name: file.name, type: file.type, size: file.size });
        if (metaError) {
          setNotice(metaError);
          continue;
        }
        queued.push(file);
      }

      queued.forEach((file) => void startUpload(file));
    },
    [acceptedCount, startUpload]
  );

  const removeItem = (id: string) => {
    setItems((prev) => {
      const target = prev.find((it) => it.id === id);
      if (target && target.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((it) => it.id !== id);
    });
  };

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    if (e.dataTransfer?.files?.length) handleFiles(e.dataTransfer.files);
  };

  return (
    <div className="w-full">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={onDrop}
        className={[
          'relative rounded-[24px] border-[3px] border-dashed px-6 py-10 text-center transition-all duration-300',
          isDragging
            ? 'border-[#811B2B] bg-[#FFF5CC] scale-[1.01] shadow-[0_18px_40px_-20px_rgba(129,27,43,0.55)]'
            : 'border-[#811B2B]/50 bg-[#FFF5CC]/60',
          disabled ? 'opacity-60' : '',
        ].join(' ')}
      >
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#FFFEF8] shadow-[4px_4px_0_0_#811B2B]">
          <UploadCloud className="h-7 w-7 text-[#811B2B]" strokeWidth={2.4} />
        </div>

        <p className="mt-4 font-heading-playful text-lg font-bold text-[#2D2424]">Drop your inspiration here</p>
        <p className="mt-1 text-sm text-[#2D2424]/70">Or browse files from your device.</p>

        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          className="mt-5 inline-flex items-center gap-2 rounded-full border-[3px] border-[#811B2B] bg-[#811B2B] px-6 py-3 font-ui text-sm font-semibold text-[#FFFEF8] shadow-[4px_4px_0_0_#641623] transition-transform hover:-translate-y-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_0_#641623] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <ImagePlus className="h-4 w-4" strokeWidth={2.6} />
          Upload Images
        </button>

        <p className="mt-3 text-xs text-[#2D2424]/60">
          JPG, JPEG, PNG or WEBP · up to {MAX_CUSTOM_ORDER_IMAGES} images · max 10 MB each (emailed directly, never stored)
        </p>

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="sr-only"
          disabled={disabled}
          onChange={(e) => {
            if (e.target.files?.length) handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      {notice && (
        <div className="mt-3 flex items-start gap-2 rounded-2xl border border-[#D2312B]/40 bg-[#F8D9D8] px-4 py-3 text-sm text-[#811B2B]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2.6} />
          <span>{notice}</span>
        </div>
      )}

      {items.length > 0 && (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {items.map((item) => (
            <li
              key={item.id}
              className="group relative overflow-hidden rounded-[18px] border-[3px] border-[#641623]/80 bg-[#FFFEF8] shadow-[4px_4px_0_0_#641623]/70"
            >
              <div className="aspect-square w-full overflow-hidden bg-[#FFF5CC]">
                <img
                  src={item.previewUrl}
                  alt={item.name}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              </div>

              {item.status === 'uploading' && (
                <div className="absolute inset-x-0 bottom-0 bg-[#FFFEF8]/95 px-2 py-2">
                  <div className="flex items-center gap-2 text-[11px] font-semibold text-[#811B2B]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2.6} />
                    Uploading {item.progress}%
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#EDE1D2]">
                    <div
                      className="h-full rounded-full bg-[#811B2B] transition-[width] duration-200"
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                </div>
              )}

              {item.status === 'error' && (
                <div className="absolute inset-x-0 bottom-0 bg-[#F8D9D8] px-2 py-1.5 text-[11px] font-medium text-[#811B2B]">
                  <span className="flex items-start gap-1">
                    <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" strokeWidth={2.6} />
                    {item.error}
                  </span>
                </div>
              )}

              {item.status === 'success' && (
                <div className="absolute left-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#FFFEF8] text-emerald-600 shadow">
                  <CheckCircle2 className="h-4 w-4" strokeWidth={2.6} />
                </div>
              )}

              <button
                type="button"
                onClick={() => removeItem(item.id)}
                aria-label={`Remove ${item.name}`}
                className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#641623] bg-[#FFFEF8] text-[#641623] shadow transition-transform hover:scale-110"
              >
                <X className="h-3.5 w-3.5" strokeWidth={3} />
              </button>

              <p className="truncate px-2 py-1.5 text-[11px] text-[#2D2424]/70" title={item.name}>
                {item.name}
              </p>
            </li>
          ))}
        </ul>
      )}

      {isUploading && (
        <p className="mt-2 text-xs text-[#2D2424]/60">Please wait for your images to finish uploading.</p>
      )}
    </div>
  );
};
