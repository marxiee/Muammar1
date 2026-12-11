import { Database, HardDrive, Plus, X } from 'lucide-react';
import React, { useState } from 'react';
import { Bucket } from '../types';
import { validateBucketName } from '../utils/fileHelpers';

interface SidebarProps {
  buckets: Bucket[];
  activeBucketId: string | null;
  itemCountsByBucket: Record<string, number>;
  totalBytesUsed: number;
  isLoading: boolean;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onSelectBucket: (bucketId: string) => void;
  onCreateBucket: (name: string) => Promise<boolean>;
}

// Sidebar kiri berisi judul, tombol buat bucket, daftar bucket, dan ringkasan pemakaian
export function Sidebar({
  buckets,
  activeBucketId,
  itemCountsByBucket,
  totalBytesUsed,
  isLoading,
  isOpenMobile,
  onCloseMobile,
  onSelectBucket,
  onCreateBucket,
}: SidebarProps) {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newBucketName, setNewBucketName] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const totalKB = Math.round(totalBytesUsed / 1024).toLocaleString('id-ID');

  const handleOpenForm = () => {
    setShowCreateForm(true);
    setNewBucketName('');
    setValidationError(null);
  };

  const handleCancelForm = () => {
    setShowCreateForm(false);
    setNewBucketName('');
    setValidationError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const existingNames = buckets.map((b) => b.name);
    const error = validateBucketName(newBucketName, existingNames);
    if (error) {
      setValidationError(error);
      return;
    }

    setIsSubmitting(true);
    const ok = await onCreateBucket(newBucketName.trim());
    setIsSubmitting(false);
    if (ok) {
      setShowCreateForm(false);
      setNewBucketName('');
      setValidationError(null);
    }
  };

  const sidebarContent = (
    <aside className="flex flex-col h-full w-72 bg-white border-r border-slate-200 select-none">
      {/* Bagian atas: identitas aplikasi */}
      <div className="px-5 pt-5 pb-4 border-b border-slate-200">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#0f7b6c] text-white flex items-center justify-center shrink-0">
              <HardDrive className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-bold tracking-tight text-slate-900 truncate">
                Bucket Storage
              </h1>
              <p className="text-xs text-slate-500 truncate">Universitas Pamulang</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100 cursor-pointer"
            aria-label="Tutup menu samping"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tombol hijau lebar Buat bucket */}
        <button
          type="button"
          onClick={handleOpenForm}
          className="mt-4 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0f7b6c] hover:bg-[#0c6357] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Buat bucket
        </button>

        {/* Form input nama bucket baru */}
        {showCreateForm && (
          <form onSubmit={handleSubmit} className="mt-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
            <label htmlFor="new-bucket-input" className="block text-xs font-medium text-slate-700 mb-1.5">
              Nama bucket baru
            </label>
            <input
              id="new-bucket-input"
              type="text"
              value={newBucketName}
              onChange={(e) => {
                setNewBucketName(e.target.value.toLowerCase());
                if (validationError) setValidationError(null);
              }}
              placeholder="contoh: bucket-lab-ti"
              autoFocus
              disabled={isSubmitting}
              className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0f7b6c]/25 focus:border-[#0f7b6c] font-mono"
            />
            <p className="mt-1 text-[11px] text-slate-500 leading-snug">
              Gunakan huruf kecil, angka, atau tanda hubung (-).
            </p>
            {validationError && (
              <p className="mt-1.5 text-xs text-red-600 leading-snug">{validationError}</p>
            )}
            <div className="flex items-center justify-end gap-2 mt-3">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleCancelForm}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-300 rounded-md transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-3 py-1.5 text-xs font-medium text-white bg-[#0f7b6c] hover:bg-[#0c6357] rounded-md transition-colors cursor-pointer disabled:opacity-60"
              >
                {isSubmitting ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Daftar bucket */}
      <div className="flex-1 overflow-y-auto px-3 py-3">
        <div className="px-2 mb-2 text-xs font-semibold text-slate-500">
          Daftar Bucket ({buckets.length})
        </div>

        {isLoading ? (
          <div className="space-y-1.5 px-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="h-9 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : buckets.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-slate-500">
            Belum ada bucket. Klik &ldquo;Buat bucket&rdquo; untuk memulai.
          </div>
        ) : (
          <ul className="space-y-1">
            {buckets.map((bucket) => {
              const isActive = bucket.id === activeBucketId;
              const count = itemCountsByBucket[bucket.id] ?? 0;

              return (
                <li key={bucket.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectBucket(bucket.id);
                      onCloseMobile();
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#e6f4f1] text-[#0f7b6c] font-semibold'
                        : 'text-slate-700 hover:bg-slate-100 font-medium'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Database
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-[#0f7b6c]' : 'text-slate-400'
                        }`}
                      />
                      <span className="truncate">{bucket.name}</span>
                    </span>
                    <span
                      className={`text-xs font-mono tabular-nums shrink-0 ${
                        isActive ? 'text-[#0f7b6c]' : 'text-slate-400'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Footer kecil ringkasan penyimpanan */}
      <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/70">
        <p className="text-xs text-slate-600 tabular-nums">
          Total terpakai: <span className="font-semibold text-slate-800">{totalKB} KB</span> di{' '}
          <span className="font-semibold text-slate-800">{buckets.length}</span> bucket
        </p>
      </div>
    </aside>
  );

  return (
    <>
      {/* Sidebar desktop */}
      <div className="hidden lg:block h-full shrink-0">{sidebarContent}</div>

      {/* Drawer mobile */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full shadow-xl">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
