import { Download, Eye, FolderInput, SearchX } from 'lucide-react';
import { Bucket, StorageItem } from '../types';
import {
  formatBytes,
  getItemTypeLabel,
  isImageFile,
  isPdfFile,
} from '../utils/fileHelpers';
import { ItemIcon } from './FileTable';

interface SearchResultsProps {
  query: string;
  results: StorageItem[];
  bucketsById: Record<string, Bucket>;
  searchAllBuckets: boolean;
  onSelectResult: (item: StorageItem) => void;
  onViewFile: (fileItem: StorageItem) => void;
  onDownloadFile: (fileItem: StorageItem) => void;
}

// Tampilan hasil pencarian rekursif (per bucket aktif atau seluruh bucket)
export function SearchResults({
  query,
  results,
  bucketsById,
  searchAllBuckets,
  onSelectResult,
  onViewFile,
  onDownloadFile,
}: SearchResultsProps) {
  const sortedResults = [...results].sort((a, b) => {
    if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
    return a.name.localeCompare(b.name, 'id-ID');
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
        <p className="tabular-nums">
          Ditemukan <span className="font-semibold text-slate-900">{sortedResults.length}</span> hasil untuk{' '}
          <span className="font-semibold text-slate-900">&ldquo;{query}&rdquo;</span>
          {searchAllBuckets ? ' di semua bucket' : ' di bucket aktif'}
        </p>
      </div>

      {sortedResults.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 px-6 py-14 text-center">
          <SearchX className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-700">
            Tidak ada hasil untuk &lsquo;{query}&rsquo;
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Coba kata kunci lain atau aktifkan opsi &ldquo;Cari di semua bucket&rdquo;.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="divide-y divide-slate-100">
            {sortedResults.map((item) => {
              const bucketName = bucketsById[item.bucketId]?.name || 'bucket';
              const locationPath = item.path ? `${bucketName}/${item.path}` : `${bucketName}/`;
              const isFolder = item.type === 'folder';
              const canPreview =
                !isFolder && (isImageFile(item.name, item.mimeType) || isPdfFile(item.name, item.mimeType));

              return (
                <div
                  key={item.id}
                  onClick={() => onSelectResult(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectResult(item);
                    }
                  }}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#e6f4f1]/40 transition-colors cursor-pointer"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="mt-0.5">
                      <ItemIcon item={item} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{item.name}</p>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 mt-0.5">
                        <span className="font-mono text-slate-600 truncate max-w-md">
                          {locationPath}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{getItemTypeLabel(item.type, item.name)}</span>
                        {!isFolder && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{formatBytes(item.size)}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div
                    className="flex items-center gap-1.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {!isFolder && canPreview && (
                      <button
                        type="button"
                        onClick={() => onViewFile(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0f7b6c] hover:bg-[#e6f4f1] rounded-md transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Lihat
                      </button>
                    )}
                    {!isFolder && (
                      <button
                        type="button"
                        onClick={() => onDownloadFile(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Unduh
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectResult(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                    >
                      <FolderInput className="w-3.5 h-3.5" />
                      Buka folder
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
