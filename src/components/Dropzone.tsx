import { CloudUpload } from 'lucide-react';
import React, { useRef, useState } from 'react';

interface DropzoneProps {
  bucketName: string;
  currentPath: string;
  isUploading: boolean;
  uploadProgress: { current: number; total: number } | null;
  onFilesDropped: (files: FileList | File[]) => void;
}

// Area drag & drop file ke folder aktif
export function Dropzone({
  bucketName,
  currentPath,
  isUploading,
  uploadProgress,
  onFilesDropped,
}: DropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const dragDepthRef = useRef(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesDropped(e.dataTransfer.files);
    }
  };

  const handleClickUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFilesDropped(e.target.files);
      e.target.value = '';
    }
  };

  const destinationLabel = `${bucketName}/${currentPath}`;

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => {
        if (!isUploading) inputRef.current?.click();
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !isUploading) {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      aria-label={`Unggah file ke ${destinationLabel}`}
      className={`rounded-xl border-2 border-dashed px-6 py-5 text-center transition-colors cursor-pointer select-none ${
        isDragging
          ? 'border-[#0f7b6c] bg-[#e6f4f1] text-[#0f7b6c]'
          : 'border-slate-300 bg-white hover:border-[#0f7b6c]/60 hover:bg-slate-50/80 text-slate-600'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".pdf,.docx,.xlsx,.jpg,.jpeg,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,image/jpeg"
        onChange={handleClickUpload}
        className="hidden"
      />

      <div className="flex flex-col items-center justify-center gap-1.5">
        <CloudUpload
          className={`w-6 h-6 transition-colors ${
            isDragging ? 'text-[#0f7b6c]' : 'text-slate-400'
          }`}
        />

        {isUploading && uploadProgress ? (
          <div className="w-full max-w-xs mt-1">
            <p className="text-sm font-medium text-[#0f7b6c] tabular-nums">
              Mengunggah {uploadProgress.current} dari {uploadProgress.total} file...
            </p>
            <div className="mt-2 h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0f7b6c] transition-all duration-150"
                style={{
                  width: `${Math.round((uploadProgress.current / uploadProgress.total) * 100)}%`,
                }}
              />
            </div>
          </div>
        ) : (
          <>
            <p className="text-sm">
              Seret file ke sini untuk mengunggah ke{' '}
              <span className="font-semibold text-slate-900 font-mono break-all">
                {destinationLabel}
              </span>
            </p>
            <p className="text-xs text-slate-500">
              Format yang didukung: PDF, DOCX, XLSX, JPG/JPEG · Maksimal 700 KB per file
            </p>
          </>
        )}
      </div>
    </div>
  );
}
