import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useMutation } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { CreditCard, Lock, ChevronLeft, CheckCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../utils/api';
import useCartStore from '../store/cartStore';
import { formatCurrency } from '../utils/helpers';

const STEPS = ['Shipping', 'Payment', 'Confirm'];

export default function CheckoutPage() {
  const [step, setStep] = useState(0);
  const [shippingData, setShippingData] = useState(null);
  const [placed, setPlaced] = useState(null);
  const { items, subTotal, clearCart } = useCartStore();
  const navigate = useNavigate();

  const shipping  = subTotal >= 50 ? 0 : 9.99;
  const tax       = Math.round(subTotal * 0.08 * 100) / 100;
  const total     = subTotal + shipping + tax;

  const { register: reg1, handleSubmit: submit1, formState: { errors: e1 } } = useForm();
  const { register: reg2, handleSubmit: submit2, formState: { errors: e2 } } = useForm();

  const placeOrder = useMutation({
    mutationFn: (paymentData) => {
      const orderItems = items.map(i => ({
        productId: i.productId,
        vendorId: i.vendorId,
        productName: i.productName,
        productImage: i.productImage,
        variantName: i.variantName,
        variantValue: i.variantValue,
        sku: i.sku,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        totalPrice: i.unitPrice * i.quantity
      }));
      return api.post('/orders', {
        items: orderItems,
        shippingAddress: shippingData,
        paymentMethod: 'card',
        shippingCost: shipping,
        ...paymentData
      });
    },
    onSuccess: (res) => {
      setPlaced(res.data.data);
      clearCart();
      setStep(2);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to place order.')
  });

  const onShipping = (data) => { setShippingData(data); setStep(1); };
  const onPayment  = (data) => placeOrder.mutate(data);

  if (items.length === 0 && !placed) {
    return (
      <div className="page-container py-20 text-center">
        <p className="text-gray-500 mb-4">Your cart is empty.</p>
        <Link to="/products" className="btn-primary">Shop Now</Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-100 sticky top-0 z-10">
        <div className="page-container h-14 flex items-center justify-between">
          <Link to="/cart" className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900 transition-colors">
            <ChevronLeft className="w-4 h-4" /> Back to cart
          </Link>
          <div className="flex items-center gap-1 text-xs">
            <Lock className="w-3.5 h-3.5 text-emerald-500" />
            <span className="text-emerald-600 font-medium">Secure Checkout</span>
          </div>
        </div>
      </header>

      <div className="page-container py-10">
        {/* Step indicators */}
        {step < 2 && (
          <div className="flex items-center gap-2 mb-8 justify-center">
            {STEPS.slice(0, 2).map((s, i) => (
              <div key={s} className="flex items-center gap-2">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                  i < step ? 'bg-emerald-500 text-white' : i === step ? 'bg-primary-600 text-white' : 'bg-gray-200 text-gray-500'
                }`}>
                  {i < step ? '✓' : i + 1}
                </div>
                <span className={`text-sm font-medium ${i === step ? 'text-gray-900' : 'text-gray-400'}`}>{s}</span>
                {i < 1 && <div className="w-12 h-px bg-gray-200 mx-1" />}
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
          {/* ─── Forms ─────────────────────────────────────── */}
          <div className="lg:col-span-3">

            {/* ── Step 0: Shipping ── */}
            {step === 0 && (
              <motion.div initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} className="card p-8">
                <h2 className="text-lg font-bold text-gray-900 mb-6">Shipping Address</h2>
                <form onSubmit={submit1(onShipping)} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2">
                      <label className="label">Full Name *</label>
                      <input className="input" {...reg1('fullName', { required: true })} placeholder="Jane Doe" />
                      {e1.fullName && <p className="text-xs text-red-500 mt-1">Required</p>}
                    </div>
                    <div>
                      <label className="label">Email *</label>
                      <input type="email" className="input" {...reg1('email', { required: true })} placeholder="jane@example.com" />
                    </div>
                    <div>
                      <label className="label">Phone</label>
                      <input className="input" {...reg1('phone')} placeholder="+1 555 000 0000" />
                    </div>
                    <div className="col-span-2">
                      <label className="label">Street Address *</label>
                      <input className="input" {...reg1('street', { required: true })} placeholder="123 Main St, Apt 4B" />
                    </div>
                    <div>
                      <label className="label">City *</label>
                      <input className="input" {...reg1('city', { required: true })} placeholder="New York" />
                    </div>
                    <div>
                      <label className="label">State *</label>
                      <input className="input" {...reg1('state', { required: true })} placeholder="NY" />
                    </div>
                    <div>
                      <label className="label">ZIP Code *</label>
                      <input className="input" {...reg1('zipCode', { required: true })} placeholder="10001" />
                    </div>
                    <div>
                      <label className="label">Country *</label>
                      <select className="input" {...reg1('country', { required: true })}>
                        <option value="US">United States</option>
                        <option value="CA">Canada</option>
                        <option value="GB">United Kingdom</option>
                        <option value="AU">Australia</option>
                        <option value="IN">India</option>
                      </select>
                    </div>
                  </div>
                  <button type="submit" className="btn-primary w-full justify-center mt-2">
                    Continue to Payment
                  </button>
                </form>
              </motion.div>
            )}

            {/* ── Step 1: Payment ── */}
            {step === 1 && (
              <motion.div initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} className="card p-8">
                <h2 className="text-lg font-bold text-gray-900 mb-2">Payment Details</h2>
                <p className="text-sm text-gray-500 mb-6 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-emerald-500" />
                  Your payment info is encrypted and secure
                </p>

                <form onSubmit={submit2(onPayment)} className="space-y-4">
                  <div>
                    <label className="label">Name on Card *</label>
                    <input className="input" {...reg2('cardName', { required: true })} placeholder="Jane Doe" />
                  </div>
                  <div>
                    <label className="label">Card Number *</label>
                    <div className="relative">
                      <input
                        className="input pr-12 font-mono"
                        {...reg2('cardNumber', { required: true })}
                        placeholder="1234 5678 9012 3456"
                        maxLength={19}
                      />
                      <CreditCard className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="label">Expiry Date *</label>
                      <input
                        className="input font-mono"
                        {...reg2('expiry', { required: true })}
                        placeholder="MM / YY"
                        maxLength={7}
                      />
                    </div>
                    <div>
                      <label className="label">CVV *</label>
                      <input
                        className="input font-mono"
                        {...reg2('cvv', { required: true })}
                        placeholder="123"
                        maxLength={4}
                        type="password"
                      />
                    </div>
                  </div>

                  <div className="bg-amber-50 rounded-xl p-3 text-xs text-amber-700 border border-amber-100">
                    💡 This is a demo. Use card number 4242 4242 4242 4242, any future expiry, any CVV.
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button type="button" onClick={() => setStep(0)} className="btn-secondary">
                      <ChevronLeft className="w-4 h-4" /> Back
                    </button>
                    <button
                      type="submit"
                      disabled={placeOrder.isPending}
                      className="btn-primary flex-1 justify-center"
                    >
                      {placeOrder.isPending ? 'Placing order…' : `Pay ${formatCurrency(total)}`}
                    </button>
                  </div>
                </form>
              </motion.div>
            )}

            {/* ── Step 2: Confirmation ── */}
            {step === 2 && placed && (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="card p-12 text-center"
              >
                <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <CheckCircle className="w-9 h-9 text-emerald-500" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">Order Placed!</h2>
                <p className="text-gray-500 mb-6">
                  Thank you for your order. We'll send you a confirmation email shortly.
                </p>
                <div className="bg-gray-50 rounded-2xl p-4 mb-8 inline-block">
                  <p className="text-xs text-gray-500 mb-1">Order Number</p>
                  <p className="text-lg font-bold font-mono text-primary-600">{placed.orderNumber}</p>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                  <Link to="/account/orders" className="btn-primary">Track My Order</Link>
                  <Link to="/products" className="btn-secondary">Continue Shopping</Link>
                </div>
              </motion.div>
            )}
          </div>

          {/* ─── Order Summary Sidebar ─────────────────────── */}
          {step < 2 && (
            <div className="lg:col-span-2">
              <div className="card p-6 sticky top-20">
                <h3 className="font-bold text-gray-900 mb-4">Order Summary</h3>
                <div className="space-y-3 mb-4 max-h-60 overflow-y-auto scrollbar-hide">
                  {items.map(item => (
                    <div key={item.key} className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-lg overflow-hidden bg-gray-50 shrink-0">
                        <img
                          src={item.productImage || 'https://placehold.co/48x48'}
                          alt={item.productName}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-gray-900 line-clamp-1">{item.productName}</p>
                        <p className="text-xs text-gray-400">Qty: {item.quantity}</p>
                      </div>
                      <span className="text-sm font-semibold text-gray-900 shrink-0">
                        {formatCurrency(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-gray-100 pt-4 space-y-2 text-sm">
                  <div className="flex justify-between text-gray-600"><span>Subtotal</span><span>{formatCurrency(subTotal)}</span></div>
                  <div className="flex justify-between text-gray-600">
                    <span>Shipping</span>
                    <span className={shipping === 0 ? 'text-emerald-600' : ''}>{shipping === 0 ? 'FREE' : formatCurrency(shipping)}</span>
                  </div>
                  <div className="flex justify-between text-gray-600"><span>Tax</span><span>{formatCurrency(tax)}</span></div>
                  <div className="flex justify-between font-bold text-gray-900 text-base pt-2 border-t border-gray-100">
                    <span>Total</span><span>{formatCurrency(total)}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
