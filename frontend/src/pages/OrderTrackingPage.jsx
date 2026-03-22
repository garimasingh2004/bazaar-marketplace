import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Package, Truck, CheckCircle, Clock, Search,
  MapPin, AlertCircle, ExternalLink
} from 'lucide-react';
import api from '../utils/api';
import { formatDate } from '../utils/helpers';
import { Spinner } from '../components/shared/UI';

const STATUS_STEPS = [
  { key: 'confirmed',         label: 'Order Confirmed',  icon: CheckCircle },
  { key: 'processing',        label: 'Processing',       icon: Clock },
  { key: 'shipped',           label: 'Shipped',          icon: Truck },
  { key: 'out_for_delivery',  label: 'Out for Delivery', icon: MapPin },
  { key: 'delivered',         label: 'Delivered',        icon: CheckCircle }
];

const STATUS_INDEX = Object.fromEntries(STATUS_STEPS.map((s, i) => [s.key, i]));

export default function OrderTrackingPage() {
  const { orderNumber: paramOrderNumber } = useParams();
  const navigate = useNavigate();
  const [input, setInput] = useState(paramOrderNumber || '');
  const [queried, setQueried] = useState(paramOrderNumber || '');

  const { data, isLoading, error, isFetching } = useQuery({
    queryKey: ['track', queried],
    queryFn: () => api.get(`/orders/track/${queried}`).then(r => r.data.data),
    enabled: !!queried,
    retry: false
  });

  const handleSearch = (e) => {
    e.preventDefault();
    if (input.trim()) {
      setQueried(input.trim().toUpperCase());
      navigate(`/track/${input.trim().toUpperCase()}`, { replace: true });
    }
  };

  const currentStatusIdx = data ? (STATUS_INDEX[data.status] ?? -1) : -1;

  return (
    <div className="page-container py-12 max-w-3xl">
      <div className="text-center mb-10">
        <div className="w-14 h-14 bg-primary-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <Package className="w-7 h-7 text-primary-600" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900">Track Your Order</h1>
        <p className="text-gray-500 text-sm mt-2">Enter your order number to see real-time updates</p>
      </div>

      {/* Search */}
      <form onSubmit={handleSearch} className="card p-6 mb-8">
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value.toUpperCase())}
              placeholder="e.g. MKT-ABC123-XY"
              className="input pl-9 font-mono"
            />
          </div>
          <button type="submit" disabled={isLoading || isFetching} className="btn-primary px-6">
            {isFetching ? <Spinner size="sm" /> : 'Track'}
          </button>
        </div>
      </form>

      {/* Error */}
      {error && (
        <div className="card p-6 flex items-center gap-3 border-red-100 bg-red-50">
          <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />
          <p className="text-sm text-red-700">Order not found. Please check the order number and try again.</p>
        </div>
      )}

      {/* Result */}
      {data && (
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
          {/* Summary */}
          <div className="card p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs text-gray-500 mb-1">Order Number</p>
                <p className="text-xl font-bold font-mono text-primary-600">{data.orderNumber}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-500 mb-1">Status</p>
                <span className={`badge font-semibold ${
                  data.status === 'delivered' ? 'badge-success' :
                  data.status === 'cancelled' ? 'badge-danger' : 'badge-primary'
                }`}>
                  {data.status?.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
                </span>
              </div>
            </div>
          </div>

          {/* Progress tracker */}
          {!['cancelled', 'refunded', 'return_requested', 'returned'].includes(data.status) && (
            <div className="card p-8">
              <h2 className="text-base font-bold text-gray-900 mb-8">Delivery Progress</h2>
              <div className="relative">
                {/* Progress line */}
                <div className="absolute top-5 left-5 right-5 h-0.5 bg-gray-100">
                  <div
                    className="h-full bg-primary-500 transition-all duration-700"
                    style={{ width: currentStatusIdx >= 0 ? `${(currentStatusIdx / (STATUS_STEPS.length - 1)) * 100}%` : '0%' }}
                  />
                </div>

                <div className="relative flex justify-between">
                  {STATUS_STEPS.map((step, i) => {
                    const done = i <= currentStatusIdx;
                    const active = i === currentStatusIdx;
                    return (
                      <div key={step.key} className="flex flex-col items-center gap-2 w-16">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center z-10 transition-all ${
                          done
                            ? active
                              ? 'bg-primary-600 text-white ring-4 ring-primary-100'
                              : 'bg-primary-500 text-white'
                            : 'bg-white border-2 border-gray-200 text-gray-400'
                        }`}>
                          <step.icon className="w-4 h-4" />
                        </div>
                        <p className={`text-xs text-center leading-tight font-medium ${done ? 'text-primary-700' : 'text-gray-400'}`}>
                          {step.label}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Tracking info */}
              {data.shipping?.trackingNumber && (
                <div className="mt-8 p-4 bg-gray-50 rounded-xl flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-500 mb-0.5">Tracking Number</p>
                    <p className="font-mono font-semibold text-gray-900">{data.shipping.trackingNumber}</p>
                    {data.shipping.carrier && <p className="text-xs text-gray-500 mt-0.5">via {data.shipping.carrier}</p>}
                  </div>
                  {data.shipping.trackingUrl && (
                    <a href={data.shipping.trackingUrl} target="_blank" rel="noopener noreferrer"
                      className="btn-secondary text-sm flex items-center gap-1">
                      Track <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}

              {data.shipping?.estimatedDelivery && (
                <div className="mt-4 flex items-center gap-2 text-sm text-gray-600">
                  <Clock className="w-4 h-4 text-primary-500" />
                  <span>Estimated delivery: <strong>{formatDate(data.shipping.estimatedDelivery)}</strong></span>
                </div>
              )}
            </div>
          )}

          {/* Status timeline */}
          {data.statusHistory?.length > 0 && (
            <div className="card p-6">
              <h2 className="text-base font-bold text-gray-900 mb-5">Status History</h2>
              <div className="space-y-4">
                {[...data.statusHistory].reverse().map((h, i) => (
                  <div key={i} className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className={`w-3 h-3 rounded-full shrink-0 mt-0.5 ${i === 0 ? 'bg-primary-500' : 'bg-gray-200'}`} />
                      {i < data.statusHistory.length - 1 && <div className="w-0.5 flex-1 bg-gray-100 mt-1" />}
                    </div>
                    <div className="pb-4">
                      <p className="text-sm font-semibold text-gray-900 capitalize">
                        {h.status?.replace(/_/g, ' ')}
                      </p>
                      {h.note && <p className="text-xs text-gray-500 mt-0.5">{h.note}</p>}
                      <p className="text-xs text-gray-400 mt-1">{formatDate(h.timestamp, { hour: '2-digit', minute: '2-digit' })}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}
