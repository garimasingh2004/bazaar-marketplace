import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { SlidersHorizontal, X, ChevronDown, Grid3X3, List } from 'lucide-react';
import api from '../utils/api';
import ProductCard from '../components/shared/ProductCard';
import { ProductCardSkeleton, Pagination, EmptyState } from '../components/shared/UI';

const CATEGORIES = ['Electronics','Fashion','Home','Sports','Books','Beauty','Food','Toys'];
const SORT_OPTIONS = [
  { label: 'Newest',        value: 'createdAt:desc' },
  { label: 'Price: Low',    value: 'price:asc' },
  { label: 'Price: High',   value: 'price:desc' },
  { label: 'Top Rated',     value: 'rating:desc' },
  { label: 'Best Selling',  value: 'salesCount:desc' }
];

export default function ProductsPage() {
  const [params, setParams] = useSearchParams();
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);

  const search    = params.get('search') || '';
  const category  = params.get('category') || '';
  const featured  = params.get('featured') || '';
  const sortRaw   = params.get('sort') || 'createdAt:desc';
  const minPrice  = params.get('minPrice') || '';
  const maxPrice  = params.get('maxPrice') || '';
  const [sortBy, order] = sortRaw.split(':');

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    next.delete('page');
    setParams(next);
    setPage(1);
  };

  const clearAll = () => { setParams({}); setPage(1); };

  const activeFilters = [
    category && { key: 'category', label: category },
    minPrice  && { key: 'minPrice', label: `Min $${minPrice}` },
    maxPrice  && { key: 'maxPrice', label: `Max $${maxPrice}` },
    featured  && { key: 'featured', label: 'Featured' }
  ].filter(Boolean);

  const { data, isLoading } = useQuery({
    queryKey: ['products', search, category, sortBy, order, minPrice, maxPrice, featured, page],
    queryFn: () => {
      const q = new URLSearchParams({
        page, limit: 24,
        ...(search   && { search }),
        ...(category && { category }),
        ...(sortBy   && { sortBy }),
        ...(order    && { order }),
        ...(minPrice && { minPrice }),
        ...(maxPrice && { maxPrice }),
        ...(featured && { featured })
      });
      return api.get(`/products?${q}`).then(r => r.data);
    },
    keepPreviousData: true
  });

  return (
    <div className="page-container py-8">
      <div className="flex gap-8">

        {/* ─── Sidebar Filters ───────────────────────────────── */}
        <aside className={`
          fixed inset-y-0 left-0 z-40 w-72 bg-white shadow-2xl overflow-y-auto
          transition-transform duration-300 lg:static lg:shadow-none lg:w-64 lg:translate-x-0 lg:block lg:shrink-0
          ${showFilters ? 'translate-x-0' : '-translate-x-full'}
        `}>
          {/* Mobile close */}
          <div className="lg:hidden flex items-center justify-between p-4 border-b">
            <span className="font-semibold">Filters</span>
            <button onClick={() => setShowFilters(false)}><X className="w-5 h-5" /></button>
          </div>

          <div className="p-4 space-y-6">
            {/* Categories */}
            <div>
              <h3 className="text-sm font-semibold text-gray-900 mb-3">Category</h3>
              <div className="space-y-1">
                <button
                  onClick={() => setParam('category', '')}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${!category ? 'bg-primary-50 text-primary-700 font-medium' : 'text-gray-600 hover:bg-gray-50'}`}
                >
                  All Categories
                </button>
                {CATEGORIES.map(cat => (
                  <button
                    key={cat}
                    onClick={() => setParam('category', cat)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${category === cat ? 'bg-primary-50 text-primary-700 font-medium' : 'text-gray-600 hover:bg-gray-50'}`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Price range */}
            <div>
              <h3 className="text-sm font-semibold text-gray-900 mb-3">Price Range</h3>
              <div className="flex gap-2 items-center">
                <input
                  type="number" min="0" placeholder="Min"
                  value={minPrice}
                  onChange={e => setParam('minPrice', e.target.value)}
                  className="input text-sm py-2"
                />
                <span className="text-gray-400 shrink-0">—</span>
                <input
                  type="number" min="0" placeholder="Max"
                  value={maxPrice}
                  onChange={e => setParam('maxPrice', e.target.value)}
                  className="input text-sm py-2"
                />
              </div>
            </div>

            {/* Featured */}
            <div>
              <h3 className="text-sm font-semibold text-gray-900 mb-3">Type</h3>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={featured === 'true'}
                  onChange={e => setParam('featured', e.target.checked ? 'true' : '')}
                  className="w-4 h-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                />
                <span className="text-sm text-gray-700">Featured Only</span>
              </label>
            </div>

            {activeFilters.length > 0 && (
              <button onClick={clearAll} className="w-full btn-secondary text-sm text-red-500 border-red-100 hover:bg-red-50">
                Clear all filters
              </button>
            )}
          </div>
        </aside>

        {/* Overlay */}
        {showFilters && (
          <div className="fixed inset-0 bg-black/40 z-30 lg:hidden" onClick={() => setShowFilters(false)} />
        )}

        {/* ─── Main content ───────────────────────────────────── */}
        <div className="flex-1 min-w-0">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-3 mb-6">
            <button
              onClick={() => setShowFilters(true)}
              className="btn-secondary lg:hidden text-sm"
            >
              <SlidersHorizontal className="w-4 h-4" /> Filters
            </button>

            {/* Search info */}
            <div className="flex-1">
              {search && (
                <p className="text-sm text-gray-600">
                  Results for <strong className="text-gray-900">"{search}"</strong>
                  {data?.total != null && <span className="text-gray-400 ml-1">({data.total} found)</span>}
                </p>
              )}
            </div>

            {/* Active filter pills */}
            {activeFilters.map(f => (
              <span key={f.key} className="badge badge-primary gap-1">
                {f.label}
                <button onClick={() => setParam(f.key, '')} className="hover:text-primary-900">
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}

            {/* Sort */}
            <div className="relative ml-auto">
              <select
                value={sortRaw}
                onChange={e => setParam('sort', e.target.value)}
                className="input text-sm py-2 pr-8 appearance-none bg-white cursor-pointer"
              >
                {SORT_OPTIONS.map(o => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            </div>
          </div>

          {/* Grid */}
          {isLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
              {Array(12).fill(0).map((_, i) => <ProductCardSkeleton key={i} />)}
            </div>
          ) : data?.products?.length === 0 ? (
            <EmptyState
              title="No products found"
              description="Try adjusting your filters or search terms."
              action={<button onClick={clearAll} className="btn-primary">Clear Filters</button>}
            />
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
                {data.products.map((p, i) => (
                  <ProductCard key={p._id} product={p} index={i} />
                ))}
              </div>
              {data.pages > 1 && (
                <div className="flex justify-center mt-10">
                  <Pagination page={page} pages={data.pages} onPage={p => { setPage(p); window.scrollTo(0,0); }} />
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
