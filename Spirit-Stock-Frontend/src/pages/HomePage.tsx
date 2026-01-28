import React from 'react';
import { motion, useMotionValue, useTransform, animate } from 'framer-motion';
import { GlassWater, ArrowRight, BarChart3, ShieldCheck, Users, Star, Zap, Clock } from 'lucide-react';

interface HomePageProps {
  onGetStarted: () => void;
}

function Counter({ value, duration = 2 }: { value: string; duration?: number }) {
  const count = useMotionValue(0);
  const rounded = useTransform(count, latest => {
    if (value.includes('%')) {
      return `${latest.toFixed(1)}%`;
    }
    if (value.includes('K+')) {
      return `${Math.floor(latest)}K+`;
    }
    if (value.includes('+')) {
      return `${Math.floor(latest)}+`;
    }
    return latest.toString();
  });

  React.useEffect(() => {
    const numeric = parseFloat(value.replace(/[^0-9.]/g, ''));
    animate(count, numeric, { duration });
  }, [value, count]);

  return <motion.span>{rounded}</motion.span>;
}

export function HomePage({ onGetStarted }: HomePageProps) {
  const fadeInUp = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.5 }
  };

  const staggerContainer = {
    animate: {
      transition: {
        staggerChildren: 0.2
      }
    }
  };

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <div className="relative overflow-hidden bg-black">
        <div 
          className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1516997121675-4c2d1684aa3e?auto=format&fit=crop&q=80')] bg-cover bg-center"
          style={{ opacity: '0.4' }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/20 to-transparent" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-32 pb-64">
          <motion.div 
            className="text-center max-w-4xl mx-auto"
            initial="initial"
            animate="animate"
            variants={staggerContainer}
          >
            <motion.div 
              variants={fadeInUp}
              className="inline-flex items-center justify-center px-4 py-2 bg-purple-900/40 rounded-full backdrop-blur-sm mb-8 border border-purple-500/20"
            >
              <GlassWater size={20} className="text-purple-400 mr-2" />
              <span className="text-purple-300 font-medium">Premium Inventory Solution</span>
            </motion.div>
            <motion.h1 
              variants={fadeInUp}
              className="text-4xl md:text-6xl lg:text-7xl font-bold text-white mb-8 leading-tight drop-shadow-2xl"
            >
              Manage Your <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-indigo-400">Spirit Stocks</span> with Precision
            </motion.h1>
            <motion.p 
              variants={fadeInUp}
              className="text-xl text-gray-200 mb-12 max-w-3xl mx-auto drop-shadow-lg"
            >
              The most advanced liquor inventory management system designed for modern businesses. Streamline operations, boost profits, and make data-driven decisions.
            </motion.p>
            <motion.div 
              variants={fadeInUp}
              className="flex flex-col sm:flex-row items-center justify-center gap-4"
            >
              <motion.button 
                onClick={onGetStarted}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="w-full sm:w-auto group relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-xl bg-purple-600 px-8 py-4 text-white transition-all hover:bg-purple-700 hover:shadow-[0_0_30px_rgba(147,51,234,0.3)]"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-purple-500 to-purple-600 opacity-0 transition-opacity group-hover:opacity-100"></div>
                <span className="relative text-lg">Get Started Now</span>
                <ArrowRight size={20} className="relative transition-transform group-hover:translate-x-1" />
              </motion.button>
              <motion.button 
                onClick={onGetStarted}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="w-full sm:w-auto group relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-purple-300/20 bg-purple-950/40 backdrop-blur-sm px-8 py-4 text-purple-300 transition-all hover:bg-purple-900/50 hover:border-purple-300/30"
              >
                <Star size={20} className="relative" />
                <span className="relative text-lg">Start Free Trial</span>
              </motion.button>
            </motion.div>
          </motion.div>
        </div>
        <div className="absolute bottom-0 inset-x-0 h-64 bg-gradient-to-t from-white via-white/95 to-transparent"></div>
      </div>

      {/* Features Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-48 relative z-20">
        <motion.div 
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="grid grid-cols-1 md:grid-cols-3 gap-8"
        >
          {[
            {
              icon: <BarChart3 size={28} className="text-white" />,
              title: "Real-time Analytics",
              description: "Get instant insights into your inventory levels, sales trends, and revenue metrics with our powerful analytics dashboard.",
              gradient: "from-purple-500 to-indigo-600"
            },
            {
              icon: <ShieldCheck size={28} className="text-white" />,
              title: "Secure Management",
              description: "Keep your inventory data secure with advanced encryption and role-based access control for your team members.",
              gradient: "from-blue-500 to-cyan-600"
            },
            {
              icon: <Users size={28} className="text-white" />,
              title: "Team Collaboration",
              description: "Enable seamless collaboration among team members with real-time updates and shared inventory management.",
              gradient: "from-green-500 to-emerald-600"
            }
          ].map((feature, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: index * 0.2 }}
              whileHover={{ y: -8 }}
              className="bg-white rounded-2xl p-8 shadow-xl hover:shadow-2xl transition-all duration-300"
            >
              <div className={`h-14 w-14 bg-gradient-to-br ${feature.gradient} rounded-xl flex items-center justify-center mb-6`}>
                {feature.icon}
              </div>
              <h3 className="text-xl font-semibold mb-4">{feature.title}</h3>
              <p className="text-gray-600">{feature.description}</p>
            </motion.div>
          ))}
        </motion.div>
      </div>

      {/* Stats Section */}
      <div className="bg-gradient-to-b from-white to-purple-50 mt-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Trusted by Industry Leaders</h2>
            <p className="text-gray-600 max-w-2xl mx-auto">Join thousands of businesses that rely on Spirit Stocks to manage their inventory with precision and efficiency.</p>
          </motion.div>
          <motion.div 
            initial="initial"
            whileInView="animate"
            viewport={{ once: true }}
            variants={staggerContainer}
            className="grid grid-cols-2 md:grid-cols-4 gap-8 md:gap-12"
          >
            {[
              { value: "99.9%", label: "Accuracy Rate" },
              { value: "50K+", label: "Products Tracked" },
              { value: "1000+", label: "Happy Clients" },
              { value: "24/7", label: "Support" }
            ].map((stat, index) => (
              <motion.div
                key={index}
                variants={fadeInUp}
                whileHover={{ scale: 1.05 }}
                className="text-center p-6 rounded-2xl bg-white shadow-lg"
              >
                <motion.p 
                  initial={{ opacity: 0, scale: 0.5 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: index * 0.1 }}
                  className="text-4xl md:text-5xl font-bold text-purple-600 mb-2"
                >
                  <Counter value={stat.value} />
                </motion.p>
                <p className="text-gray-600">{stat.label}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </div>

      {/* Benefits Section */}
      <div className="bg-purple-50 py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Why Choose Spirit Stocks?</h2>
            <p className="text-gray-600 max-w-2xl mx-auto">Experience the perfect blend of powerful features and ease of use.</p>
          </motion.div>
          <motion.div 
            initial="initial"
            whileInView="animate"
            viewport={{ once: true }}
            variants={staggerContainer}
            className="grid grid-cols-1 md:grid-cols-3 gap-8"
          >
            {[
              { icon: <Zap className="text-yellow-500" size={32} />, title: "Lightning Fast", description: "Real-time updates and instant synchronization across all devices." },
              { icon: <Clock className="text-green-500" size={32} />, title: "Time Saving", description: "Automate routine tasks and focus on growing your business." },
              { icon: <Star className="text-purple-500" size={32} />, title: "Premium Support", description: "Dedicated support team available 24/7 to help you succeed." }
            ].map((benefit, index) => (
              <motion.div
                key={index}
                variants={fadeInUp}
                whileHover={{ y: -8 }}
                className="bg-white p-8 rounded-2xl shadow-lg"
              >
                <motion.div 
                  initial={{ rotate: 0 }}
                  whileHover={{ rotate: 360 }}
                  transition={{ duration: 0.6 }}
                  className="mb-4"
                >
                  {benefit.icon}
                </motion.div>
                <h3 className="text-xl font-semibold mb-3">{benefit.title}</h3>
                <p className="text-gray-600">{benefit.description}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="relative overflow-hidden bg-gradient-to-r from-purple-600 to-indigo-600 rounded-3xl p-8 md:p-12 lg:p-16"
        >
          <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1578575437130-527eed3abbec?auto=format&fit=crop&q=80')] mix-blend-overlay opacity-20 bg-cover bg-center"></div>
          <div className="relative z-10 text-center max-w-3xl mx-auto">
            <motion.h2 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="text-3xl md:text-4xl font-bold text-white mb-6"
            >
              Ready to Transform Your Inventory Management?
            </motion.h2>
            <motion.p 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="text-purple-100 text-lg mb-8"
            >
              Join thousands of businesses that trust Spirit Stocks for their inventory management needs.
            </motion.p>
            <motion.button 
              onClick={onGetStarted}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="group relative inline-flex items-center gap-2 overflow-hidden rounded-xl bg-white px-8 py-4 text-purple-600 transition-all hover:bg-purple-50"
            >
              <span className="relative text-lg font-medium">Start Free Trial Today</span>
              <ArrowRight size={20} className="relative transition-transform group-hover:translate-x-1" />
            </motion.button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}