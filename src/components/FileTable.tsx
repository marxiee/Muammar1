import {
  Download,
  Eye,
  FileImage,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderOpen,
  Trash2,
} from 'lucide-react';
import { StorageItem } from '../types';
import {
  formatBytes,
  formatTimestamp,
  getFileExtension,
  getItemTypeLabel,
  isImageFile,
  isPdfFile,
} from '../utils/fileHelpers';

interface FileTableProps {
  items: StorageItem[];
  isLoading: boolean;
  onOpenFolder: (folderItem: StorageItem) => void;
  onViewFile: (fileItem: StorageItem) => void;
  onDownloadFile: (fileItem: StorageItem) => void;
  onDeleteItem: (item: StorageItem) => void;
}

// Memilih ikon visual sesuai tipe folder atau ekstensi dokumen
export function ItemIcon({ item }: { item: StorageItem }) {
  if (item.type === 'folder') {
    return <Folder className="w-5 h-5 text-amber-500 fill-amber-100 shrink-0" />;
  }
  const ext = getFileExtension(item.name);
  switch (ext) {
    case 'pdf':
      return <FileText className="w-5 h-5 text-red-600 shrink-0" />;
    case 'docx':
      return <FileText className="w-5 h-5 text-blue-600 shrink-0" />;
    case 'xlsx':
      return <FileSpreadsheet className="w-5 h-5 text-emerald-600 shrink-0" />;
    case 'jpg':
    case 'jpeg':
      return <FileImage className="w-5 h-5 text-teal-600 shrink-0" />;
    default:
      return <FileText className="w-5 h-5 text-slate-500 shrink-0" />;
  }
}

// Tabel isi folder aktif yang menampilkan folder di atas diikuti file
export function FileTable({
  items,
  isLoading,
  onOpenFolder,
  onViewFile,
  onDownloadFile,
  onDeleteItem,
}: FileTableProps) {
  const sortedItems = [...items].sort((a, b) => {
    if (a.type !== b.type) {
      return a.type === 'folder' ? -1 : 1;
    }
    return a.name.localeCompare(b.name, 'id-ID');
  });

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="divide-y divide-slate-100">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="px-5 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 flex-1">
                <div className="w-5 h-5 rounded bg-slate-100 animate-pulse" />
                <div className="h-4 w-48 rounded bg-slate-100 animate-pulse" />
              </div>
              <div className="h-4 w-24 rounded bg-slate-100 animate-pulse hidden sm:block" />
              <div className="h-4 w-16 rounded bg-slate-100 animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (sortedItems.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 px-6 py-14 text-center">
        <FolderOpen className="w-10 h-10 text-slate-300 mx-auto mb-3" />
        <p className="text-sm font-medium text-slate-700">
          Folder ini kosong. Unggah file atau buat folder baru.
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Seret berkas ke area di atas atau gunakan tombol di kanan atas.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500">
              <th className="py-3 pl-5 pr-3">Nama</th>
              <th className="py-3 px-3 hidden md:table-cell">Tipe</th>
              <th className="py-3 px-3 text-right">Ukuran</th>
              <th className="py-3 px-3 hidden sm:table-cell">Tanggal Diunggah</th>
              <th className="py-3 pl-3 pr-5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {sortedItems.map((item) => {
              const isFolder = item.type === 'folder';
              const canPreview =
                !isFolder && (isImageFile(item.name, item.mimeType) || isPdfFile(item.name, item.mimeType));

              return (
                <tr
                  key={item.id}
                  onClick={() => {
                    if (isFolder) onOpenFolder(item);
                  }}
                  className={`transition-colors ${
                    isFolder
                      ? 'hover:bg-[#e6f4f1]/40 cursor-pointer'
                      : 'hover:bg-slate-50/80'
                  }`}
                >
                  <td className="py-3 pl-5 pr-3 max-w-[260px] sm:max-w-sm">
                    <div className="flex items-center gap-3 min-w-0">
                      <ItemIcon item={item} />
                      <span
                        className={`truncate ${
                          isFolder ? 'font-semibold text-slate-900' : 'font-medium text-slate-800'
                        }`}
                        title={item.name}
                      >
                        {item.name}
                      </span>
                    </div>
                  </td>

                  <td className="py-3 px-3 text-xs text-slate-500 hidden md:table-cell whitespace-nowrap">
                    {getItemTypeLabel(item.type, item.name)}
                  </td>

                  <td className="py-3 px-3 text-right text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {isFolder ? '-' : formatBytes(item.size)}
                  </td>

                  <td className="py-3 px-3 text-xs tabular-nums text-slate-500 hidden sm:table-cell whitespace-nowrap">
                    {formatTimestamp(item.createdAt)}
                  </td>

                  <td
                    className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center justify-end gap-1">
                      {!isFolder && canPreview && (
                        <button
                          type="button"
                          onClick={() => onViewFile(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0f7b6c] hover:bg-[#e6f4f1] rounded-md transition-colors cursor-pointer"
                          title="Lihat file"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Lihat</span>
                        </button>
                      )}

                      {!isFolder && (
                        <button
                          type="button"
                          onClick={() => onDownloadFile(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                          title="Unduh file"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Unduh</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onDeleteItem(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                        title={isFolder ? 'Hapus folder' : 'Hapus file'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
