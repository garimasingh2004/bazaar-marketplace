import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Package, Truck, Search } from 'lucide-react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import api from '../../utils/api';
import { formatCurrency, formatDate } from '../../utils/helpers';
import { PageLoader, EmptyState, Pagination, StatusBadge, Modal } from '../../components/shared/UI';

const STATUS_TABS = [
  { label: 'All',        value: '' },
  { label: 'Confirmed',  value: 'confirmed' },
  { label: 'Processing', value: 'processing' },
  { label: 'Shipped',    value: 'shipped' },
  { label: 'Delivered',  value: 'delivered' },
  { label: 'Cancelled',  value: 'cancelled' }
];

export default function VendorOrders() {
  const [page, setPage]         = useState(1);
  const [statusTab, setStatusTab] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [shipModal, setShipModal] = useState(false);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['vendor-orders', page, statusTab],
    queryFn: () => api.get(`/orders/vendor/orders?page=${page}&limit=15${statusTab ? `&status=${statusTab}` : ''}`).then(r => r.data)
  });

  const { register, handleSubmit, reset } = useForm();

  const updateStatus = useMutation({
    mutationFn: ({ orderId, ...body }) => api.patch(`/orders/${orderId}/status`, body),
    onSuccess: () => { qc.invalidateQueries(['vendor-orders']); toast.success('Order updated!'); setShipModal(false); reset(); }
  });

  const openShipModal = (order) => { setSelectedOrder(order); setShipModal(true); };

  const onShipSubmit = (data) => {
    updateStatus.mutate({ orderId: selectedOrder._id, status: 'shipped', ...data });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Orders</h1>
        <p className="text-sm text-gray-500 mt-1">Manage and fulfill customer orders</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-gray-200 overflow-x-auto scrollbar-hide">
        {STATUS_TABS.map(tab => (
          <button
            key={tab.value}
            onClick={() => { setStatusTab(tab.value); setPage(1); }}
            className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition-colors ${
              statusTab === tab.value ? 'border-primary-600 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {isLoading ? <PageLoader /> : data?.orders?.length === 0 ? (
          <EmptyState icon={Package} title="No orders" description="Orders placed for your products will appear here." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    {['Order', 'Customer', 'Items', 'Total', 'Status', 'Date', 'Actions'].map(h => (
                      <th key={h} className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {data.orders.map((order, i) => (
                    <motion.tr
                      key={order._id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: i * 0.03 }}
                      className="hover:bg-gray-50/50 transition-colors"
                    >
                      <td className="px-5 py-4">
                        <span className="font-mono text-xs font-semibold text-primary-600">{order.orderNumber}</span>
                      </td>
                      <td className="px-5 py-4 text-gray-700">{order.customerName || '—'}</td>
                      <td className="px-5 py-4 text-gray-600">{order.items?.length} item{order.items?.length !== 1 ? 's' : ''}</td>
                      <td className="px-5 py-4 font-semibold text-gray-900">{formatCurrency(order.total)}</td>
                      <td className="px-5 py-4"><StatusBadge status={order.status} /></td>
                      <td className="px-5 py-4 text-gray-500">{formatDate(order.createdAt)}</td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          {order.status === 'confirmed' && (
                            <button
                              onClick={() => updateStatus.mutate({ orderId: order._id, status: 'processing', note: 'Order is being prepared' })}
                              className="btn-sm btn-secondary text-xs"
                            >
                              Process
                            </button>
                          )}
                          {order.status === 'processing' && (
                            <button
                              onClick={() => openShipModal(order)}
                              className="btn-sm btn-primary text-xs flex items-center gap-1"
                            >
                              <Truck className="w-3 h-3" /> Ship
                            </button>
                          )}
                          {order.status === 'shipped' && (
                            <button
                              onClick={() => updateStatus.mutate({ orderId: order._id, status: 'delivered', note: 'Order delivered' })}
                              className="btn-sm bg-emerald-600 text-white hover:bg-emerald-700 text-xs"
                            >
                              Mark Delivered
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
              <div className="px-5 py-4 border-t border-gray-100 flex justify-center">
                <Pagination page={page} pages={data.pages} onPage={setPage} />
              </div>
            )}
          </>
        )}
      </div>

      {/* Ship modal */}
      <Modal open={shipModal} onClose={() => setShipModal(false)} title="Mark as Shipped">
        <form onSubmit={handleSubmit(onShipSubmit)} className="space-y-4">
          <div>
            <label className="label">Carrier *</label>
            <select className="input" {...register('carrier', { required: true })}>
              <option value="">Select carrier</option>
              <option value="UPS">UPS</option>
              <option value="FedEx">FedEx</option>
              <option value="USPS">USPS</option>
              <option value="DHL">DHL</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label className="label">Tracking Number</label>
            <input className="input font-mono" placeholder="e.g. 1Z999AA10123456784" {...register('trackingNumber')} />
          </div>
          <div>
            <label className="label">Tracking URL</label>
            <input className="input" placeholder="https://..." {...register('trackingUrl')} />
          </div>
          <div>
            <label className="label">Estimated Delivery</label>
            <input type="date" className="input" {...register('estimatedDelivery')} />
          </div>
          <div className="flex gap-3 justify-end">
            <button type="button" onClick={() => setShipModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={updateStatus.isPending} className="btn-primary flex items-center gap-2">
              <Truck className="w-4 h-4" />
              {updateStatus.isPending ? 'Updating…' : 'Mark Shipped'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
