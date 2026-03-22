import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Trash2, Plus, Minus, ShoppingCart, ArrowRight, Tag } from 'lucide-react';
import useCartStore from '../store/cartStore';
import useAuthStore from '../store/authStore';
import { formatCurrency } from '../utils/helpers';

export default function CartPage() {
  const { items, updateQuantity, removeItem, clearCart } = useCartStore();
  const { isAuthenticated } = useAuthStore();
  const navigate = useNavigate();

  const subTotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const shipping  = subTotal >= 50 ? 0 : 9.99;
  const tax       = Math.round(subTotal * 0.08 * 100) / 100;
  const total     = subTotal + shipping + tax;

  // Group by vendor
  const byVendor = items.reduce((acc, item) => {
    const vid = item.vendorId || 'unknown';
    if (!acc[vid]) acc[vid] = [];
    acc[vid].push(item);
    return acc;
  }, {});

  if (items.length === 0) {
    return (
      <div className="page-container py-20 text-center">
        <div className="w-20 h-20 bg-gray-100 rounded-3xl flex items-center justify-center mx-auto mb-6">
          <ShoppingCart className="w-10 h-10 text-gray-300" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Your cart is empty</h1>
        <p className="text-gray-500 mb-8">Looks like you haven't added anything yet.</p>
        <Link to="/products" className="btn-primary">
          Continue Shopping <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="page-container py-10">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-2xl font-bold text-gray-900">
          Your Cart <span className="text-base font-normal text-gray-400">({items.length} item{items.length !== 1 ? 's' : ''})</span>
        </h1>
        <button onClick={clearCart} className="text-sm text-red-500 hover:text-red-600 font-medium transition-colors">
          Clear cart
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* ─── Items ──────────────────────────────────────── */}
        <div className="lg:col-span-2 space-y-6">
          {Object.entries(byVendor).map(([vendorId, vendorItems]) => (
            <div key={vendorId} className="card overflow-hidden">
              <div className="px-6 py-3 bg-gray-50 border-b border-gray-100 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Vendor
              </div>
              <AnimatePresence initial={false}>
                {vendorItems.map(item => (
                  <motion.div
                    key={item.key}
                    layout
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="flex gap-4 p-5 border-b border-gray-50 last:border-0"
                  >
                    {/* Image */}
                    <div className="w-20 h-20 rounded-xl overflow-hidden bg-gray-50 shrink-0">
                      <img
                        src={item.productImage || 'https://placehold.co/80x80/f1f5f9/94a3b8?text=?'}
                        alt={item.productName}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <Link
                        to={`/products/${item.slug}`}
                        className="font-semibold text-gray-900 hover:text-primary-600 transition-colors line-clamp-2 text-sm"
                      >
                        {item.productName}
                      </Link>
                      {item.variantValue && (
                        <p className="text-xs text-gray-500 mt-0.5">{item.variantName}: {item.variantValue}</p>
                      )}
                      <div className="flex items-center justify-between mt-3">
                        {/* Quantity */}
                        <div className="flex items-center gap-1 border border-gray-200 rounded-xl overflow-hidden">
                          <button
                            onClick={() => updateQuantity(item.key, item.quantity - 1)}
                            className="px-2.5 py-1.5 hover:bg-gray-50 transition-colors"
                          >
                            <Minus className="w-3.5 h-3.5 text-gray-500" />
                          </button>
                          <span className="px-3 text-sm font-semibold">{item.quantity}</span>
                          <button
                            onClick={() => updateQuantity(item.key, item.quantity + 1)}
                            className="px-2.5 py-1.5 hover:bg-gray-50 transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5 text-gray-500" />
                          </button>
                        </div>

                        {/* Price */}
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-bold text-gray-900">
                            {formatCurrency(item.unitPrice * item.quantity)}
                          </span>
                          <button
                            onClick={() => removeItem(item.key)}
                            className="p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          ))}
        </div>

        {/* ─── Summary ──────────────────────────────────── */}
        <div className="space-y-4">
          {/* Coupon */}
          <div className="card p-5">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input type="text" placeholder="Coupon code" className="input pl-9 text-sm" />
              </div>
              <button className="btn-secondary text-sm px-4">Apply</button>
            </div>
          </div>

          {/* Order summary */}
          <div className="card p-5 space-y-4">
            <h2 className="font-bold text-gray-900">Order Summary</h2>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal ({items.reduce((s, i) => s + i.quantity, 0)} items)</span>
                <span className="font-medium text-gray-900">{formatCurrency(subTotal)}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Shipping</span>
                <span className={shipping === 0 ? 'text-emerald-600 font-medium' : 'font-medium text-gray-900'}>
                  {shipping === 0 ? 'FREE' : formatCurrency(shipping)}
                </span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Tax (8%)</span>
                <span className="font-medium text-gray-900">{formatCurrency(tax)}</span>
              </div>
              <div className="border-t border-gray-100 pt-3 flex justify-between text-base font-bold text-gray-900">
                <span>Total</span>
                <span>{formatCurrency(total)}</span>
              </div>
            </div>

            {subTotal < 50 && (
              <div className="text-xs text-amber-700 bg-amber-50 rounded-xl p-3">
                Add {formatCurrency(50 - subTotal)} more for free shipping!
              </div>
            )}

            {isAuthenticated ? (
              <button
                onClick={() => navigate('/checkout')}
                className="btn-primary w-full justify-center"
              >
                Proceed to Checkout <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <div className="space-y-2">
                <Link to="/checkout" className="btn-primary w-full justify-center block text-center">
                  Checkout as Guest
                </Link>
                <Link to="/login" className="btn-secondary w-full justify-center block text-center text-sm">
                  Sign in for faster checkout
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
