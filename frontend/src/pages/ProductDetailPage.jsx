import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShoppingCart, Heart, Share2, Star, Check, Truck,
  RefreshCcw, Shield, ChevronLeft, ChevronRight,
  ThumbsUp, Store, AlertCircle
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../utils/api';
import useCartStore from '../store/cartStore';
import useAuthStore from '../store/authStore';
import { formatCurrency, formatRelative, discountPercent } from '../utils/helpers';
import { PageLoader, ErrorState, StarRating, Spinner } from '../components/shared/UI';
import ProductCard from '../components/shared/ProductCard';

export default function ProductDetailPage() {
  const { slug } = useParams();
  const [selectedImage, setSelectedImage] = useState(0);
  const [qty, setQty] = useState(1);
  const [selectedVariant, setSelectedVariant] = useState({});
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewBody, setReviewBody] = useState('');
  const [reviewTitle, setReviewTitle] = useState('');
  const addItem = useCartStore(s => s.addItem);
  const { isAuthenticated } = useAuthStore();
  const qc = useQueryClient();

  const { data: product, isLoading, error } = useQuery({
    queryKey: ['product', slug],
    queryFn: () => api.get(`/products/slug/${slug}`).then(r => r.data.data)
  });

  const { data: reviewsData, isLoading: loadingReviews } = useQuery({
    queryKey: ['reviews', product?._id],
    queryFn: () => api.get(`/products/${product._id}/reviews?limit=10`).then(r => r.data),
    enabled: !!product?._id
  });

  const { data: relatedData } = useQuery({
    queryKey: ['related', product?.category],
    queryFn: () => api.get(`/products?category=${product.category}&limit=4`).then(r => r.data),
    enabled: !!product?.category
  });

  const submitReview = useMutation({
    mutationFn: (body) => api.post(`/products/${product._id}/reviews`, body),
    onSuccess: () => {
      qc.invalidateQueries(['reviews', product._id]);
      qc.invalidateQueries(['product', slug]);
      setReviewRating(0); setReviewBody(''); setReviewTitle('');
      toast.success('Review submitted!');
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to submit review.')
  });

  const markHelpful = useMutation({
    mutationFn: (reviewId) => api.post(`/products/${product._id}/reviews/${reviewId}/helpful`),
    onSuccess: () => qc.invalidateQueries(['reviews', product._id])
  });

  if (isLoading) return <PageLoader />;
  if (error || !product) return <ErrorState message="Product not found." />;

  const images = product.images?.length
    ? product.images
    : [{ url: 'https://placehold.co/600x600/f1f5f9/94a3b8?text=No+Image', alt: product.name }];

  const discount = discountPercent(product.price, product.comparePrice);
  const inStock = !product.inventory?.trackInventory || product.inventory?.stock > 0;
  const lowStock = product.inventory?.trackInventory && product.inventory?.stock <= product.inventory?.lowStockThreshold;

  const handleAddToCart = () => {
    addItem(product, qty);
    toast.success(`Added ${qty}× "${product.name}" to cart`);
  };

  const handleReviewSubmit = (e) => {
    e.preventDefault();
    if (!reviewRating) return toast.error('Please select a rating.');
    if (!reviewBody.trim()) return toast.error('Please write your review.');
    submitReview.mutate({ rating: reviewRating, title: reviewTitle, body: reviewBody, orderId: 'mock-order-id' });
  };

  const breakdown = reviewsData?.ratingBreakdown || { 1:0, 2:0, 3:0, 4:0, 5:0 };
  const totalReviews = Object.values(breakdown).reduce((s, v) => s + v, 0);

  return (
    <div className="page-container py-10 space-y-16">

      {/* ─── Product Section ─────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">

        {/* Images */}
        <div className="space-y-4">
          <motion.div
            key={selectedImage}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="aspect-square rounded-2xl overflow-hidden bg-gray-50 relative"
          >
            <img
              src={images[selectedImage]?.url}
              alt={images[selectedImage]?.alt || product.name}
              className="w-full h-full object-cover"
            />
            {discount > 0 && (
              <span className="absolute top-4 left-4 badge bg-red-500 text-white text-sm px-3 py-1">
                -{discount}%
              </span>
            )}
            {images.length > 1 && (
              <>
                <button
                  onClick={() => setSelectedImage(i => (i - 1 + images.length) % images.length)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 bg-white/90 rounded-full flex items-center justify-center shadow hover:bg-white"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setSelectedImage(i => (i + 1) % images.length)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 bg-white/90 rounded-full flex items-center justify-center shadow hover:bg-white"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
          </motion.div>
          {images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto scrollbar-hide">
              {images.map((img, i) => (
                <button
                  key={i}
                  onClick={() => setSelectedImage(i)}
                  className={`w-16 h-16 rounded-xl overflow-hidden shrink-0 border-2 transition-colors ${i === selectedImage ? 'border-primary-500' : 'border-transparent'}`}
                >
                  <img src={img.url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info */}
        <div className="space-y-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs font-semibold text-primary-600 uppercase tracking-wider">{product.category}</span>
              {product.brand && <span className="text-xs text-gray-400">/ {product.brand}</span>}
            </div>
            <h1 className="text-2xl font-bold text-gray-900 leading-tight">{product.name}</h1>
            <div className="flex items-center gap-3 mt-3">
              <StarRating rating={product.rating} size="sm" />
              <span className="text-sm text-gray-500">{product.rating?.toFixed(1)} ({product.reviewCount} reviews)</span>
              <span className="text-sm text-gray-400">·</span>
              <span className="text-sm text-gray-500">{product.salesCount} sold</span>
            </div>
          </div>

          {/* Price */}
          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-bold text-gray-900">{formatCurrency(product.price)}</span>
            {product.comparePrice > product.price && (
              <span className="text-lg text-gray-400 line-through">{formatCurrency(product.comparePrice)}</span>
            )}
            {discount > 0 && (
              <span className="badge-danger text-sm">Save {formatCurrency(product.comparePrice - product.price)}</span>
            )}
          </div>

          {/* Variants */}
          {product.variants?.map(variant => (
            <div key={variant.name}>
              <h3 className="text-sm font-semibold text-gray-700 mb-2">
                {variant.name}: <span className="font-normal text-gray-500">{selectedVariant[variant.name] || 'Select'}</span>
              </h3>
              <div className="flex flex-wrap gap-2">
                {variant.options.map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => setSelectedVariant(v => ({ ...v, [variant.name]: opt.value }))}
                    className={`px-4 py-2 text-sm rounded-xl border-2 font-medium transition-all ${
                      selectedVariant[variant.name] === opt.value
                        ? 'border-primary-500 bg-primary-50 text-primary-700'
                        : 'border-gray-200 text-gray-600 hover:border-gray-300'
                    } ${opt.stock === 0 ? 'opacity-40 cursor-not-allowed' : ''}`}
                    disabled={opt.stock === 0}
                  >
                    {opt.value}
                  </button>
                ))}
              </div>
            </div>
          ))}

          {/* Stock */}
          <div>
            {inStock ? (
              <div className="flex items-center gap-2 text-sm">
                <Check className="w-4 h-4 text-emerald-500" />
                <span className="text-emerald-600 font-medium">In Stock</span>
                {lowStock && (
                  <span className="text-amber-600 ml-1">— Only {product.inventory.stock} left!</span>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-sm text-red-500">
                <AlertCircle className="w-4 h-4" /> Out of Stock
              </div>
            )}
          </div>

          {/* Qty + Add to cart */}
          <div className="flex gap-3">
            <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden">
              <button
                onClick={() => setQty(q => Math.max(1, q - 1))}
                className="px-3 py-2.5 hover:bg-gray-50 text-lg font-medium transition-colors"
              >—</button>
              <span className="px-4 text-sm font-semibold">{qty}</span>
              <button
                onClick={() => setQty(q => q + 1)}
                className="px-3 py-2.5 hover:bg-gray-50 text-lg font-medium transition-colors"
              >+</button>
            </div>
            <button
              onClick={handleAddToCart}
              disabled={!inStock}
              className="btn-primary flex-1 justify-center"
            >
              <ShoppingCart className="w-4 h-4" />
              {inStock ? 'Add to Cart' : 'Out of Stock'}
            </button>
            <button
              onClick={() => toast('Added to wishlist')}
              className="btn-secondary px-3"
            >
              <Heart className="w-4 h-4" />
            </button>
          </div>

          {/* Trust signals */}
          <div className="grid grid-cols-3 gap-3 pt-2">
            {[
              { icon: Truck, text: 'Free shipping $50+' },
              { icon: RefreshCcw, text: '30-day returns' },
              { icon: Shield, text: 'Secure checkout' }
            ].map(item => (
              <div key={item.text} className="flex flex-col items-center gap-1.5 p-3 bg-gray-50 rounded-xl text-center">
                <item.icon className="w-4 h-4 text-primary-500" />
                <span className="text-xs text-gray-600">{item.text}</span>
              </div>
            ))}
          </div>

          {/* Vendor */}
          <div className="border-t border-gray-100 pt-4 flex items-center gap-3">
            <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center">
              <Store className="w-5 h-5 text-primary-600" />
            </div>
            <div>
              <p className="text-xs text-gray-500">Sold by</p>
              <p className="text-sm font-semibold text-gray-900">
                {product.vendorId?.businessName || 'Marketplace Vendor'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ─── Description ─────────────────────────────────── */}
      <div className="card p-8">
        <h2 className="text-lg font-bold text-gray-900 mb-4">Product Description</h2>
        <p className="text-gray-600 leading-relaxed whitespace-pre-line">{product.description}</p>
      </div>

      {/* ─── Reviews ─────────────────────────────────────── */}
      <div className="space-y-8">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-gray-900">Customer Reviews</h2>
          <span className="text-sm text-gray-500">{totalReviews} reviews</span>
        </div>

        {/* Rating summary */}
        {totalReviews > 0 && (
          <div className="card p-6 flex gap-8 items-center">
            <div className="text-center shrink-0">
              <p className="text-5xl font-bold text-gray-900">{product.rating?.toFixed(1)}</p>
              <StarRating rating={product.rating} size="md" />
              <p className="text-sm text-gray-500 mt-1">{totalReviews} reviews</p>
            </div>
            <div className="flex-1 space-y-2">
              {[5,4,3,2,1].map(r => (
                <div key={r} className="flex items-center gap-3">
                  <span className="text-xs text-gray-500 w-3">{r}</span>
                  <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                  <div className="flex-1 bg-gray-100 rounded-full h-2">
                    <div
                      className="bg-amber-400 h-2 rounded-full transition-all"
                      style={{ width: totalReviews ? `${(breakdown[r]/totalReviews)*100}%` : '0%' }}
                    />
                  </div>
                  <span className="text-xs text-gray-400 w-6">{breakdown[r]}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Review list */}
        <div className="space-y-4">
          {loadingReviews ? (
            <div className="flex justify-center py-8"><Spinner /></div>
          ) : reviewsData?.reviews?.length === 0 ? (
            <div className="card p-8 text-center">
              <p className="text-gray-500">No reviews yet. Be the first to review!</p>
            </div>
          ) : reviewsData?.reviews?.map(review => (
            <motion.div
              key={review._id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="card p-6 space-y-3"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 bg-primary-100 rounded-xl flex items-center justify-center text-primary-700 font-bold text-sm">
                    {review.userName?.[0]?.toUpperCase() || 'A'}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{review.userName || 'Anonymous'}</p>
                    <p className="text-xs text-gray-400">{formatRelative(review.createdAt)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StarRating rating={review.rating} size="xs" />
                  {review.isVerifiedPurchase && (
                    <span className="badge-success text-xs">Verified</span>
                  )}
                </div>
              </div>
              {review.title && <h4 className="font-semibold text-gray-900">{review.title}</h4>}
              <p className="text-sm text-gray-600 leading-relaxed">{review.body}</p>
              {review.vendorReply && (
                <div className="bg-gray-50 rounded-xl p-4 border-l-2 border-primary-300">
                  <p className="text-xs font-semibold text-primary-600 mb-1">Vendor Reply</p>
                  <p className="text-sm text-gray-600">{review.vendorReply.body}</p>
                </div>
              )}
              <button
                onClick={() => markHelpful.mutate(review._id)}
                className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-600 transition-colors"
              >
                <ThumbsUp className="w-3.5 h-3.5" />
                Helpful ({review.helpfulCount})
              </button>
            </motion.div>
          ))}
        </div>

        {/* Write review */}
        {isAuthenticated ? (
          <div className="card p-6">
            <h3 className="text-base font-bold text-gray-900 mb-4">Write a Review</h3>
            <form onSubmit={handleReviewSubmit} className="space-y-4">
              <div>
                <label className="label">Your Rating *</label>
                <StarRating rating={reviewRating} size="lg" interactive onRate={setReviewRating} />
              </div>
              <div>
                <label className="label">Title</label>
                <input
                  className="input" placeholder="Summarize your experience"
                  value={reviewTitle} onChange={e => setReviewTitle(e.target.value)}
                />
              </div>
              <div>
                <label className="label">Review *</label>
                <textarea
                  rows={4} className="input resize-none"
                  placeholder="Share your detailed experience with this product…"
                  value={reviewBody} onChange={e => setReviewBody(e.target.value)}
                />
              </div>
              <button type="submit" disabled={submitReview.isPending} className="btn-primary">
                {submitReview.isPending ? 'Submitting…' : 'Submit Review'}
              </button>
            </form>
          </div>
        ) : (
          <div className="card p-6 text-center">
            <p className="text-sm text-gray-600">
              <Link to="/login" className="text-primary-600 font-medium hover:underline">Sign in</Link> to leave a review.
            </p>
          </div>
        )}
      </div>

      {/* ─── Related Products ─────────────────────────────── */}
      {relatedData?.products?.filter(p => p._id !== product._id).length > 0 && (
        <div>
          <h2 className="text-xl font-bold text-gray-900 mb-6">You Might Also Like</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {relatedData.products
              .filter(p => p._id !== product._id)
              .slice(0, 4)
              .map((p, i) => <ProductCard key={p._id} product={p} index={i} />)}
          </div>
        </div>
      )}
    </div>
  );
}
