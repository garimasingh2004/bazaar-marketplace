import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Star, Package, ShoppingBag, CheckCircle, Globe, Phone, MapPin } from 'lucide-react';
import api from '../utils/api';
import { PageLoader, ErrorState, Pagination, EmptyState } from '../components/shared/UI';
import ProductCard from '../components/shared/ProductCard';
import { formatDate } from '../utils/helpers';

export default function VendorStorePage() {
  const { slug } = useParams();
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState('createdAt:desc');

  const { data: vendor, isLoading, error } = useQuery({
    queryKey: ['vendor', slug],
    queryFn: () => api.get(`/vendors/slug/${slug}`).then(r => r.data.data)
  });

  const [sort, order] = sortBy.split(':');
  const { data: productsData, isLoading: loadingProducts } = useQuery({
    queryKey: ['vendor-store-products', vendor?._id, page, sortBy],
    queryFn: () => api.get(`/products?vendorId=${vendor._id}&page=${page}&limit=12&sortBy=${sort}&order=${order}`).then(r => r.data),
    enabled: !!vendor?._id
  });

  if (isLoading) return <PageLoader />;
  if (error || !vendor) return <ErrorState message="Vendor store not found." />;

  return (
    <div>
      {/* ─── Store Hero ─────────────────────────────────── */}
      <div className="relative bg-gradient-to-br from-primary-900 to-violet-900 text-white">
        {vendor.banner && (
          <img src={vendor.banner} alt="" className="absolute inset-0 w-full h-full object-cover opacity-20" />
        )}
        <div className="relative page-container py-12">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
            {/* Logo */}
            <div className="w-20 h-20 rounded-2xl bg-white/10 backdrop-blur-sm border-2 border-white/20 flex items-center justify-center overflow-hidden shrink-0">
              {vendor.logo
                ? <img src={vendor.logo} alt={vendor.businessName} className="w-full h-full object-cover" />
                : <span className="text-3xl font-bold text-white">{vendor.businessName?.[0]}</span>
              }
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-1">
                <h1 className="text-2xl font-bold">{vendor.businessName}</h1>
                {vendor.isVerified && (
                  <span className="flex items-center gap-1 text-xs bg-white/10 backdrop-blur px-2.5 py-1 rounded-full border border-white/20">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> Verified
                  </span>
                )}
              </div>
              {vendor.description && (
                <p className="text-sm text-white/70 max-w-lg leading-relaxed">{vendor.description}</p>
              )}
              <div className="flex flex-wrap items-center gap-4 mt-3 text-sm text-white/60">
                <span className="flex items-center gap-1.5">
                  <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                  {vendor.rating?.toFixed(1)} ({vendor.reviewCount} reviews)
                </span>
                <span className="flex items-center gap-1.5">
                  <Package className="w-4 h-4" /> {vendor.totalProducts} products
                </span>
                <span className="flex items-center gap-1.5">
                  <ShoppingBag className="w-4 h-4" /> {vendor.totalOrders} orders
                </span>
                {vendor.address?.city && (
                  <span className="flex items-center gap-1.5">
                    <MapPin className="w-4 h-4" /> {vendor.address.city}, {vendor.address.country}
                  </span>
                )}
                <span className="text-white/40">Member since {formatDate(vendor.createdAt, { year: 'numeric', month: 'long' })}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ─── Store Policies ─────────────────────────────── */}
      {(vendor.policies?.returnPolicy || vendor.policies?.shippingPolicy) && (
        <div className="bg-white border-b border-gray-100">
          <div className="page-container py-4">
            <div className="flex flex-wrap gap-6 text-sm text-gray-600">
              {vendor.policies.returnPolicy && (
                <span>📦 {vendor.policies.returnPolicy}</span>
              )}
              {vendor.policies.shippingPolicy && (
                <span>🚚 {vendor.policies.shippingPolicy}</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── Products ───────────────────────────────────── */}
      <div className="page-container py-10">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold text-gray-900">
            All Products
            {productsData?.total != null && (
              <span className="text-sm font-normal text-gray-400 ml-2">({productsData.total})</span>
            )}
          </h2>
          <select
            value={sortBy}
            onChange={e => { setSortBy(e.target.value); setPage(1); }}
            className="input text-sm py-2 w-auto"
          >
            <option value="createdAt:desc">Newest</option>
            <option value="price:asc">Price: Low to High</option>
            <option value="price:desc">Price: High to Low</option>
            <option value="rating:desc">Top Rated</option>
          </select>
        </div>

        {loadingProducts ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {Array(8).fill(0).map((_, i) => (
              <div key={i} className="skeleton aspect-square rounded-2xl" />
            ))}
          </div>
        ) : productsData?.products?.length === 0 ? (
          <EmptyState icon={Package} title="No products yet" description="This vendor hasn't listed any products." />
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {productsData.products.map((p, i) => (
                <ProductCard key={p._id} product={p} index={i} />
              ))}
            </div>
            {productsData.pages > 1 && (
              <div className="flex justify-center mt-10">
                <Pagination page={page} pages={productsData.pages} onPage={p => { setPage(p); window.scrollTo(0,0); }} />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
