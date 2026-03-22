import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, ShieldCheck, Truck, RefreshCcw, Headphones, TrendingUp, Zap } from 'lucide-react';
import api from '../utils/api';
import ProductCard from '../components/shared/ProductCard';
import { ProductCardSkeleton } from '../components/shared/UI';

const categories = [
  { label: 'Electronics', icon: '💻', color: 'from-blue-500 to-blue-600' },
  { label: 'Fashion',     icon: '👗', color: 'from-pink-500 to-rose-600' },
  { label: 'Home',        icon: '🏠', color: 'from-amber-500 to-orange-600' },
  { label: 'Sports',      icon: '⚽', color: 'from-green-500 to-emerald-600' },
  { label: 'Books',       icon: '📚', color: 'from-violet-500 to-purple-600' },
  { label: 'Beauty',      icon: '✨', color: 'from-fuchsia-500 to-pink-600' },
  { label: 'Food',        icon: '🍎', color: 'from-red-500 to-rose-600' },
  { label: 'Toys',        icon: '🧸', color: 'from-yellow-500 to-amber-600' }
];

const features = [
  { icon: ShieldCheck, title: 'Secure Shopping',     desc: 'All transactions protected with 256-bit encryption' },
  { icon: Truck,       title: 'Fast Delivery',        desc: 'Free shipping on orders over $50 from any vendor' },
  { icon: RefreshCcw,  title: 'Easy Returns',          desc: '30-day hassle-free return policy' },
  { icon: Headphones,  title: '24/7 Support',          desc: 'Round-the-clock customer service' }
];

export default function HomePage() {
  const { data: featuredData, isLoading: loadingFeatured } = useQuery({
    queryKey: ['products', 'featured'],
    queryFn: () => api.get('/products?featured=true&limit=8').then(r => r.data)
  });

  const { data: newData, isLoading: loadingNew } = useQuery({
    queryKey: ['products', 'new'],
    queryFn: () => api.get('/products?sortBy=createdAt&limit=8').then(r => r.data)
  });

  return (
    <div className="space-y-20 pb-20">

      {/* ─── Hero ─────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary-950 via-primary-900 to-violet-900 text-white">
        {/* Grid bg */}
        <div className="absolute inset-0 opacity-10" style={{
          backgroundImage: 'linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)',
          backgroundSize: '60px 60px'
        }} />
        <div className="page-container py-24 md:py-32 relative z-10">
          <div className="max-w-2xl">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center gap-2 px-3 py-1.5 bg-white/10 backdrop-blur-sm rounded-full text-xs font-medium mb-6 border border-white/20"
            >
              <Zap className="w-3 h-3 text-yellow-400" />
              <span>10,000+ products from 500+ vendors</span>
            </motion.div>
            <motion.h1
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-5xl md:text-6xl font-bold leading-tight tracking-tight mb-6"
            >
              Your world-class
              <span className="block text-primary-300">marketplace</span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="text-lg text-white/70 mb-8 leading-relaxed"
            >
              Discover unique products from thousands of verified vendors.
              Shop with confidence, sell with ease.
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="flex flex-wrap gap-3"
            >
              <Link to="/products" className="btn bg-white text-primary-700 hover:bg-primary-50 shadow-lg shadow-primary-900/50 font-semibold">
                Start Shopping <ArrowRight className="w-4 h-4" />
              </Link>
              <Link to="/register?role=vendor" className="btn border border-white/30 text-white hover:bg-white/10 backdrop-blur-sm">
                Become a Vendor
              </Link>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ─── Categories ─────────────────────────────────────── */}
      <section className="page-container">
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="text-xs font-semibold text-primary-600 uppercase tracking-widest mb-1">Browse</p>
            <h2 className="section-title">Shop by Category</h2>
          </div>
          <Link to="/products" className="text-sm text-primary-600 hover:text-primary-700 font-medium flex items-center gap-1">
            All categories <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="grid grid-cols-4 md:grid-cols-8 gap-3">
          {categories.map((cat, i) => (
            <motion.div
              key={cat.label}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.05 }}
            >
              <Link
                to={`/products?category=${cat.label}`}
                className="flex flex-col items-center gap-2 p-4 rounded-2xl bg-white border border-gray-100 hover:border-primary-200 hover:shadow-glow-sm hover:-translate-y-0.5 transition-all duration-200 group"
              >
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${cat.color} flex items-center justify-center text-xl`}>
                  {cat.icon}
                </div>
                <span className="text-xs font-medium text-gray-700 group-hover:text-primary-600">{cat.label}</span>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ─── Featured Products ──────────────────────────────── */}
      <section className="page-container">
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="text-xs font-semibold text-primary-600 uppercase tracking-widest mb-1">Handpicked</p>
            <h2 className="section-title">Featured Products</h2>
          </div>
          <Link to="/products?featured=true" className="text-sm text-primary-600 hover:text-primary-700 font-medium flex items-center gap-1">
            View all <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {loadingFeatured
            ? Array(8).fill(0).map((_, i) => <ProductCardSkeleton key={i} />)
            : featuredData?.products?.map((p, i) => <ProductCard key={p._id} product={p} index={i} />)
          }
        </div>
      </section>

      {/* ─── Features / Trust ───────────────────────────────── */}
      <section className="bg-white border-y border-gray-100">
        <div className="page-container py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {features.map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="flex flex-col items-center text-center gap-3"
              >
                <div className="w-12 h-12 bg-primary-50 rounded-2xl flex items-center justify-center">
                  <f.icon className="w-6 h-6 text-primary-600" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-gray-900">{f.title}</h3>
                  <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{f.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── New Arrivals ────────────────────────────────────── */}
      <section className="page-container">
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="text-xs font-semibold text-emerald-600 uppercase tracking-widest mb-1 flex items-center gap-1">
              <TrendingUp className="w-3 h-3" /> Just arrived
            </p>
            <h2 className="section-title">New Arrivals</h2>
          </div>
          <Link to="/products?sortBy=createdAt" className="text-sm text-primary-600 hover:text-primary-700 font-medium flex items-center gap-1">
            View all <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {loadingNew
            ? Array(8).fill(0).map((_, i) => <ProductCardSkeleton key={i} />)
            : newData?.products?.map((p, i) => <ProductCard key={p._id} product={p} index={i} />)
          }
        </div>
      </section>

      {/* ─── Vendor CTA ──────────────────────────────────────── */}
      <section className="page-container">
        <div className="relative overflow-hidden bg-gradient-to-br from-primary-600 to-violet-700 rounded-3xl p-10 md:p-14 text-white text-center">
          <div className="absolute inset-0 opacity-10" style={{
            backgroundImage: 'radial-gradient(circle at 20% 50%, white 1px, transparent 1px), radial-gradient(circle at 80% 50%, white 1px, transparent 1px)',
            backgroundSize: '60px 60px'
          }} />
          <div className="relative z-10 max-w-xl mx-auto">
            <h2 className="text-3xl font-bold mb-4">Start selling on Bazaar</h2>
            <p className="text-white/80 mb-8 leading-relaxed">
              Join thousands of vendors growing their business on our platform.
              Easy setup, powerful tools, transparent commissions.
            </p>
            <Link to="/register?role=vendor" className="btn bg-white text-primary-700 hover:bg-primary-50 font-semibold shadow-lg">
              Apply as a Vendor <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
