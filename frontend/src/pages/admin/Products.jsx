import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Package, CheckCircle, XCircle, Search, Eye } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../utils/api';
import { formatCurrency, formatDate } from '../../utils/helpers';
import { PageLoader, EmptyState, Pagination, StatusBadge, Modal } from '../../components/shared/UI';

const TABS = [
  { label: 'Pending Approval', value: 'draft', approved: false },
  { label: 'Active',           value: 'active', approved: true },
  { label: 'Archived',         value: 'archived', approved: undefined }
];

export default function AdminProducts() {
  const [page, setPage]     = useState(1);
  const [tab, setTab]       = useState(0);
  const [search, setSearch] = useState('');
  const [preview, setPreview] = useState(null);
  const qc = useQueryClient();

  const currentTab = TABS[tab];

  const { data, isLoading } = useQuery({
    queryKey: ['admin-products', page, tab, search],
    queryFn: () => {
      const params = new URLSearchParams({ page, limit: 15, status: currentTab.value });
      if (search) params.set('search', search);
      return api.get(`/products?${params}`).then(r => r.data);
    }
  });

  const approveMutation = useMutation({
    mutationFn: (id) => api.patch(`/products/${id}/approve`),
    onSuccess: () => { qc.invalidateQueries(['admin-products']); toast.success('Product approved!'); }
  });

  const archiveMutation = useMutation({
    mutationFn: (id) => api.delete(`/products/${id}`),
    onSuccess: () => { qc.invalidateQueries(['admin-products']); toast.success('Product archived.'); }
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Product Moderation</h1>
        <p className="text-sm text-gray-400 mt-1">Review and approve vendor products</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-gray-800">
        {TABS.map((t, i) => (
          <button
            key={t.label}
            onClick={() => { setTab(i); setPage(1); }}
            className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition-colors ${
              tab === i ? 'border-amber-500 text-amber-400' : 'border-transparent text-gray-500 hover:text-gray-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
        <input
          type="text" placeholder="Search products…" value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          className="w-full pl-9 pr-4 py-2.5 text-sm bg-gray-900 border border-gray-700 rounded-xl text-gray-200 placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
        />
      </div>

      {/* Table */}
      <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
        {isLoading ? <PageLoader /> : data?.products?.length === 0 ? (
          <EmptyState icon={Package} title="No products" description="No products in this category." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-800">
                    {['Product', 'Category', 'Price', 'Stock', 'Status', 'Added', 'Actions'].map(h => (
                      <th key={h} className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/50">
                  {data.products.map((product, i) => (
                    <motion.tr
                      key={product._id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: i * 0.03 }}
                      className="hover:bg-gray-800/30 transition-colors"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg overflow-hidden bg-gray-800 shrink-0">
                            {product.images?.[0]?.url
                              ? <img src={product.images[0].url} alt="" className="w-full h-full object-cover" />
                              : <Package className="w-5 h-5 text-gray-600 m-2.5" />}
                          </div>
                          <div>
                            <p className="font-medium text-white line-clamp-1">{product.name}</p>
                            <p className="text-xs text-gray-500">{product.brand || '—'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-gray-400">{product.category}</td>
                      <td className="px-5 py-4 font-semibold text-white">{formatCurrency(product.price)}</td>
                      <td className="px-5 py-4 text-gray-400">{product.inventory?.stock ?? '—'}</td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <StatusBadge status={product.status} />
                          {product.isApproved && <span className="text-xs text-emerald-400">✓ Approved</span>}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-gray-500">{formatDate(product.createdAt)}</td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => setPreview(product)}
                            className="p-1.5 text-gray-500 hover:text-gray-200 hover:bg-gray-700 rounded-lg"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {!product.isApproved && (
                            <button
                              onClick={() => approveMutation.mutate(product._id)}
                              disabled={approveMutation.isPending}
                              className="p-1.5 text-emerald-500 hover:bg-emerald-900/30 rounded-lg"
                              title="Approve"
                            >
                              <CheckCircle className="w-4 h-4" />
                            </button>
                          )}
                          {product.status !== 'archived' && (
                            <button
                              onClick={() => archiveMutation.mutate(product._id)}
                              disabled={archiveMutation.isPending}
                              className="p-1.5 text-red-500 hover:bg-red-900/30 rounded-lg"
                              title="Archive"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data?.pages > 1 && (
              <div className="px-5 py-4 border-t border-gray-800 flex justify-center">
                <Pagination page={page} pages={data.pages} onPage={setPage} />
              </div>
            )}
          </>
        )}
      </div>

      {/* Preview modal */}
      <Modal open={!!preview} onClose={() => setPreview(null)} title="Product Preview" size="lg">
        {preview && (
          <div className="space-y-4">
            <div className="flex gap-4">
              <div className="w-28 h-28 rounded-xl overflow-hidden bg-gray-50 shrink-0">
                {preview.images?.[0]?.url
                  ? <img src={preview.images[0].url} alt="" className="w-full h-full object-cover" />
                  : <Package className="w-8 h-8 text-gray-300 m-10" />}
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-gray-900">{preview.name}</h3>
                <p className="text-sm text-gray-500 mt-1">{preview.category} {preview.brand && `· ${preview.brand}`}</p>
                <p className="text-xl font-bold text-primary-600 mt-2">{formatCurrency(preview.price)}</p>
              </div>
            </div>
            <div>
              <p className="text-xs text-gray-500 mb-1">Description</p>
              <p className="text-sm text-gray-700 leading-relaxed">{preview.description}</p>
            </div>
            <div className="grid grid-cols-3 gap-3 text-sm">
              <div className="bg-gray-50 rounded-xl p-3">
                <p className="text-xs text-gray-400">Stock</p>
                <p className="font-semibold">{preview.inventory?.stock ?? '—'}</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-3">
                <p className="text-xs text-gray-400">Reviews</p>
                <p className="font-semibold">{preview.reviewCount || 0}</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-3">
                <p className="text-xs text-gray-400">Sales</p>
                <p className="font-semibold">{preview.salesCount || 0}</p>
              </div>
            </div>
            {!preview.isApproved && (
              <button
                onClick={() => { approveMutation.mutate(preview._id); setPreview(null); }}
                className="btn-primary w-full justify-center"
              >
                <CheckCircle className="w-4 h-4" /> Approve Product
              </button>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
