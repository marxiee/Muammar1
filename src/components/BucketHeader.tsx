import { FolderPlus, Menu, Search, Trash2, Upload, X } from 'lucide-react';
import React, { useRef, useState } from 'react';
import { Bucket } from '../types';

interface BucketHeaderProps {
  activeBucket: Bucket | null;
  searchQuery: string;
  searchAllBuckets: boolean;
  existingFolderNames: string[];
  isUploading: boolean;
  onSearchChange: (value: string) => void;
  onToggleSearchAllBuckets: (checked: boolean) => void;
  onCreateFolder: (folderName: string) => Promise<boolean>;
  onUploadFiles: (files: FileList | File[]) => void;
  onRequestDeleteBucket: () => void;
  onOpenMobileSidebar: () => void;
}

// Header area utama: nama bucket aktif, pencarian, tombol folder baru, unggah file, dan hapus bucket
export function BucketHeader({
  activeBucket,
  searchQuery,
  searchAllBuckets,
  existingFolderNames,
  isUploading,
  onSearchChange,
  onToggleSearchAllBuckets,
  onCreateFolder,
  onUploadFiles,
  onRequestDeleteBucket,
  onOpenMobileSidebar,
}: BucketHeaderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showFolderForm, setShowFolderForm] = useState(false);
  const [folderName, setFolderName] = useState('');
  const [folderError, setFolderError] = useState<string | null>(null);
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onUploadFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handleFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = folderName.trim();
    if (!trimmed) {
      setFolderError('Nama folder tidak boleh kosong.');
      return;
    }
    if (/[\\/]/.test(trimmed) || trimmed === '.' || trimmed === '..') {
      setFolderError('Nama folder tidak boleh mengandung "/" atau "\\".');
      return;
    }
    if (existingFolderNames.some((n) => n.toLowerCase() === trimmed.toLowerCase())) {
      setFolderError(`Folder "${trimmed}" sudah ada di lokasi ini.`);
      return;
    }

    setIsCreatingFolder(true);
    const ok = await onCreateFolder(trimmed);
    setIsCreatingFolder(false);
    if (ok) {
      setShowFolderForm(false);
      setFolderName('');
      setFolderError(null);
    }
  };

  return (
    <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-4">
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        {/* Kiri: tombol drawer mobile + nama bucket aktif */}
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="lg:hidden p-2 -ml-1 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors shrink-0 cursor-pointer"
            aria-label="Buka daftar bucket"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <h2 className="text-xl font-bold text-[#0f7b6c] tracking-tight truncate">
              {activeBucket ? activeBucket.name : 'Pilih Bucket'}
            </h2>
            {activeBucket?.description && (
              <p className="text-xs text-slate-500 mt-0.5 truncate">{activeBucket.description}</p>
            )}
          </div>
        </div>

        {/* Kanan: pencarian + aksi */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Input pencarian dan toggle semua bucket */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Cari nama..."
                aria-label="Cari nama file atau folder"
                className="w-full pl-9 pr-8 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#0f7b6c]/20 focus:border-[#0f7b6c] transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5 rounded cursor-pointer"
                  aria-label="Bersihkan pencarian"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-600 hover:text-slate-900 cursor-pointer whitespace-nowrap shrink-0 select-none px-1">
              <input
                type="checkbox"
                checked={searchAllBuckets}
                onChange={(e) => onToggleSearchAllBuckets(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-[#0f7b6c] focus:ring-[#0f7b6c] cursor-pointer accent-[#0f7b6c]"
              />
              Cari di semua bucket
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              disabled={!activeBucket}
              onClick={() => {
                setShowFolderForm((prev) => !prev);
                setFolderError(null);
                setFolderName('');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <FolderPlus className="w-4 h-4 text-slate-500" />
              Folder baru
            </button>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.docx,.xlsx,.jpg,.jpeg,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,image/jpeg"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={!activeBucket || isUploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-white bg-[#0f7b6c] hover:bg-[#0c6357] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-4 h-4" />
              {isUploading ? 'Mengunggah...' : 'Unggah file'}
            </button>

            <button
              type="button"
              disabled={!activeBucket}
              onClick={onRequestDeleteBucket}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-red-600 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
              Hapus bucket
            </button>
          </div>
        </div>
      </div>

      {/* Form inline pembuatan folder baru */}
      {showFolderForm && activeBucket && (
        <form
          onSubmit={handleFolderSubmit}
          className="mt-3 pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center gap-2.5"
        >
          <div className="flex-1 max-w-md">
            <input
              type="text"
              value={folderName}
              onChange={(e) => {
                setFolderName(e.target.value);
                if (folderError) setFolderError(null);
              }}
              placeholder="Masukkan nama folder baru (contoh: Tugas_Akhir)"
              autoFocus
              disabled={isCreatingFolder}
              className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0f7b6c]/20 focus:border-[#0f7b6c]"
            />
            {folderError && <p className="mt-1 text-xs text-red-600">{folderError}</p>}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="submit"
              disabled={isCreatingFolder}
              className="px-3.5 py-1.5 text-sm font-medium text-white bg-[#0f7b6c] hover:bg-[#0c6357] rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {isCreatingFolder ? 'Membuat...' : 'Buat folder'}
            </button>
            <button
              type="button"
              disabled={isCreatingFolder}
              onClick={() => {
                setShowFolderForm(false);
                setFolderName('');
                setFolderError(null);
              }}
              className="px-3 py-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Batal
            </button>
          </div>
        </form>
      )}
    </header>
  );
}
