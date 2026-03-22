import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Plus, Edit2, Trash2, Eye, Search, Filter, Package } from 'lucide-react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import api from '../../utils/api';
import { formatCurrency, formatDate } from '../../utils/helpers';
import { PageLoader, StatusBadge, Modal, ConfirmDialog, EmptyState, Pagination } from '../../components/shared/UI';

export default function VendorProducts() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['vendor-products', page, search],
    queryFn: () => api.get(`/products?vendorId=me&page=${page}&limit=15${search ? `&search=${search}` : ''}`).then(r => r.data)
  });

  const { register, handleSubmit, reset, setValue, formState: { errors } } = useForm();

  const saveMutation = useMutation({
    mutationFn: (body) => editing
      ? api.put(`/products/${editing._id}`, body)
      : api.post('/products', body),
    onSuccess: () => {
      qc.invalidateQueries(['vendor-products']);
      setShowModal(false);
      setEditing(null);
      reset();
      toast.success(editing ? 'Product updated!' : 'Product created!');
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to save product.')
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/products/${id}`),
    onSuccess: () => { qc.invalidateQueries(['vendor-products']); toast.success('Product archived.'); }
  });

  const openCreate = () => { setEditing(null); reset(); setShowModal(true); };
  const openEdit = (p) => {
    setEditing(p);
    Object.entries(p).forEach(([k, v]) => setValue(k, v));
    setShowModal(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Products</h1>
          <p className="text-sm text-gray-500 mt-1">{data?.total ?? 0} products in your catalog</p>
        </div>
        <button onClick={openCreate} className="btn-primary">
          <Plus className="w-4 h-4" /> Add Product
        </button>
      </div>

      {/* Filters */}
      <div className="card p-4 flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search products…"
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="input pl-9 bg-gray-50"
          />
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {isLoading ? <PageLoader /> : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    <th className="text-left px-6 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Product</th>
                    <th className="text-left px-6 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Category</th>
                    <th className="text-right px-6 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Price</th>
                    <th className="text-right px-6 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Stock</th>
                    <th className="text-center px-6 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                    <th className="text-right px-6 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {data?.products?.length === 0 ? (
                    <tr><td colSpan={6} className="py-12">
                      <EmptyState icon={Package} title="No products yet" description="Start by adding your first product." />
                    </td></tr>
                  ) : data?.products?.map((p, i) => (
                    <motion.tr
                      key={p._id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: i * 0.03 }}
                      className="hover:bg-gray-50/50 transition-colors"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-gray-100 rounded-lg overflow-hidden shrink-0">
                            {p.images?.[0]?.url
                              ? <img src={p.images[0].url} alt={p.name} className="w-full h-full object-cover" />
                              : <Package className="w-5 h-5 text-gray-400 m-2.5" />}
                          </div>
                          <div>
                            <p className="font-medium text-gray-900 line-clamp-1">{p.name}</p>
                            <p className="text-xs text-gray-400">{formatDate(p.createdAt)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-gray-600">{p.category}</td>
                      <td className="px-6 py-4 text-right font-semibold text-gray-900">{formatCurrency(p.price)}</td>
                      <td className="px-6 py-4 text-right">
                        <span className={`font-medium ${p.inventory?.stock <= p.inventory?.lowStockThreshold ? 'text-red-600' : 'text-gray-900'}`}>
                          {p.inventory?.stock ?? 0}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center"><StatusBadge status={p.status} /></td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-1">
                          <a href={`/products/${p.slug}`} target="_blank" rel="noopener noreferrer" className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
                            <Eye className="w-4 h-4" />
                          </a>
                          <button onClick={() => openEdit(p)} className="p-1.5 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors">
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button onClick={() => setDeleteId(p._id)} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data?.pages > 1 && (
              <div className="px-6 py-4 border-t border-gray-100 flex justify-center">
                <Pagination page={page} pages={data.pages} onPage={setPage} />
              </div>
            )}
          </>
        )}
      </div>

      {/* Product form modal */}
      <Modal open={showModal} onClose={() => setShowModal(false)} title={editing ? 'Edit Product' : 'Add Product'} size="lg">
        <form onSubmit={handleSubmit(d => saveMutation.mutate(d))} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="label">Product Name *</label>
              <input className="input" placeholder="e.g. Wireless Headphones Pro" {...register('name', { required: 'Name is required' })} />
              {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name.message}</p>}
            </div>
            <div>
              <label className="label">Category *</label>
              <select className="input" {...register('category', { required: true })}>
                <option value="">Select category</option>
                {['Electronics', 'Fashion', 'Home', 'Sports', 'Books', 'Beauty', 'Food', 'Toys'].map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Brand</label>
              <input className="input" placeholder="Brand name" {...register('brand')} />
            </div>
            <div>
              <label className="label">Price *</label>
              <input type="number" step="0.01" min="0" className="input" placeholder="0.00" {...register('price', { required: true, valueAsNumber: true })} />
            </div>
            <div>
              <label className="label">Compare Price</label>
              <input type="number" step="0.01" min="0" className="input" placeholder="0.00" {...register('comparePrice', { valueAsNumber: true })} />
            </div>
            <div>
              <label className="label">Stock</label>
              <input type="number" min="0" className="input" placeholder="0" {...register('inventory.stock', { valueAsNumber: true })} />
            </div>
            <div>
              <label className="label">Status</label>
              <select className="input" {...register('status')}>
                <option value="draft">Draft</option>
                <option value="active">Active</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="label">Description *</label>
              <textarea rows={4} className="input resize-none" placeholder="Describe your product…" {...register('description', { required: true })} />
            </div>
          </div>
          <div className="flex gap-3 justify-end pt-2">
            <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saveMutation.isPending} className="btn-primary">
              {saveMutation.isPending ? 'Saving…' : editing ? 'Update Product' : 'Create Product'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete confirm */}
      <ConfirmDialog
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={() => deleteMutation.mutate(deleteId)}
        title="Archive Product"
        message="Are you sure you want to archive this product? It will no longer be visible to customers."
      />
    </div>
  );
}
