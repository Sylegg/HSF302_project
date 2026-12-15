import { useState } from 'react';
import { Button } from '../ui/Primitives';

export function Pagination({ page, size, total, onChange, disabled = false }: {
  page: number; size: number; total: number; onChange: (page: number) => void; disabled?: boolean;
}) {
  if (total === 0) return null;
  const pages = Math.ceil(total / size);
  return <nav aria-label="Phân trang" className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm">
    <span role="status" className="text-ink-secondary">{page * size + 1}–{Math.min((page + 1) * size, total)} / {total}</span>
    <div className="flex items-center gap-2">
      <Button variant="secondary" size="sm" disabled={disabled || page === 0} onClick={() => onChange(page - 1)}>Trang trước</Button>
      <span className="num-tabular text-ink-secondary">{page + 1}/{pages}</span>
      <Button variant="secondary" size="sm" disabled={disabled || page + 1 >= pages} onClick={() => onChange(page + 1)}>Trang sau</Button>
    </div>
  </nav>;
}

export function usePagination<T>(rows: readonly T[], size = 10) {
  const [requested, setPage] = useState(0);
  const page = Math.min(requested, Math.max(0, Math.ceil(rows.length / size) - 1));
  return {
    items: rows.slice(page * size, (page + 1) * size),
    controls: { page, size, total: rows.length, onChange: setPage },
  };
}

