import { Download, X } from 'lucide-react';
import { useEffect } from 'react';
import { StorageItem } from '../types';
import { formatBytes, formatTimestamp } from '../utils/fileHelpers';

interface ImagePreviewModalProps {
  item: StorageItem | null;
  bucketName: string;
  onClose: () => void;
  onDownload: (item: StorageItem) => void;
}

// Modal pratinjau khusus untuk file gambar JPG/JPEG
export function ImagePreviewModal({
  item,
  bucketName,
  onClose,
  onDownload,
}: ImagePreviewModalProps) {
  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="image-preview-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200">
          <div className="min-w-0">
            <h2 id="image-preview-title" className="text-sm font-semibold text-slate-900 truncate">
              {item.name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate font-mono tabular-nums">
              {bucketName}/{item.path} · {formatBytes(item.size)} · {formatTimestamp(item.createdAt)}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onDownload(item)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0f7b6c] hover:bg-[#0c6357] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              aria-label="Tutup pratinjau"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-6 bg-slate-50 flex items-center justify-center">
          {item.content ? (
            <img
              src={item.content}
              alt={item.name}
              referrerPolicy="no-referrer"
              className="max-w-full max-h-[68vh] object-contain rounded border border-slate-200 bg-white shadow-sm"
            />
          ) : (
            <p className="text-sm text-slate-500">Konten gambar tidak tersedia.</p>
          )}
        </div>
      </div>
    </div>
  );
}
