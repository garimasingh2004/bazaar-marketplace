import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { motion } from 'framer-motion';
import { Store, Building2, CreditCard, ChevronRight, ChevronLeft, CheckCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../utils/api';

const STEPS = [
  { icon: Store,     label: 'Business Info',   desc: 'Tell us about your business' },
  { icon: Building2, label: 'Store Details',   desc: 'Address & contact info' },
  { icon: CreditCard,label: 'Payout Setup',    desc: 'How you want to get paid' }
];

export default function VendorOnboarding() {
  const [step, setStep] = useState(0);
  const navigate = useNavigate();

  const { register, handleSubmit, watch, getValues, formState: { errors } } = useForm({
    defaultValues: { categories: [] }
  });

  const submit = useMutation({
    mutationFn: (data) => api.post('/vendors/onboard', data),
    onSuccess: () => {
      toast.success('Vendor profile submitted! We\'ll review and approve shortly.');
      navigate('/vendor');
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Submission failed.')
  });

  const onNext = () => {
    if (step < STEPS.length - 1) setStep(s => s + 1);
  };

  const onSubmit = (data) => {
    const payload = {
      businessName: data.businessName,
      description: data.description,
      email: data.email,
      phone: data.phone,
      website: data.website,
      categories: [data.primaryCategory].filter(Boolean),
      address: {
        street: data.street,
        city: data.city,
        state: data.state,
        country: data.country,
        zipCode: data.zipCode
      },
      bankDetails: {
        paypalEmail: data.paypalEmail,
        stripeAccountId: data.stripeAccountId
      },
      policies: {
        returnPolicy: data.returnPolicy,
        shippingPolicy: data.shippingPolicy
      }
    };
    submit.mutate(payload);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-gray-900">Set up your vendor store</h1>
        <p className="text-sm text-gray-500 mt-2">Complete your profile to start selling on Bazaar</p>
      </div>

      {/* Step indicators */}
      <div className="flex items-center justify-center gap-4">
        {STEPS.map((s, i) => (
          <div key={s.label} className="flex items-center gap-2">
            <div className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all ${
              i === step ? 'bg-primary-600 text-white' :
              i < step ? 'bg-emerald-500 text-white' : 'bg-gray-100 text-gray-500'
            }`}>
              {i < step
                ? <CheckCircle className="w-4 h-4" />
                : <s.icon className="w-4 h-4" />
              }
              <span className="text-sm font-medium hidden sm:block">{s.label}</span>
            </div>
            {i < STEPS.length - 1 && <ChevronRight className="w-4 h-4 text-gray-300 hidden sm:block" />}
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="card p-8">
          {/* ── Step 0: Business Info ── */}
          {step === 0 && (
            <motion.div initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
              <h2 className="text-lg font-bold text-gray-900">{STEPS[0].label}</h2>

              <div>
                <label className="label">Business Name *</label>
                <input
                  className="input"
                  placeholder="e.g. Tech Haven Store"
                  {...register('businessName', { required: 'Business name is required' })}
                />
                {errors.businessName && <p className="text-xs text-red-500 mt-1">{errors.businessName.message}</p>}
              </div>

              <div>
                <label className="label">Business Description *</label>
                <textarea
                  rows={4}
                  className="input resize-none"
                  placeholder="Describe what your store sells, your specialty, unique value…"
                  {...register('description', { required: true, minLength: 20 })}
                />
                <p className="text-xs text-gray-400 mt-1">At least 20 characters</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Business Email *</label>
                  <input
                    type="email"
                    className="input"
                    placeholder="business@email.com"
                    {...register('email', { required: true })}
                  />
                </div>
                <div>
                  <label className="label">Primary Category *</label>
                  <select className="input" {...register('primaryCategory', { required: true })}>
                    <option value="">Select…</option>
                    {['Electronics', 'Fashion', 'Home', 'Sports', 'Books', 'Beauty', 'Food', 'Toys'].map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="label">Website (optional)</label>
                <input className="input" placeholder="https://yourstore.com" {...register('website')} />
              </div>
            </motion.div>
          )}

          {/* ── Step 1: Store Details ── */}
          {step === 1 && (
            <motion.div initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
              <h2 className="text-lg font-bold text-gray-900">{STEPS[1].label}</h2>

              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="label">Street Address</label>
                  <input className="input" placeholder="123 Commerce Blvd" {...register('street')} />
                </div>
                <div>
                  <label className="label">City</label>
                  <input className="input" placeholder="New York" {...register('city')} />
                </div>
                <div>
                  <label className="label">State / Province</label>
                  <input className="input" placeholder="NY" {...register('state')} />
                </div>
                <div>
                  <label className="label">ZIP / Postal Code</label>
                  <input className="input" placeholder="10001" {...register('zipCode')} />
                </div>
                <div>
                  <label className="label">Country</label>
                  <select className="input" {...register('country', { required: true })}>
                    <option value="US">United States</option>
                    <option value="CA">Canada</option>
                    <option value="GB">United Kingdom</option>
                    <option value="AU">Australia</option>
                    <option value="IN">India</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="label">Return Policy</label>
                <input className="input" placeholder="e.g. 30-day hassle-free returns" {...register('returnPolicy')} />
              </div>
              <div>
                <label className="label">Shipping Policy</label>
                <input className="input" placeholder="e.g. Ships within 2 business days" {...register('shippingPolicy')} />
              </div>
            </motion.div>
          )}

          {/* ── Step 2: Payout ── */}
          {step === 2 && (
            <motion.div initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
              <h2 className="text-lg font-bold text-gray-900">{STEPS[2].label}</h2>
              <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-sm text-blue-700">
                💡 The platform takes a commission on each sale (typically 5–15%). Your earnings are paid out weekly once approved.
              </div>

              <div>
                <label className="label">PayPal Email (for payouts)</label>
                <input type="email" className="input" placeholder="paypal@youremail.com" {...register('paypalEmail')} />
              </div>
              <div>
                <label className="label">Stripe Account ID (optional)</label>
                <input className="input font-mono" placeholder="acct_xxxxxxxxxxxx" {...register('stripeAccountId')} />
                <p className="text-xs text-gray-400 mt-1">Connect your Stripe account for direct bank deposits.</p>
              </div>

              <div className="bg-amber-50 border border-amber-100 rounded-xl p-4 text-sm text-amber-700">
                ⚠️ Your vendor application will be reviewed by our team within 1–2 business days. You'll be notified via email once approved.
              </div>
            </motion.div>
          )}

          {/* Navigation buttons */}
          <div className="flex gap-3 justify-between mt-8 pt-6 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setStep(s => s - 1)}
              disabled={step === 0}
              className="btn-secondary disabled:opacity-0"
            >
              <ChevronLeft className="w-4 h-4" /> Back
            </button>

            {step < STEPS.length - 1 ? (
              <button type="button" onClick={onNext} className="btn-primary">
                Continue <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={submit.isPending}
                className="btn-primary px-8"
              >
                {submit.isPending ? 'Submitting…' : 'Submit Application'}
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
