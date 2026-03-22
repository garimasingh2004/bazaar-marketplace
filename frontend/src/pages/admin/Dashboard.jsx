import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { DollarSign, ShoppingBag, Store, Users, TrendingUp, AlertCircle } from 'lucide-react';
import { formatCurrency } from '../../utils/helpers';
import { PageLoader, StatusBadge } from '../../components/shared/UI';
import api from '../../utils/api';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

export default function AdminDashboard() {
  const { data: orderStats, isLoading } = useQuery({
    queryKey: ['admin', 'order-stats'],
    queryFn: () => api.get('/orders/admin/stats').then(r => r.data.data)
  });

  const { data: vendorsData } = useQuery({
    queryKey: ['admin', 'vendors-pending'],
    queryFn: () => api.get('/vendors?status=pending&limit=5').then(r => r.data)
  });

  if (isLoading) return <PageLoader />;

  const totalRevenue = orderStats?.statusCounts?.reduce((s, c) => s + c.revenue, 0) ?? 0;
  const totalOrders = orderStats?.statusCounts?.reduce((s, c) => s + c.count, 0) ?? 0;
  const delivered = orderStats?.statusCounts?.find(c => c._id === 'delivered');

  const statCards = [
    { label: 'Total Revenue', value: formatCurrency(totalRevenue), icon: DollarSign, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
    { label: 'Total Orders', value: totalOrders, icon: ShoppingBag, color: 'text-blue-400', bg: 'bg-blue-500/10' },
    { label: 'Pending Vendors', value: vendorsData?.total ?? 0, icon: Store, color: 'text-amber-400', bg: 'bg-amber-500/10', alert: (vendorsData?.total ?? 0) > 0 },
    { label: 'Delivered Orders', value: delivered?.count ?? 0, icon: TrendingUp, color: 'text-violet-400', bg: 'bg-violet-500/10' }
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Admin Dashboard</h1>
        <p className="text-sm text-gray-400 mt-1">Platform overview and controls.</p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="bg-gray-900 rounded-2xl border border-gray-800 p-6"
          >
            <div className="flex items-center justify-between mb-3">
              <div className={`w-10 h-10 ${card.bg} rounded-xl flex items-center justify-center`}>
                <card.icon className={`w-5 h-5 ${card.color}`} />
              </div>
              {card.alert && <AlertCircle className="w-4 h-4 text-amber-400 animate-pulse" />}
            </div>
            <p className="text-2xl font-bold text-white">{card.value}</p>
            <p className="text-xs text-gray-500 mt-0.5">{card.label}</p>
          </motion.div>
        ))}
      </div>

      {/* Revenue Chart */}
      <div className="bg-gray-900 rounded-2xl border border-gray-800 p-6">
        <h2 className="text-base font-semibold text-white mb-6">Daily Revenue (Last 30 Days)</h2>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={orderStats?.revenueByDay ?? []}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
            <XAxis dataKey="_id" tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} tickFormatter={v => `$${v}`} />
            <Tooltip
              contentStyle={{ background: '#111827', border: '1px solid #1f2937', borderRadius: '10px', fontSize: '12px', color: '#f9fafb' }}
              formatter={v => [`$${v}`, 'Revenue']}
            />
            <Bar dataKey="revenue" fill="#f59e0b" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Order breakdown + Pending vendors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-gray-900 rounded-2xl border border-gray-800 p-6">
          <h2 className="text-base font-semibold text-white mb-4">Orders by Status</h2>
          <div className="space-y-3">
            {orderStats?.statusCounts?.map(s => (
              <div key={s._id} className="flex items-center justify-between py-2 border-b border-gray-800 last:border-0">
                <StatusBadge status={s._id} />
                <div className="text-right">
                  <p className="text-sm font-semibold text-white">{s.count}</p>
                  <p className="text-xs text-gray-500">{formatCurrency(s.revenue)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-gray-900 rounded-2xl border border-gray-800 p-6">
          <h2 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
            Pending Vendor Applications
            {(vendorsData?.total ?? 0) > 0 && (
              <span className="badge bg-amber-500/20 text-amber-400">{vendorsData.total}</span>
            )}
          </h2>
          {vendorsData?.vendors?.length ? (
            <div className="space-y-3">
              {vendorsData.vendors.map(v => (
                <div key={v._id} className="flex items-center justify-between py-2 border-b border-gray-800 last:border-0">
                  <div>
                    <p className="text-sm font-medium text-white">{v.businessName}</p>
                    <p className="text-xs text-gray-500">{v.email}</p>
                  </div>
                  <StatusBadge status={v.status} />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500 py-8 text-center">No pending applications.</p>
          )}
        </div>
      </div>
    </div>
  );
}
