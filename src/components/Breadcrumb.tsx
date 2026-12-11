import { ChevronRight, Home } from 'lucide-react';

interface BreadcrumbProps {
  bucketName: string;
  currentPath: string;
  onNavigate: (path: string) => void;
}

// Breadcrumb navigasi folder agar pengguna bisa melompat ke level folder sebelumnya
export function Breadcrumb({ bucketName, currentPath, onNavigate }: BreadcrumbProps) {
  const segments = currentPath
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <nav aria-label="Navigasi folder" className="flex items-center flex-wrap gap-1 text-sm text-slate-600">
      <button
        type="button"
        onClick={() => onNavigate('')}
        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md transition-colors cursor-pointer ${
          segments.length === 0
            ? 'font-semibold text-[#0f7b6c] bg-[#e6f4f1]/60'
            : 'hover:bg-slate-200/70 hover:text-slate-900 font-medium'
        }`}
      >
        <Home className="w-3.5 h-3.5 shrink-0" />
        <span>{bucketName}</span>
      </button>

      {segments.map((segment, index) => {
        const targetPath = `${segments.slice(0, index + 1).join('/')}/`;
        const isLast = index === segments.length - 1;

        return (
          <div key={targetPath} className="flex items-center gap-1">
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            <button
              type="button"
              onClick={() => onNavigate(targetPath)}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                isLast
                  ? 'font-semibold text-[#0f7b6c] bg-[#e6f4f1]/60'
                  : 'hover:bg-slate-200/70 hover:text-slate-900 font-medium'
              }`}
            >
              {segment}
            </button>
          </div>
        );
      })}
    </nav>
  );
}
