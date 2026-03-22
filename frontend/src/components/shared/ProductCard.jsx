import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShoppingCart, Heart, Star, BadgePercent } from 'lucide-react';
import { formatCurrency, discountPercent, cn } from '../../utils/helpers';
import useCartStore from '../../store/cartStore';
import toast from 'react-hot-toast';

export default function ProductCard({ product, index = 0 }) {
  const addItem = useCartStore(s => s.addItem);

  const primaryImage = product.images?.find(i => i.isPrimary)?.url
    ?? product.images?.[0]?.url
    ?? 'https://placehold.co/400x400/f1f5f9/94a3b8?text=No+Image';

  const discount = discountPercent(product.price, product.comparePrice);
  const inStock = product.inventory?.stock > 0 || !product.inventory?.trackInventory;

  const handleAddToCart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!inStock) return;
    addItem(product, 1);
    toast.success(`"${product.name}" added to cart`);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04, duration: 0.3 }}
    >
      <Link
        to={`/products/${product.slug}`}
        className="card group overflow-hidden flex flex-col h-full"
      >
        {/* Image */}
        <div className="relative aspect-square overflow-hidden bg-gray-50">
          <img
            src={primaryImage}
            alt={product.name}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            loading="lazy"
          />
          {/* Badges */}
          <div className="absolute top-2 left-2 flex flex-col gap-1">
            {discount > 0 && (
              <span className="badge bg-red-500 text-white gap-0.5">
                <BadgePercent className="w-3 h-3" /> {discount}% off
              </span>
            )}
            {product.isFeatured && (
              <span className="badge bg-amber-500 text-white">Featured</span>
            )}
            {!inStock && (
              <span className="badge bg-gray-700 text-white">Out of stock</span>
            )}
          </div>
          {/* Wishlist button */}
          <button
            onClick={e => { e.preventDefault(); toast('Added to wishlist'); }}
            className="absolute top-2 right-2 p-1.5 bg-white/90 backdrop-blur-sm rounded-lg opacity-0 group-hover:opacity-100 transition-opacity hover:text-red-500 text-gray-400 shadow-sm"
          >
            <Heart className="w-4 h-4" />
          </button>
          {/* Quick add */}
          <div className="absolute bottom-0 left-0 right-0 p-2 translate-y-full group-hover:translate-y-0 transition-transform duration-200">
            <button
              onClick={handleAddToCart}
              disabled={!inStock}
              className={cn(
                'w-full btn text-sm py-2 flex items-center justify-center gap-2 shadow-lg',
                inStock
                  ? 'bg-gray-900 text-white hover:bg-primary-600'
                  : 'bg-gray-300 text-gray-500 cursor-not-allowed'
              )}
            >
              <ShoppingCart className="w-4 h-4" />
              {inStock ? 'Add to cart' : 'Out of stock'}
            </button>
          </div>
        </div>

        {/* Info */}
        <div className="p-4 flex flex-col gap-1.5 flex-1">
          <p className="text-xs text-gray-400 font-medium">{product.brand || product.category}</p>
          <h3 className="text-sm font-semibold text-gray-900 line-clamp-2 leading-snug group-hover:text-primary-600 transition-colors">
            {product.name}
          </h3>

          {/* Rating */}
          <div className="flex items-center gap-1.5 mt-auto pt-1">
            <div className="flex">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className={cn(
                    'w-3 h-3',
                    i < Math.round(product.rating ?? 0)
                      ? 'text-amber-400 fill-amber-400'
                      : 'text-gray-200 fill-gray-200'
                  )}
                />
              ))}
            </div>
            <span className="text-xs text-gray-400">({product.reviewCount ?? 0})</span>
          </div>

          {/* Price */}
          <div className="flex items-baseline gap-2">
            <span className="text-base font-bold text-gray-900">
              {formatCurrency(product.price)}
            </span>
            {product.comparePrice > product.price && (
              <span className="text-xs text-gray-400 line-through">
                {formatCurrency(product.comparePrice)}
              </span>
            )}
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
