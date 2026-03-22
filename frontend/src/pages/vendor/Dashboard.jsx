import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  DollarSign, ShoppingBag, Package, Star,
  TrendingUp, Clock, CheckCircle, AlertCircle
} from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/helpers';
import { PageLoader, StatusBadge, ErrorState } from '../../components/shared/UI';
import api from '../../utils/api';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

export default function VendorDashboard() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['vendor', 'dashboard'],
    queryFn: () => api.get('/vendors/dashboard/stats').then(r => r.data.data)
  });

  const { data: ordersData } = useQuery({
    queryKey: ['vendor', 'recent-orders'],
    queryFn: () => api.get('/orders/vendor/orders?limit=5').then(r => r.data)
  });

  if (isLoading) return <PageLoader />;
  if (error) return <ErrorState message="Failed to load dashboard data." />;

  const { vendor, stats } = data ?? {};

  const statCards = [
    {
      label: 'Total Revenue', value: formatCurrency(stats?.totalRevenue),
      icon: DollarSign, color: 'text-emerald-600', bg: 'bg-emerald-50', trend: '+12%'
    },
    {
      label: 'Total Orders', value: stats?.totalOrders ?? 0,
      icon: ShoppingBag, color: 'text-blue-600', bg: 'bg-blue-50', trend: '+8%'
    },
    {
      label: 'Products Listed', value: stats?.totalProducts ?? 0,
      icon: Package, color: 'text-violet-600', bg: 'bg-violet-50'
    },
    {
      label: 'Average Rating', value: vendor?.rating?.toFixed(1) ?? '—',
      icon: Star, color: 'text-amber-600', bg: 'bg-amber-50',
      sub: `${vendor?.reviewCount ?? 0} reviews`
    }
  ];

  const payoutCards = [
    { label: 'Pending Payout',  value: stats?.pendingPayout,  icon: Clock,        color: 'text-amber-600',  bg: 'bg-amber-50' },
    { label: 'Total Paid Out',  value: stats?.paidPayout,     icon: CheckCircle,  color: 'text-emerald-600', bg: 'bg-emerald-50' }
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Welcome back, {vendor?.businessName || 'Vendor'} 👋
          </h1>
          <p className="text-sm text-gray-500 mt-1">Here's what's happening with your store today.</p>
        </div>
        {vendor?.status !== 'active' && (
          <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 text-amber-700 px-4 py-2.5 rounded-xl text-sm">
            <AlertCircle className="w-4 h-4" />
            Your store is <strong className="capitalize">{vendor?.status}</strong>
          </div>
        )}
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="stat-card"
          >
            <div className="flex items-center justify-between mb-3">
              <div className={`w-10 h-10 ${card.bg} rounded-xl flex items-center justify-center`}>
                <card.icon className={`w-5 h-5 ${card.color}`} />
              </div>
              {card.trend && (
                <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full flex items-center gap-0.5">
                  <TrendingUp className="w-3 h-3" /> {card.trend}
                </span>
              )}
            </div>
            <p className="text-2xl font-bold text-gray-900">{card.value}</p>
            <p className="text-xs text-gray-500 mt-0.5">{card.sub ?? card.label}</p>
          </motion.div>
        ))}
      </div>

      {/* Revenue chart placeholder */}
      <div className="card p-6">
        <h2 className="text-base font-semibold text-gray-900 mb-6 flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-primary-500" /> Revenue (Last 30 Days)
        </h2>
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={generateMockChartData()}>
            <defs>
              <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.15} />
                <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} tickFormatter={v => `$${v}`} />
            <Tooltip
              contentStyle={{ background: '#1f2937', border: 'none', borderRadius: '10px', fontSize: '12px', color: '#f9fafb' }}
              formatter={v => [`$${v}`, 'Revenue']}
            />
            <Area type="monotone" dataKey="revenue" stroke="#6366f1" strokeWidth={2} fill="url(#colorRevenue)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Bottom grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Payouts */}
        <div className="card p-6 space-y-4">
          <h2 className="text-base font-semibold text-gray-900">Payout Summary</h2>
          {payoutCards.map(c => (
            <div key={c.label} className="flex items-center gap-4">
              <div className={`w-10 h-10 ${c.bg} rounded-xl flex items-center justify-center`}>
                <c.icon className={`w-5 h-5 ${c.color}`} />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">{formatCurrency(c.value)}</p>
                <p className="text-xs text-gray-500">{c.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Recent orders */}
        <div className="card p-6 lg:col-span-2">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Recent Orders</h2>
          {ordersData?.orders?.length > 0 ? (
            <div className="space-y-3">
              {ordersData.orders.map(order => (
                <div key={order._id} className="flex items-center justify-between py-2.5 border-b border-gray-50 last:border-0">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{order.orderNumber}</p>
                    <p className="text-xs text-gray-400">{formatDate(order.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold text-gray-900">{formatCurrency(order.total)}</span>
                    <StatusBadge status={order.status} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500 text-center py-8">No orders yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}

function generateMockChartData() {
  const data = [];
  const now = new Date();
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    data.push({
      date: d.toLocaleDateString('en', { month: 'short', day: 'numeric' }),
      revenue: Math.round(Math.random() * 800 + 200)
    });
  }
  return data;
}
