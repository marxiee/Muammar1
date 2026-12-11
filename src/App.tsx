import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { Database } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Breadcrumb } from './components/Breadcrumb';
import { BucketHeader } from './components/BucketHeader';
import { ConfirmModal } from './components/ConfirmModal';
import { Dropzone } from './components/Dropzone';
import { FileTable } from './components/FileTable';
import { ImagePreviewModal } from './components/ImagePreviewModal';
import { SearchResults } from './components/SearchResults';
import { Sidebar } from './components/Sidebar';
import { Toast } from './components/Toast';
import { db, handleFirestoreError, OperationType, testConnection } from './firebase';
import { Bucket, ConfirmDialogState, StorageItem, ToastMessage } from './types';
import {
  downloadFileFromDataUrl,
  isImageFile,
  isPdfFile,
  openPdfInNewTab,
  readFileAsDataUrl,
  validateUploadFile,
} from './utils/fileHelpers';
import { ensureInitialSeedData } from './utils/seedData';

// Membuat ID dokumen Firestore yang aman dan valid
function createSafeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export default function App() {
  const [buckets, setBuckets] = useState<Bucket[]>([]);
  const [items, setItems] = useState<StorageItem[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [activeBucketId, setActiveBucketId] = useState<string | null>(null);
  const [currentPath, setCurrentPath] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchAllBuckets, setSearchAllBuckets] = useState<boolean>(false);

  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ current: number; total: number } | null>(null);
  const [previewItem, setPreviewItem] = useState<StorageItem | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState>({
    isOpen: false,
    title: '',
    message: '',
    confirmLabel: 'Hapus',
    isDanger: true,
    onConfirm: () => {},
  });
  const [isConfirmProcessing, setIsConfirmProcessing] = useState(false);

  // Menampilkan notifikasi toast dan otomatis menghilang setelah 4 detik
  const addToast = useCallback((type: ToastMessage['type'], message: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Inisialisasi koneksi Firestore dan pengisian data awal Universitas Pamulang
  useEffect(() => {
    let active = true;
    async function init() {
      const connected = await testConnection();
      if (!connected && active) {
        addToast('error', 'Koneksi ke Firestore gagal. Periksa konfigurasi Firebase.');
        return;
      }
      try {
        await ensureInitialSeedData();
      } catch (err) {
        console.error('Gagal melakukan seeding awal:', err);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [addToast]);

  // Listener realtime untuk daftar bucket dan seluruh item (folder/file)
  useEffect(() => {
    let bucketsLoaded = false;
    let itemsLoaded = false;

    const bucketsQuery = query(collection(db, 'buckets'), orderBy('name', 'asc'), limit(100));
    const unsubBuckets = onSnapshot(
      bucketsQuery,
      (snapshot) => {
        const nextBuckets: Bucket[] = snapshot.docs.map((d) => ({
          id: d.id,
          name: d.data().name as string,
          description: d.data().description as string | undefined,
          createdAt: d.data().createdAt ?? null,
        }));
        setBuckets(nextBuckets);
        bucketsLoaded = true;
        if (itemsLoaded) setIsLoadingData(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'buckets');
      }
    );

    const itemsQuery = query(collection(db, 'items'), limit(1000));
    const unsubItems = onSnapshot(
      itemsQuery,
      (snapshot) => {
        const nextItems: StorageItem[] = snapshot.docs.map((d) => ({
          id: d.id,
          bucketId: d.data().bucketId as string,
          path: (d.data().path as string) ?? '',
          name: d.data().name as string,
          type: d.data().type as 'folder' | 'file',
          size: Number(d.data().size ?? 0),
          mimeType: (d.data().mimeType as string) ?? 'application/octet-stream',
          content: d.data().content as string | undefined,
          createdAt: d.data().createdAt ?? null,
        }));
        setItems(nextItems);
        itemsLoaded = true;
        if (bucketsLoaded) setIsLoadingData(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'items');
      }
    );

    return () => {
      unsubBuckets();
      unsubItems();
    };
  }, []);

  // Memastikan selalu ada bucket aktif yang terpilih saat daftar bucket berubah
  useEffect(() => {
    if (buckets.length === 0) {
      setActiveBucketId(null);
      setCurrentPath('');
      return;
    }
    const stillExists = activeBucketId && buckets.some((b) => b.id === activeBucketId);
    if (!stillExists) {
      const preferred = buckets.find((b) => b.name === 'bucket-akademik') ?? buckets[0];
      setActiveBucketId(preferred.id);
      setCurrentPath('');
    }
  }, [buckets, activeBucketId]);

  const bucketsById = useMemo(() => {
    const map: Record<string, Bucket> = {};
    for (const b of buckets) map[b.id] = b;
    return map;
  }, [buckets]);

  const activeBucket = useMemo(
    () => (activeBucketId ? bucketsById[activeBucketId] ?? null : null),
    [activeBucketId, bucketsById]
  );

  // Hitung jumlah item per bucket dan total ukuran seluruh file
  const { itemCountsByBucket, totalBytesUsed } = useMemo(() => {
    const counts: Record<string, number> = {};
    let totalBytes = 0;
    for (const item of items) {
      counts[item.bucketId] = (counts[item.bucketId] ?? 0) + 1;
      if (item.type === 'file') {
        totalBytes += item.size;
      }
    }
    return { itemCountsByBucket: counts, totalBytesUsed: totalBytes };
  }, [items]);

  // Daftar item pada bucket dan folder yang sedang dibuka
  const currentFolderItems = useMemo(() => {
    if (!activeBucketId) return [];
    return items.filter((item) => item.bucketId === activeBucketId && item.path === currentPath);
  }, [items, activeBucketId, currentPath]);

  const existingFolderNames = useMemo(
    () => currentFolderItems.filter((i) => i.type === 'folder').map((i) => i.name),
    [currentFolderItems]
  );

  // Hasil pencarian rekursif (di bucket aktif atau di seluruh bucket)
  const trimmedSearch = searchQuery.trim();
  const searchResults = useMemo(() => {
    if (!trimmedSearch) return [];
    const q = trimmedSearch.toLowerCase();
    return items.filter((item) => {
      const inScope = searchAllBuckets || item.bucketId === activeBucketId;
      return inScope && item.name.toLowerCase().includes(q);
    });
  }, [items, trimmedSearch, searchAllBuckets, activeBucketId]);

  const handleSelectBucket = (bucketId: string) => {
    setActiveBucketId(bucketId);
    setCurrentPath('');
    setSearchQuery('');
  };

  // Membuat bucket baru di Firestore
  const handleCreateBucket = async (name: string): Promise<boolean> => {
    const newId = createSafeDocId('bucket');
    try {
      await setDoc(doc(db, 'buckets', newId), {
        name,
        createdAt: serverTimestamp(),
      });
      setActiveBucketId(newId);
      setCurrentPath('');
      setSearchQuery('');
      addToast('success', `Bucket "${name}" berhasil dibuat.`);
      return true;
    } catch (error) {
      addToast('error', `Gagal membuat bucket "${name}".`);
      handleFirestoreError(error, OperationType.CREATE, `buckets/${newId}`);
    }
  };

  // Menghapus bucket beserta seluruh folder dan file di dalamnya
  const handleRequestDeleteBucket = () => {
    if (!activeBucket) return;
    const bucketItems = items.filter((i) => i.bucketId === activeBucket.id);
    const bucketToDelete = activeBucket;

    setConfirmDialog({
      isOpen: true,
      title: `Hapus bucket "${bucketToDelete.name}"?`,
      message: `Bucket ini berisi ${bucketItems.length} item (folder dan file). Menghapus bucket ini akan menghapus seluruh folder dan file di dalamnya secara permanen.`,
      confirmLabel: 'Hapus bucket',
      isDanger: true,
      onConfirm: async () => {
        setIsConfirmProcessing(true);
        try {
          // Hapus dalam batch maksimal 450 operasi per commit
          for (let i = 0; i < bucketItems.length; i += 450) {
            const batch = writeBatch(db);
            const slice = bucketItems.slice(i, i + 450);
            for (const item of slice) {
              batch.delete(doc(db, 'items', item.id));
            }
            await batch.commit();
          }
          await deleteDoc(doc(db, 'buckets', bucketToDelete.id));
          setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
          addToast(
            'success',
            `Bucket "${bucketToDelete.name}" dan ${bucketItems.length} item di dalamnya berhasil dihapus.`
          );
        } catch (error) {
          addToast('error', `Gagal menghapus bucket "${bucketToDelete.name}".`);
          handleFirestoreError(error, OperationType.DELETE, `buckets/${bucketToDelete.id}`);
        } finally {
          setIsConfirmProcessing(false);
        }
      },
    });
  };

  // Membuat folder baru di lokasi path aktif
  const handleCreateFolder = async (folderName: string): Promise<boolean> => {
    if (!activeBucketId) return false;
    const newId = createSafeDocId('folder');
    try {
      await setDoc(doc(db, 'items', newId), {
        bucketId: activeBucketId,
        path: currentPath,
        name: folderName,
        type: 'folder',
        size: 0,
        mimeType: 'inode/directory',
        createdAt: serverTimestamp(),
      });
      addToast('success', `Folder "${folderName}" berhasil dibuat.`);
      return true;
    } catch (error) {
      addToast('error', `Gagal membuat folder "${folderName}".`);
      handleFirestoreError(error, OperationType.CREATE, `items/${newId}`);
    }
  };

  // Mengunggah satu atau beberapa file sekaligus (dari tombol maupun drag & drop)
  const handleUploadFiles = async (fileList: FileList | File[]) => {
    if (!activeBucketId) return;
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const existingNamesInFolder = new Set(
      currentFolderItems.map((item) => item.name.toLowerCase())
    );

    const validFiles: { file: File; mimeType: string }[] = [];
    for (const file of files) {
      const check = validateUploadFile(file);
      if (!check.valid || !check.mimeType) {
        addToast('error', check.error || `File "${file.name}" tidak valid.`);
        continue;
      }
      if (existingNamesInFolder.has(file.name.toLowerCase())) {
        addToast('error', `File "${file.name}" sudah ada di folder ini.`);
        continue;
      }
      existingNamesInFolder.add(file.name.toLowerCase());
      validFiles.push({ file, mimeType: check.mimeType });
    }

    if (validFiles.length === 0) return;

    setIsUploading(true);
    setUploadProgress({ current: 0, total: validFiles.length });
    let successCount = 0;

    try {
      for (let i = 0; i < validFiles.length; i++) {
        const { file, mimeType } = validFiles[i];
        setUploadProgress({ current: i + 1, total: validFiles.length });

        const base64DataUrl = await readFileAsDataUrl(file);
        const newId = createSafeDocId('file');

        await setDoc(doc(db, 'items', newId), {
          bucketId: activeBucketId,
          path: currentPath,
          name: file.name,
          type: 'file',
          size: file.size,
          mimeType,
          content: base64DataUrl,
          createdAt: serverTimestamp(),
        });
        successCount += 1;
      }

      if (successCount > 0) {
        addToast(
          'success',
          successCount === 1
            ? `File "${validFiles[0].file.name}" berhasil diunggah.`
            : `${successCount} file berhasil diunggah ke ${activeBucket?.name}/${currentPath}`
        );
      }
    } catch (error) {
      addToast('error', 'Terjadi kesalahan saat menyimpan file ke Firestore.');
      handleFirestoreError(error, OperationType.CREATE, 'items');
    } finally {
      setIsUploading(false);
      setUploadProgress(null);
    }
  };

  // Membuka folder saat diklik
  const handleOpenFolder = (folderItem: StorageItem) => {
    setCurrentPath(`${folderItem.path}${folderItem.name}/`);
  };

  // Melihat file (JPG di modal, PDF di tab baru, lainnya diunduh)
  const handleViewFile = (fileItem: StorageItem) => {
    if (!fileItem.content) {
      addToast('error', `Konten file "${fileItem.name}" tidak tersedia.`);
      return;
    }

    if (isImageFile(fileItem.name, fileItem.mimeType)) {
      setPreviewItem(fileItem);
      return;
    }

    if (isPdfFile(fileItem.name, fileItem.mimeType)) {
      const opened = openPdfInNewTab(fileItem.content, fileItem.name);
      if (!opened) {
        addToast('error', 'Gagal membuka PDF di tab baru. Coba unduh file secara langsung.');
      }
      return;
    }

    handleDownloadFile(fileItem);
  };

  // Mengunduh file
  const handleDownloadFile = (fileItem: StorageItem) => {
    if (!fileItem.content) {
      addToast('error', `Konten file "${fileItem.name}" tidak tersedia untuk diunduh.`);
      return;
    }
    downloadFileFromDataUrl(fileItem.content, fileItem.name, fileItem.mimeType);
    addToast('info', `Mengunduh "${fileItem.name}"...`);
  };

  // Menghapus folder (beserta semua isinya) atau file satuan
  const handleRequestDeleteItem = (targetItem: StorageItem) => {
    if (targetItem.type === 'folder') {
      const folderPrefix = `${targetItem.path}${targetItem.name}/`;
      const nestedItems = items.filter(
        (i) => i.bucketId === targetItem.bucketId && i.path.startsWith(folderPrefix)
      );

      setConfirmDialog({
        isOpen: true,
        title: `Hapus folder "${targetItem.name}"?`,
        message:
          nestedItems.length > 0
            ? `Folder ini berisi ${nestedItems.length} item di dalamnya. Menghapus folder akan menghapus seluruh subfolder dan file di dalamnya.`
            : `Folder "${targetItem.name}" kosong dan akan dihapus secara permanen.`,
        confirmLabel: 'Hapus folder',
        isDanger: true,
        onConfirm: async () => {
          setIsConfirmProcessing(true);
          try {
            const allToDelete = [targetItem, ...nestedItems];
            for (let i = 0; i < allToDelete.length; i += 450) {
              const batch = writeBatch(db);
              for (const docItem of allToDelete.slice(i, i + 450)) {
                batch.delete(doc(db, 'items', docItem.id));
              }
              await batch.commit();
            }
            if (currentPath.startsWith(folderPrefix)) {
              setCurrentPath(targetItem.path);
            }
            setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
            addToast('success', `Folder "${targetItem.name}" berhasil dihapus.`);
          } catch (error) {
            addToast('error', `Gagal menghapus folder "${targetItem.name}".`);
            handleFirestoreError(error, OperationType.DELETE, `items/${targetItem.id}`);
          } finally {
            setIsConfirmProcessing(false);
          }
        },
      });
    } else {
      setConfirmDialog({
        isOpen: true,
        title: `Hapus file "${targetItem.name}"?`,
        message: `File "${targetItem.name}" akan dihapus permanen dari penyimpanan.`,
        confirmLabel: 'Hapus file',
        isDanger: true,
        onConfirm: async () => {
          setIsConfirmProcessing(true);
          try {
            await deleteDoc(doc(db, 'items', targetItem.id));
            setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
            addToast('success', `File "${targetItem.name}" berhasil dihapus.`);
          } catch (error) {
            addToast('error', `Gagal menghapus file "${targetItem.name}".`);
            handleFirestoreError(error, OperationType.DELETE, `items/${targetItem.id}`);
          } finally {
            setIsConfirmProcessing(false);
          }
        },
      });
    }
  };

  // Klik hasil pencarian untuk langsung membuka bucket & foldernya
  const handleSelectSearchResult = (item: StorageItem) => {
    setActiveBucketId(item.bucketId);
    if (item.type === 'folder') {
      setCurrentPath(`${item.path}${item.name}/`);
    } else {
      setCurrentPath(item.path);
    }
    setSearchQuery('');
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#f4f6f8] text-slate-900">
      {/* Sidebar kiri */}
      <Sidebar
        buckets={buckets}
        activeBucketId={activeBucketId}
        itemCountsByBucket={itemCountsByBucket}
        totalBytesUsed={totalBytesUsed}
        isLoading={isLoadingData}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onSelectBucket={handleSelectBucket}
        onCreateBucket={handleCreateBucket}
      />

      {/* Area utama kanan */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <BucketHeader
          activeBucket={activeBucket}
          searchQuery={searchQuery}
          searchAllBuckets={searchAllBuckets}
          existingFolderNames={existingFolderNames}
          isUploading={isUploading}
          onSearchChange={setSearchQuery}
          onToggleSearchAllBuckets={setSearchAllBuckets}
          onCreateFolder={handleCreateFolder}
          onUploadFiles={handleUploadFiles}
          onRequestDeleteBucket={handleRequestDeleteBucket}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
        />

        <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-4">
          {!activeBucket && !isLoadingData ? (
            <div className="bg-white rounded-xl border border-slate-200 px-6 py-16 text-center max-w-lg mx-auto mt-8">
              <Database className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-slate-900">Belum Ada Bucket Dipilih</h3>
              <p className="text-sm text-slate-500 mt-1">
                Buat bucket baru melalui panel di sebelah kiri untuk mulai mengelola dokumen akademik.
              </p>
            </div>
          ) : trimmedSearch ? (
            <SearchResults
              query={trimmedSearch}
              results={searchResults}
              bucketsById={bucketsById}
              searchAllBuckets={searchAllBuckets}
              onSelectResult={handleSelectSearchResult}
              onViewFile={handleViewFile}
              onDownloadFile={handleDownloadFile}
            />
          ) : (
            activeBucket && (
              <>
                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <Breadcrumb
                    bucketName={activeBucket.name}
                    currentPath={currentPath}
                    onNavigate={setCurrentPath}
                  />
                  <span className="text-xs text-slate-500 tabular-nums">
                    {currentFolderItems.length} item di folder ini
                  </span>
                </div>

                <Dropzone
                  bucketName={activeBucket.name}
                  currentPath={currentPath}
                  isUploading={isUploading}
                  uploadProgress={uploadProgress}
                  onFilesDropped={handleUploadFiles}
                />

                <FileTable
                  items={currentFolderItems}
                  isLoading={isLoadingData}
                  onOpenFolder={handleOpenFolder}
                  onViewFile={handleViewFile}
                  onDownloadFile={handleDownloadFile}
                  onDeleteItem={handleRequestDeleteItem}
                />
              </>
            )
          )}
        </main>
      </div>

      {/* Modal konfirmasi hapus */}
      <ConfirmModal
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        confirmLabel={confirmDialog.confirmLabel}
        isDanger={confirmDialog.isDanger}
        isProcessing={isConfirmProcessing}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => {
          if (!isConfirmProcessing) {
            setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
          }
        }}
      />

      {/* Modal preview gambar JPG */}
      <ImagePreviewModal
        item={previewItem}
        bucketName={previewItem ? bucketsById[previewItem.bucketId]?.name || '' : ''}
        onClose={() => setPreviewItem(null)}
        onDownload={handleDownloadFile}
      />

      {/* Toast notifikasi */}
      <Toast toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
