import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Store, CheckCircle, XCircle, Search, Eye } from 'lucide-react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import api from '../../utils/api';
import { formatDate } from '../../utils/helpers';
import { PageLoader, EmptyState, Pagination, StatusBadge, Modal, ConfirmDialog } from '../../components/shared/UI';

const STATUS_TABS = [
  { label: 'Pending',   value: 'pending' },
  { label: 'Active',    value: 'active' },
  { label: 'Suspended', value: 'suspended' },
  { label: 'Rejected',  value: 'rejected' }
];

export default function AdminVendors() {
  const [page, setPage]           = useState(1);
  const [statusTab, setStatusTab] = useState('pending');
  const [search, setSearch]       = useState('');
  const [detailVendor, setDetailVendor] = useState(null);
  const [rejectModal, setRejectModal] = useState(null);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['admin-vendors', page, statusTab, search],
    queryFn: () => api.get(`/vendors?status=${statusTab}&page=${page}&limit=15${search ? `&search=${search}` : ''}`).then(r => r.data)
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, ...body }) => api.patch(`/vendors/${id}/status`, body),
    onSuccess: () => { qc.invalidateQueries(['admin-vendors']); toast.success('Vendor updated!'); setDetailVendor(null); setRejectModal(null); }
  });

  const { register, handleSubmit, reset } = useForm();

  const approve = (id) => updateStatus.mutate({ id, status: 'active' });
  const suspend  = (id) => updateStatus.mutate({ id, status: 'suspended' });

  const onReject = (data) => {
    updateStatus.mutate({ id: rejectModal._id, status: 'rejected', rejectionReason: data.reason });
    reset();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Vendor Management</h1>
        <p className="text-sm text-gray-400 mt-1">Review applications and manage vendor accounts</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-gray-800 overflow-x-auto scrollbar-hide">
        {STATUS_TABS.map(tab => (
          <button
            key={tab.value}
            onClick={() => { setStatusTab(tab.value); setPage(1); }}
            className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition-colors ${
              statusTab === tab.value ? 'border-amber-500 text-amber-400' : 'border-transparent text-gray-500 hover:text-gray-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
        <input
          type="text"
          placeholder="Search vendors…"
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          className="w-full pl-9 pr-4 py-2.5 text-sm bg-gray-900 border border-gray-700 rounded-xl text-gray-200 placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
        />
      </div>

      {/* Table */}
      <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
        {isLoading ? <PageLoader /> : data?.vendors?.length === 0 ? (
          <EmptyState icon={Store} title="No vendors found" description="No vendors with this status." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-800">
                    {['Vendor', 'Email', 'Category', 'Status', 'Applied', 'Actions'].map(h => (
                      <th key={h} className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/60">
                  {data.vendors.map((vendor, i) => (
                    <motion.tr
                      key={vendor._id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: i * 0.03 }}
                      className="hover:bg-gray-800/30 transition-colors"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 bg-amber-500/10 rounded-xl flex items-center justify-center text-amber-400 font-bold text-sm shrink-0">
                            {vendor.businessName?.[0]?.toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold text-white">{vendor.businessName}</p>
                            {vendor.isVerified && <p className="text-xs text-emerald-400">✓ Verified</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-gray-400">{vendor.email}</td>
                      <td className="px-5 py-4 text-gray-400">{vendor.categories?.[0] || '—'}</td>
                      <td className="px-5 py-4"><StatusBadge status={vendor.status} /></td>
                      <td className="px-5 py-4 text-gray-500">{formatDate(vendor.createdAt)}</td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => setDetailVendor(vendor)}
                            className="p-1.5 text-gray-500 hover:text-gray-200 hover:bg-gray-700 rounded-lg transition-colors"
                            title="View details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {vendor.status === 'pending' && (
                            <>
                              <button
                                onClick={() => approve(vendor._id)}
                                className="p-1.5 text-emerald-500 hover:bg-emerald-900/30 rounded-lg transition-colors"
                                title="Approve"
                              >
                                <CheckCircle className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setRejectModal(vendor)}
                                className="p-1.5 text-red-500 hover:bg-red-900/30 rounded-lg transition-colors"
                                title="Reject"
                              >
                                <XCircle className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          {vendor.status === 'active' && (
                            <button
                              onClick={() => suspend(vendor._id)}
                              className="btn-sm text-xs bg-amber-900/30 text-amber-400 hover:bg-amber-900/50 border-0"
                            >
                              Suspend
                            </button>
                          )}
                          {vendor.status === 'suspended' && (
                            <button
                              onClick={() => approve(vendor._id)}
                              className="btn-sm text-xs bg-emerald-900/30 text-emerald-400 hover:bg-emerald-900/50 border-0"
                            >
                              Reactivate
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

      {/* Detail modal */}
      <Modal open={!!detailVendor} onClose={() => setDetailVendor(null)} title="Vendor Details">
        {detailVendor && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-4">
              {[
                { label: 'Business Name', value: detailVendor.businessName },
                { label: 'Email',         value: detailVendor.email },
                { label: 'Status',        value: <StatusBadge status={detailVendor.status} /> },
                { label: 'Categories',    value: detailVendor.categories?.join(', ') || '—' },
                { label: 'Rating',        value: `${detailVendor.rating || 0} ⭐` },
                { label: 'Total Orders',  value: detailVendor.totalOrders || 0 }
              ].map(row => (
                <div key={row.label}>
                  <p className="text-gray-500 text-xs mb-0.5">{row.label}</p>
                  <p className="font-medium text-gray-900">{row.value}</p>
                </div>
              ))}
            </div>
            {detailVendor.description && (
              <div>
                <p className="text-gray-500 text-xs mb-1">Description</p>
                <p className="text-gray-700">{detailVendor.description}</p>
              </div>
            )}
            {detailVendor.status === 'pending' && (
              <div className="flex gap-3 pt-2">
                <button onClick={() => { approve(detailVendor._id); }} className="btn-primary flex-1 justify-center bg-emerald-600 hover:bg-emerald-700">
                  <CheckCircle className="w-4 h-4" /> Approve
                </button>
                <button onClick={() => { setRejectModal(detailVendor); setDetailVendor(null); }} className="btn-danger flex-1 justify-center">
                  <XCircle className="w-4 h-4" /> Reject
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Reject modal */}
      <Modal open={!!rejectModal} onClose={() => setRejectModal(null)} title="Reject Vendor Application" size="sm">
        <form onSubmit={handleSubmit(onReject)} className="space-y-4">
          <p className="text-sm text-gray-600">
            Rejecting <strong>{rejectModal?.businessName}</strong>. Please provide a reason.
          </p>
          <div>
            <label className="label">Rejection Reason *</label>
            <textarea
              rows={3}
              className="input resize-none"
              placeholder="e.g. Incomplete business information, policy violation…"
              {...register('reason', { required: true })}
            />
          </div>
          <div className="flex gap-3 justify-end">
            <button type="button" onClick={() => setRejectModal(null)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={updateStatus.isPending} className="btn-danger">
              {updateStatus.isPending ? 'Rejecting…' : 'Reject Application'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
