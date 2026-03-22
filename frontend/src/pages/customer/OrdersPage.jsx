import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Package, ChevronRight, Search } from 'lucide-react';
import api from '../../utils/api';
import { formatCurrency, formatDate } from '../../utils/helpers';
import { PageLoader, EmptyState, Pagination, StatusBadge } from '../../components/shared/UI';

const STATUS_TABS = [
  { label: 'All',        value: '' },
  { label: 'Active',     value: 'confirmed' },
  { label: 'Shipped',    value: 'shipped' },
  { label: 'Delivered',  value: 'delivered' },
  { label: 'Cancelled',  value: 'cancelled' }
];

export default function CustomerOrdersPage() {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['customer-orders', page, statusFilter],
    queryFn: () => api.get(`/orders/my-orders?page=${page}&limit=10${statusFilter ? `&status=${statusFilter}` : ''}`).then(r => r.data)
  });

  return (
    <div className="page-container py-10 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">My Orders</h1>
        <p className="text-sm text-gray-500 mt-1">Track and manage your purchases</p>
      </div>

      {/* Status tabs */}
      <div className="flex gap-1 border-b border-gray-100 mb-6 overflow-x-auto scrollbar-hide">
        {STATUS_TABS.map(tab => (
          <button
            key={tab.value}
            onClick={() => { setStatusFilter(tab.value); setPage(1); }}
            className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-colors -mb-px ${
              statusFilter === tab.value
                ? 'border-primary-600 text-primary-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading ? <PageLoader /> : data?.orders?.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No orders yet"
          description="When you place an order, it will appear here."
          action={<Link to="/products" className="btn-primary">Start Shopping</Link>}
        />
      ) : (
        <div className="space-y-4">
          {data.orders.map((order, i) => (
            <motion.div
              key={order._id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className="card p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
                <div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-bold text-primary-600 text-sm">{order.orderNumber}</span>
                    <StatusBadge status={order.status} />
                  </div>
                  <p className="text-xs text-gray-400 mt-1">{formatDate(order.createdAt)}</p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-gray-900">{formatCurrency(order.total)}</p>
                  <p className="text-xs text-gray-400">{order.items?.length} item{order.items?.length !== 1 ? 's' : ''}</p>
                </div>
              </div>

              {/* Items preview */}
              <div className="flex items-center gap-2 mb-4 overflow-x-auto scrollbar-hide">
                {order.items?.slice(0, 4).map((item, j) => (
                  <div key={j} className="w-12 h-12 rounded-lg overflow-hidden bg-gray-50 shrink-0 border border-gray-100">
                    <img
                      src={item.productImage || 'https://placehold.co/48x48'}
                      alt={item.productName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
                {(order.items?.length || 0) > 4 && (
                  <div className="w-12 h-12 rounded-lg bg-gray-100 flex items-center justify-center text-xs text-gray-500 font-medium shrink-0">
                    +{order.items.length - 4}
                  </div>
                )}
              </div>

              {/* Shipping */}
              {order.shipping?.trackingNumber && (
                <div className="text-xs text-gray-500 bg-gray-50 rounded-lg px-3 py-2 mb-4 font-mono">
                  Tracking: {order.shipping.trackingNumber}
                  {order.shipping.carrier && ` (${order.shipping.carrier})`}
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-wrap gap-2">
                <Link
                  to={`/track/${order.orderNumber}`}
                  className="btn-secondary text-sm px-4 py-2"
                >
                  Track Order <ChevronRight className="w-4 h-4" />
                </Link>
                {order.status === 'delivered' && !order.isReviewed && (
                  <Link to={`/products`} className="btn-ghost text-sm px-4 py-2 text-primary-600">
                    Write a Review
                  </Link>
                )}
              </div>
            </motion.div>
          ))}

          {data?.pages > 1 && (
            <div className="flex justify-center pt-4">
              <Pagination page={page} pages={data.pages} onPage={setPage} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
