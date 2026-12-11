import { Timestamp } from 'firebase/firestore';

export type ItemType = 'folder' | 'file';

export interface Bucket {
  id: string;
  name: string;
  description?: string;
  createdAt: Timestamp | null;
}

export interface StorageItem {
  id: string;
  bucketId: string;
  path: string; // "" untuk root, atau "Nama_Folder/" untuk subfolder
  name: string;
  type: ItemType;
  size: number; // dalam byte (0 untuk folder)
  mimeType: string;
  content?: string; // base64 data URL (khusus file)
  createdAt: Timestamp | null;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export interface ConfirmDialogState {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  isDanger?: boolean;
  onConfirm: () => Promise<void> | void;
}
