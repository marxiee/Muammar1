import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { MIME_BY_EXTENSION } from './fileHelpers';

// Membuat PDF valid minimal yang dapat dibuka langsung di penampil PDF browser
function createSamplePdfDataUrl(title: string, bucketName: string, folderPath: string): string {
  const safeText = (str: string) => str.replace(/[()\\]/g, '');
  const line1 = safeText('UNIVERSITAS PAMULANG - SISTEM BUCKET STORAGE');
  const line2 = safeText(`Dokumen: ${title}`);
  const line3 = safeText(`Lokasi: ${bucketName}/${folderPath}`);
  const line4 = safeText('Berkas simulasi arsip akademik resmi.');

  const streamContent = [
    'BT',
    '/F1 14 Tf',
    '50 750 Td',
    `(${line1}) Tj`,
    '/F1 11 Tf',
    '0 -28 Td',
    `(${line2}) Tj`,
    '0 -20 Td',
    `(${line3}) Tj`,
    '0 -20 Td',
    `(${line4}) Tj`,
    'ET',
  ].join('\n');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return `data:application/pdf;base64,${btoa(pdf)}`;
}

// Membuat gambar JPEG contoh yang valid menggunakan canvas (fallback JPEG 1x1 jika canvas tidak tersedia)
function createSampleJpegDataUrl(label: string, subtitle: string): string {
  const fallback1x1Jpeg =
    'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

  if (typeof document === 'undefined') return fallback1x1Jpeg;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');
    if (!ctx) return fallback1x1Jpeg;

    // Latar belakang gradien teal lembut Universitas Pamulang
    const grad = ctx.createLinearGradient(0, 0, 640, 400);
    grad.addColorStop(0, '#0f7b6c');
    grad.addColorStop(1, '#115e59');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 640, 400);

    // Bingkai kartu putih di tengah
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(40, 48, 560, 304);

    // Garis aksen atas
    ctx.fillStyle = '#0f7b6c';
    ctx.fillRect(40, 48, 560, 10);

    // Teks institusi dan label gambar contoh
    ctx.fillStyle = '#0f7b6c';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('UNIVERSITAS PAMULANG · BUCKET STORAGE', 72, 108);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(label, 72, 172);

    ctx.fillStyle = '#475569';
    ctx.font = '18px sans-serif';
    ctx.fillText(subtitle, 72, 212);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '14px monospace';
    ctx.fillText('Arsip Dokumentasi Digital · Format JPEG', 72, 308);

    return canvas.toDataURL('image/jpeg', 0.85);
  } catch {
    return fallback1x1Jpeg;
  }
}

// Membuat konten dummy base64 untuk dokumen Word/Excel agar valid dan dapat diunduh
function createSampleOfficeDataUrl(fileName: string, bucketName: string, ext: 'docx' | 'xlsx'): string {
  const mime = MIME_BY_EXTENSION[ext];
  const content = `Universitas Pamulang - Bucket Storage\nBucket: ${bucketName}\nDokumen: ${fileName}\nKeterangan: Berkas simulasi ${ext.toUpperCase()} untuk keperluan ujian sistem penyimpanan cloud.\n`;
  const base64 = btoa(unescape(encodeURIComponent(content)));
  return `data:${mime};base64,${base64}`;
}

interface SeedBucketDef {
  id: string;
  name: string;
  description: string;
  folders: {
    name: string;
    files: {
      name: string;
      ext: 'pdf' | 'docx' | 'xlsx' | 'jpg';
      sizeBytes: number; // Ukuran tercatat 20-300 KB sesuai spesifikasi
    }[];
  }[];
}

const SEED_BUCKETS: SeedBucketDef[] = [
  {
    id: 'seed_bucket_akademik',
    name: 'bucket-akademik',
    description: 'Penyimpanan data mahasiswa',
    folders: [
      {
        name: 'Data_Mahasiswa',
        files: [
          { name: 'Data_Mahasiswa_SI_Angkatan2023.xlsx', ext: 'xlsx', sizeBytes: 184 * 1024 },
          { name: 'Foto_Mahasiswa_Contoh.jpg', ext: 'jpg', sizeBytes: 96 * 1024 },
        ],
      },
      {
        name: 'Data_Nilai',
        files: [{ name: 'Rekap_Nilai_UTS_Semester5.xlsx', ext: 'xlsx', sizeBytes: 142 * 1024 }],
      },
      {
        name: 'Kartu_Rencana_Studi',
        files: [{ name: 'KRS_Semester_Gasal_2026.pdf', ext: 'pdf', sizeBytes: 215 * 1024 }],
      },
      {
        name: 'Transkrip_Nilai',
        files: [{ name: 'Transkrip_Nilai_Contoh.pdf', ext: 'pdf', sizeBytes: 268 * 1024 }],
      },
    ],
  },
  {
    id: 'seed_bucket_dosen',
    name: 'bucket-dosen',
    description: 'Penyimpanan data dosen',
    folders: [
      {
        name: 'Data_Dosen',
        files: [
          { name: 'Data_Dosen_Tetap_SI.xlsx', ext: 'xlsx', sizeBytes: 118 * 1024 },
          { name: 'Biodata_Dosen_Pengampu.docx', ext: 'docx', sizeBytes: 74 * 1024 },
        ],
      },
      {
        name: 'RPS',
        files: [{ name: 'RPS_Cloud_Computing.pdf', ext: 'pdf', sizeBytes: 240 * 1024 }],
      },
      {
        name: 'Materi_Pengajaran',
        files: [{ name: 'Modul_Pengajaran_Cloud_Computing.docx', ext: 'docx', sizeBytes: 288 * 1024 }],
      },
    ],
  },
  {
    id: 'seed_bucket_materi',
    name: 'bucket-materi',
    description: 'Penyimpanan materi perkuliahan',
    folders: [
      {
        name: 'Modul_Kuliah',
        files: [
          { name: 'Modul_01_Pengantar_Cloud.pdf', ext: 'pdf', sizeBytes: 295 * 1024 },
          { name: 'Modul_02_IaaS_PaaS_SaaS.pdf', ext: 'pdf', sizeBytes: 276 * 1024 },
        ],
      },
      {
        name: 'Slide_Presentasi',
        files: [{ name: 'Slide_Virtualisasi.pdf', ext: 'pdf', sizeBytes: 198 * 1024 }],
      },
      {
        name: 'Soal_Latihan',
        files: [{ name: 'Latihan_Soal_Cloud_Computing.docx', ext: 'docx', sizeBytes: 64 * 1024 }],
      },
    ],
  },
  {
    id: 'seed_bucket_administrasi',
    name: 'bucket-administrasi',
    description: 'Dokumen administrasi',
    folders: [
      {
        name: 'Surat_Masuk',
        files: [{ name: 'Surat_Undangan_Rapat_Prodi.pdf', ext: 'pdf', sizeBytes: 112 * 1024 }],
      },
      {
        name: 'Surat_Keluar',
        files: [{ name: 'Surat_Tugas_Dosen.docx', ext: 'docx', sizeBytes: 58 * 1024 }],
      },
      {
        name: 'SK_Dekan',
        files: [{ name: 'SK_Pembagian_Mengajar_Gasal_2026.pdf', ext: 'pdf', sizeBytes: 175 * 1024 }],
      },
      {
        name: 'Laporan_Keuangan',
        files: [{ name: 'Laporan_Anggaran_Prodi_2026.xlsx', ext: 'xlsx', sizeBytes: 224 * 1024 }],
      },
    ],
  },
  {
    id: 'seed_bucket_arsip',
    name: 'bucket-arsip',
    description: 'Penyimpanan arsip akademik',
    folders: [
      {
        name: 'Arsip_2024',
        files: [{ name: 'Arsip_Nilai_Gasal_2024.xlsx', ext: 'xlsx', sizeBytes: 256 * 1024 }],
      },
      {
        name: 'Arsip_2025',
        files: [{ name: 'Arsip_Daftar_Wisudawan_2025.pdf', ext: 'pdf', sizeBytes: 290 * 1024 }],
      },
      {
        name: 'Arsip_Akreditasi',
        files: [
          { name: 'Dokumen_Akreditasi_Prodi_SI.pdf', ext: 'pdf', sizeBytes: 298 * 1024 },
          { name: 'Foto_Kegiatan_Visitasi.jpg', ext: 'jpg', sizeBytes: 165 * 1024 },
        ],
      },
    ],
  },
];

// Menjalankan pengisian data awal hanya sekali saat database masih kosong
export async function ensureInitialSeedData(): Promise<boolean> {
  try {
    const seedRef = doc(db, 'meta', 'seed');
    const seedSnap = await getDoc(seedRef);
    if (seedSnap.exists()) {
      return false;
    }

    const existingBuckets = await getDocs(query(collection(db, 'buckets'), limit(1)));
    if (!existingBuckets.empty) {
      return false;
    }

    const batch = writeBatch(db);
    let itemCounter = 1;

    for (const bucketDef of SEED_BUCKETS) {
      const bucketRef = doc(db, 'buckets', bucketDef.id);
      batch.set(bucketRef, {
        name: bucketDef.name,
        description: bucketDef.description,
        createdAt: serverTimestamp(),
      });

      for (const folderDef of bucketDef.folders) {
        const folderId = `seed_item_${String(itemCounter++).padStart(3, '0')}`;
        const folderRef = doc(db, 'items', folderId);
        batch.set(folderRef, {
          bucketId: bucketDef.id,
          path: '',
          name: folderDef.name,
          type: 'folder',
          size: 0,
          mimeType: 'inode/directory',
          createdAt: serverTimestamp(),
        });

        const folderPath = `${folderDef.name}/`;
        for (const fileDef of folderDef.files) {
          const fileId = `seed_item_${String(itemCounter++).padStart(3, '0')}`;
          const fileRef = doc(db, 'items', fileId);

          let contentDataUrl = '';
          if (fileDef.ext === 'pdf') {
            contentDataUrl = createSamplePdfDataUrl(fileDef.name, bucketDef.name, folderPath);
          } else if (fileDef.ext === 'jpg') {
            contentDataUrl = createSampleJpegDataUrl(
              fileDef.name.replace('.jpg', '').replace(/_/g, ' '),
              `${bucketDef.name} / ${folderDef.name}`
            );
          } else {
            contentDataUrl = createSampleOfficeDataUrl(fileDef.name, bucketDef.name, fileDef.ext);
          }

          batch.set(fileRef, {
            bucketId: bucketDef.id,
            path: folderPath,
            name: fileDef.name,
            type: 'file',
            size: fileDef.sizeBytes,
            mimeType: MIME_BY_EXTENSION[fileDef.ext],
            content: contentDataUrl,
            createdAt: serverTimestamp(),
          });
        }
      }
    }

    batch.set(seedRef, {
      seeded: true,
      seededAt: serverTimestamp(),
    });

    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'meta/seed');
  }
}
