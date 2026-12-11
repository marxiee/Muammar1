import { Timestamp } from 'firebase/firestore';

// Batas maksimum ukuran file sesuai spesifikasi (700 KB)
export const MAX_FILE_SIZE_BYTES = 700 * 1024; // 716.800 byte

export const ALLOWED_EXTENSIONS = ['pdf', 'docx', 'xlsx', 'jpg', 'jpeg'] as const;

export const MIME_BY_EXTENSION: Record<string, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
};

// Validasi nama bucket: hanya huruf kecil, angka, tanda hubung (3-63 karakter)
export function validateBucketName(name: string, existingNames: string[]): string | null {
  const trimmed = name.trim();
  if (!trimmed) {
    return 'Nama bucket tidak boleh kosong.';
  }
  if (trimmed.length < 3) {
    return 'Nama bucket minimal 3 karakter.';
  }
  if (trimmed.length > 63) {
    return 'Nama bucket maksimal 63 karakter.';
  }
  if (!/^[a-z0-9-]+$/.test(trimmed)) {
    return 'Nama bucket hanya boleh berisi huruf kecil (a-z), angka (0-9), dan tanda hubung (-).';
  }
  if (existingNames.some((n) => n.toLowerCase() === trimmed.toLowerCase())) {
    return `Bucket "${trimmed}" sudah ada. Gunakan nama lain.`;
  }
  return null;
}

// Validasi nama folder baru
export function validateFolderName(name: string, existingFolderNames: string[]): string | null {
  const trimmed = name.trim();
  if (!trimmed) {
    return 'Nama folder tidak boleh kosong.';
  }
  if (trimmed.length > 100) {
    return 'Nama folder maksimal 100 karakter.';
  }
  if (/[\\/]/.test(trimmed) || trimmed === '.' || trimmed === '..') {
    return 'Nama folder tidak boleh mengandung karakter "/" atau "\\".';
  }
  if (existingFolderNames.some((n) => n.toLowerCase() === trimmed.toLowerCase())) {
    return `Folder "${trimmed}" sudah ada di lokasi ini.`;
  }
  return null;
}

export function getFileExtension(fileName: string): string {
  const parts = fileName.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

export function validateUploadFile(file: File): { valid: boolean; error?: string; mimeType?: string } {
  const ext = getFileExtension(file.name);
  if (!ALLOWED_EXTENSIONS.includes(ext as (typeof ALLOWED_EXTENSIONS)[number])) {
    return {
      valid: false,
      error: `Format file "${file.name}" tidak didukung. Hanya menerima PDF, DOCX, XLSX, atau JPG/JPEG.`,
    };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `Ukuran file "${file.name}" (${formatBytes(file.size)}) melebihi batas maksimal 700 KB.`,
    };
  }

  const mimeType = file.type && file.type.length > 0 ? file.type : MIME_BY_EXTENSION[ext];
  return { valid: true, mimeType };
}

// Membaca file menjadi base64 data URL
export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal membaca isi file sebagai base64.'));
      }
    };
    reader.onerror = () => reject(new Error('Terjadi kesalahan saat membaca file.'));
    reader.readAsDataURL(file);
  });
}

// Format ukuran file yang mudah dibaca (KB / MB)
export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb >= 100 ? Math.round(kb) : kb.toFixed(1).replace('.', ',')} KB`;
  }
  const mb = kb / 1024;
  return `${mb.toFixed(2).replace('.', ',')} MB`;
}

// Label tipe file berbahasa Indonesia
export function getItemTypeLabel(type: 'folder' | 'file', fileName: string): string {
  if (type === 'folder') return 'Folder';
  const ext = getFileExtension(fileName);
  switch (ext) {
    case 'pdf':
      return 'Dokumen PDF';
    case 'docx':
      return 'Dokumen Word';
    case 'xlsx':
      return 'Spreadsheet Excel';
    case 'jpg':
    case 'jpeg':
      return 'Gambar JPG';
    default:
      return 'File';
  }
}

export function isImageFile(fileName: string, mimeType?: string): boolean {
  const ext = getFileExtension(fileName);
  return ext === 'jpg' || ext === 'jpeg' || mimeType === 'image/jpeg';
}

export function isPdfFile(fileName: string, mimeType?: string): boolean {
  const ext = getFileExtension(fileName);
  return ext === 'pdf' || mimeType === 'application/pdf';
}

// Format tanggal unggah dari Firestore Timestamp
export function formatTimestamp(ts: Timestamp | null | undefined): string {
  if (!ts) return '-';
  try {
    const date = ts.toDate();
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return '-';
  }
}

// Konversi base64 data URL menjadi Blob agar aman dibuka/diunduh di semua browser
export function dataUrlToBlob(dataUrl: string, fallbackMime = 'application/octet-stream'): Blob {
  const [header, base64Data] = dataUrl.split(',');
  const mimeMatch = header?.match(/data:([^;]+);base64/);
  const mime = mimeMatch ? mimeMatch[1] : fallbackMime;
  const binaryString = atob(base64Data || '');
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

// Buka file PDF di tab baru menggunakan Blob URL (menghindari blokir navigasi data: URL)
export function openPdfInNewTab(dataUrl: string, fileName: string): boolean {
  try {
    const blob = dataUrlToBlob(dataUrl, 'application/pdf');
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.title = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    return true;
  } catch {
    return false;
  }
}

// Unduh file ke perangkat pengguna
export function downloadFileFromDataUrl(dataUrl: string, fileName: string, mimeType?: string): void {
  const blob = dataUrlToBlob(dataUrl, mimeType);
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
}
