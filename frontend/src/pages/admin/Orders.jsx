import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ShoppingBag, Search, RefreshCcw } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../utils/api';
import { formatCurrency, formatDate } from '../../utils/helpers';
import { PageLoader, EmptyState, Pagination, StatusBadge, Modal } from '../../components/shared/UI';

const STATUS_TABS = [
  { label: 'All',       value: '' },
  { label: 'Pending',   value: 'pending' },
  { label: 'Confirmed', value: 'confirmed' },
  { label: 'Shipped',   value: 'shipped' },
  { label: 'Delivered', value: 'delivered' },
  { label: 'Cancelled', value: 'cancelled' }
];

export default function AdminOrders() {
  const [page, setPage]           = useState(1);
  const [statusTab, setStatusTab] = useState('');
  const [search, setSearch]       = useState('');
  const [selected, setSelected]   = useState(null);
  const [refundModal, setRefundModal] = useState(null);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['admin-orders', page, statusTab, search],
    queryFn: () => api.get(`/orders/admin/all?page=${page}&limit=20${statusTab ? `&status=${statusTab}` : ''}${search ? `&search=${search}` : ''}`).then(r => r.data)
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, ...body }) => api.patch(`/orders/${id}/status`, body),
    onSuccess: () => { qc.invalidateQueries(['admin-orders']); toast.success('Order updated!'); }
  });

  const refund = useMutation({
    mutationFn: ({ paymentIntentId, amount }) => api.post('/payments/refund', { paymentIntentId, amount, reason: 'requested_by_customer' }),
    onSuccess: () => { toast.success('Refund initiated!'); setRefundModal(null); }
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Order Management</h1>
        <p className="text-sm text-gray-400 mt-1">View and manage all platform orders</p>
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
          type="text" placeholder="Search order number…" value={search}
          onChange={e => { setSearch(e.target.value.toUpperCase()); setPage(1); }}
          className="w-full pl-9 pr-4 py-2.5 text-sm bg-gray-900 border border-gray-700 rounded-xl text-gray-200 placeholder-gray-600 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500/50"
        />
      </div>

      {/* Table */}
      <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
        {isLoading ? <PageLoader /> : data?.orders?.length === 0 ? (
          <EmptyState icon={ShoppingBag} title="No orders found" description="Try adjusting your filters." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-800">
                    {['Order', 'Customer', 'Items', 'Total', 'Payment', 'Status', 'Date', 'Actions'].map(h => (
                      <th key={h} className="text-left px-4 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/50">
                  {data.orders.map((order, i) => (
                    <motion.tr
                      key={order._id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: i * 0.02 }}
                      className="hover:bg-gray-800/30 transition-colors"
                    >
                      <td className="px-4 py-4">
                        <span className="font-mono text-xs text-amber-400 font-semibold">{order.orderNumber}</span>
                      </td>
                      <td className="px-4 py-4">
                        <div>
                          <p className="text-white font-medium text-xs">{order.customerName || '—'}</p>
                          <p className="text-gray-500 text-xs">{order.customerEmail}</p>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-gray-400">{order.items?.length}</td>
                      <td className="px-4 py-4 font-bold text-white">{formatCurrency(order.total)}</td>
                      <td className="px-4 py-4">
                        <StatusBadge status={order.paymentStatus} />
                      </td>
                      <td className="px-4 py-4"><StatusBadge status={order.status} /></td>
                      <td className="px-4 py-4 text-gray-500 text-xs">{formatDate(order.createdAt)}</td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => setSelected(order)}
                            className="btn-sm text-xs bg-gray-800 text-gray-300 hover:bg-gray-700 border-0"
                          >
                            View
                          </button>
                          {order.paymentStatus === 'paid' && order.status !== 'refunded' && (
                            <button
                              onClick={() => setRefundModal(order)}
                              className="btn-sm text-xs bg-red-900/30 text-red-400 hover:bg-red-900/50 border-0 flex items-center gap-1"
                            >
                              <RefreshCcw className="w-3 h-3" /> Refund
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

      {/* Order Detail Modal */}
      <Modal open={!!selected} onClose={() => setSelected(null)} title="Order Details" size="lg">
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-4">
              <div>
                <p className="text-xs text-gray-500">Order</p>
                <p className="font-mono font-bold text-primary-600">{selected.orderNumber}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Date</p>
                <p className="font-medium text-gray-900">{formatDate(selected.createdAt)}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Status</p>
                <StatusBadge status={selected.status} />
              </div>
              <div>
                <p className="text-xs text-gray-500">Payment</p>
                <StatusBadge status={selected.paymentStatus} />
              </div>
            </div>

            {/* Items */}
            <div>
              <p className="text-xs text-gray-500 mb-2">Items</p>
              <div className="space-y-2">
                {selected.items?.map((item, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
                    <div className="w-10 h-10 rounded-lg overflow-hidden bg-gray-200 shrink-0">
                      <img src={item.productImage || 'https://placehold.co/40x40'} alt="" className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-900">{item.productName}</p>
                      <p className="text-xs text-gray-500">Qty: {item.quantity} × {formatCurrency(item.unitPrice)}</p>
                    </div>
                    <span className="font-semibold text-gray-900">{formatCurrency(item.totalPrice)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Totals */}
            <div className="bg-gray-50 rounded-xl p-4 text-sm space-y-1.5">
              <div className="flex justify-between text-gray-600"><span>Subtotal</span><span>{formatCurrency(selected.subTotal)}</span></div>
              <div className="flex justify-between text-gray-600"><span>Shipping</span><span>{formatCurrency(selected.shippingCost)}</span></div>
              <div className="flex justify-between text-gray-600"><span>Tax</span><span>{formatCurrency(selected.tax)}</span></div>
              <div className="flex justify-between font-bold text-gray-900 text-base pt-1.5 border-t border-gray-200"><span>Total</span><span>{formatCurrency(selected.total)}</span></div>
            </div>

            {/* Admin status update */}
            <div className="flex flex-wrap gap-2">
              {['confirmed','processing','shipped','delivered','cancelled'].map(s => (
                <button
                  key={s}
                  onClick={() => { updateStatus.mutate({ id: selected._id, status: s, note: `Status set to ${s} by admin` }); }}
                  disabled={selected.status === s}
                  className={`btn-sm text-xs capitalize ${selected.status === s ? 'bg-primary-100 text-primary-700 cursor-default border-primary-200' : 'btn-secondary'}`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
      </Modal>

      {/* Refund Modal */}
      <Modal open={!!refundModal} onClose={() => setRefundModal(null)} title="Issue Refund" size="sm">
        {refundModal && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Refund order <strong>{refundModal.orderNumber}</strong> (Total: {formatCurrency(refundModal.total)})
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => refund.mutate({ paymentIntentId: refundModal.paymentIntentId, amount: null })}
                disabled={refund.isPending}
                className="btn-danger flex-1 justify-center"
              >
                Full Refund ({formatCurrency(refundModal.total)})
              </button>
            </div>
            <button onClick={() => setRefundModal(null)} className="btn-secondary w-full justify-center">
              Cancel
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
