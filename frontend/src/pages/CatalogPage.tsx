import { useSearchParams } from 'react-router-dom';
import { Catalog } from '../components/Catalog';

export function CatalogPage() {
  const [searchParams] = useSearchParams();
  const query = searchParams.get('q') || '';

  return (
    <div className="flex flex-col h-full min-w-0">
      <div className="min-h-[36px] md:h-8 border-b border-zinc-800 flex items-center px-3 md:px-4 text-[10px] font-mono text-zinc-500 tracking-widest shrink-0">
        <span className="truncate">
          {query ? `SEARCH: ${query.toUpperCase()}` : 'LIBRARY / TRACKS'}
        </span>
      </div>
      <div className="flex-1 overflow-y-auto p-3 md:p-4">
        <Catalog searchQuery={query} />
      </div>
    </div>
  );
}
