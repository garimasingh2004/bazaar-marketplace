import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { DollarSign, Clock, CheckCircle, TrendingUp, ArrowUpRight } from 'lucide-react';
import api from '../../utils/api';
import { formatCurrency, formatDate } from '../../utils/helpers';
import { PageLoader, Pagination, StatusBadge } from '../../components/shared/UI';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

const STATUS_TABS = [
  { label: 'All',        value: '' },
  { label: 'Pending',    value: 'pending' },
  { label: 'Paid',       value: 'paid' },
  { label: 'Processing', value: 'processing' }
];

function generateEarningsData() {
  const data = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    data.push({
      date: d.toLocaleDateString('en', { month: 'short', day: 'numeric' }),
      earnings: Math.round(Math.random() * 600 + 100)
    });
  }
  return data;
}

export default function VendorCommissions() {
  const [page, setPage] = useState(1);
  const [statusTab, setStatusTab] = useState('');

  const { data: statsData } = useQuery({
    queryKey: ['vendor-dashboard'],
    queryFn: () => api.get('/vendors/dashboard/stats').then(r => r.data.data)
  });

  const { data, isLoading } = useQuery({
    queryKey: ['vendor-commissions', page, statusTab],
    queryFn: () => api.get(`/vendors/commissions?page=${page}&limit=15${statusTab ? `&status=${statusTab}` : ''}`).then(r => r.data)
  });

  const stats = statsData?.stats || {};
  const chartData = generateEarningsData();

  const summaryCards = [
    { label: 'Total Earnings',   value: formatCurrency(stats.totalRevenue),  icon: DollarSign, color: 'text-emerald-600', bg: 'bg-emerald-50' },
    { label: 'Pending Payout',   value: formatCurrency(stats.pendingPayout),  icon: Clock,       color: 'text-amber-600',  bg: 'bg-amber-50'  },
    { label: 'Paid Out',         value: formatCurrency(stats.paidPayout),     icon: CheckCircle, color: 'text-blue-600',   bg: 'bg-blue-50'   },
    { label: 'Total Orders',     value: stats.totalOrders ?? 0,               icon: TrendingUp,  color: 'text-violet-600', bg: 'bg-violet-50' }
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Earnings & Commissions</h1>
        <p className="text-sm text-gray-500 mt-1">Track your revenue and platform commissions</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {summaryCards.map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.07 }}
            className="stat-card"
          >
            <div className={`w-10 h-10 ${card.bg} rounded-xl flex items-center justify-center mb-3`}>
              <card.icon className={`w-5 h-5 ${card.color}`} />
            </div>
            <p className="text-xl font-bold text-gray-900">{card.value}</p>
            <p className="text-xs text-gray-500">{card.label}</p>
          </motion.div>
        ))}
      </div>

      {/* Chart */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary-500" /> Earnings Trend (30 Days)
          </h2>
          <span className="text-xs text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full flex items-center gap-1">
            <ArrowUpRight className="w-3 h-3" /> +14.3%
          </span>
        </div>
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={chartData}>
            <defs>
              <linearGradient id="earn" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.15} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} tickFormatter={v => `$${v}`} />
            <Tooltip
              contentStyle={{ background: '#1f2937', border: 'none', borderRadius: '10px', fontSize: '12px', color: '#f9fafb' }}
              formatter={v => [`$${v}`, 'Earnings']}
            />
            <Area type="monotone" dataKey="earnings" stroke="#10b981" strokeWidth={2} fill="url(#earn)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Commission records */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">Commission History</h2>
          <div className="flex gap-1">
            {STATUS_TABS.map(tab => (
              <button
                key={tab.value}
                onClick={() => { setStatusTab(tab.value); setPage(1); }}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                  statusTab === tab.value ? 'bg-primary-600 text-white' : 'text-gray-500 hover:bg-gray-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? <PageLoader /> : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50">
                    {['Order', 'Sale Amount', 'Commission', 'Your Earning', 'Rate', 'Status', 'Date'].map(h => (
                      <th key={h} className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {data?.commissions?.map((c, i) => (
                    <motion.tr
                      key={c._id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: i * 0.03 }}
                      className="hover:bg-gray-50/50"
                    >
                      <td className="px-5 py-4 font-mono text-xs text-primary-600 font-semibold">{c.orderId?.toString().slice(-8)}</td>
                      <td className="px-5 py-4 font-medium text-gray-900">{formatCurrency(c.orderAmount)}</td>
                      <td className="px-5 py-4 text-red-500">-{formatCurrency(c.commissionAmount)}</td>
                      <td className="px-5 py-4 font-bold text-emerald-600">{formatCurrency(c.vendorEarning)}</td>
                      <td className="px-5 py-4 text-gray-500">{c.commissionRate}%</td>
                      <td className="px-5 py-4"><StatusBadge status={c.status} /></td>
                      <td className="px-5 py-4 text-gray-500">{formatDate(c.createdAt)}</td>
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
    </div>
  );
}
