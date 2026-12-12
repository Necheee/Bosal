import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect } from 'react';
import { Plus, CheckCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import useCartStore from '../../store/cartStore';
import useMenuStore from '../../store/menuStore';

const FeaturedDishes = () => {
  const { featuredDishes, isLoading, fetchMenuData } = useMenuStore();
  const { addToCart } = useCartStore();
  const [showToast, setShowToast] = useState(false);

  useEffect(() => {
    fetchMenuData();
  }, [fetchMenuData]);

  const handleAdd = (dish) => {
    addToCart({ ...dish, image: dish.imageUrl || dish.image, quantity: 1 });
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  return (
    <section className="py-16 lg:py-24 bg-white relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-end mb-12">
          <div>
            <h2 className="text-4xl md:text-5xl font-display font-bold text-bosal-deep-green">
              Signature <br className="md:hidden" /> Plates
            </h2>
          </div>
          <Link to="/menu" className="hidden md:inline-flex items-center text-bosal-bright-green font-medium hover:text-bosal-deep-green transition-colors">
            View full menu &rarr;
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {isLoading && featuredDishes.length === 0
            ? [1, 2, 3].map((n) => (
                <div key={n} className="bg-bosal-beige/30 rounded-2xl overflow-hidden animate-pulse">
                  <div className="h-64 bg-bosal-deep-green/10" />
                  <div className="p-6 space-y-3">
                    <div className="h-6 w-2/3 bg-bosal-deep-green/10 rounded" />
                    <div className="h-4 w-full bg-bosal-deep-green/10 rounded" />
                    <div className="h-11 w-full bg-bosal-deep-green/10 rounded-xl mt-4" />
                  </div>
                </div>
              ))
            : featuredDishes.map((dish, index) => (
                <motion.div
                  key={dish._id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: index * 0.08 }}
                  className="group flex flex-col bg-bosal-beige/30 rounded-2xl border border-bosal-deep-green/5 overflow-hidden hover:shadow-xl hover:shadow-bosal-deep-green/5 transition-all duration-300"
                >
                  <div className="relative h-64 overflow-hidden">
                    <img
                      src={dish.imageUrl || dish.image || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800'}
                      alt={dish.name}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                  </div>

                  <div className="p-6 flex flex-col grow">
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="text-xl font-display font-bold text-bosal-deep-green">{dish.name}</h3>
                      <span className="font-sans font-medium text-bosal-bright-green">₦{dish.price?.toLocaleString()}</span>
                    </div>
                    <p className="text-bosal-deep-green/70 text-sm mb-6 grow leading-relaxed">
                      {dish.description}
                    </p>

                    <button
                      onClick={() => handleAdd(dish)}
                      className="flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-white border border-bosal-deep-green/10 text-bosal-deep-green font-medium hover:bg-bosal-deep-green hover:text-bosal-beige hover:border-transparent transition-all duration-300 focus:outline-none focus:ring-4 focus:ring-bosal-bright-green/50"
                    >
                      <Plus className="w-4 h-4" /> Add to Order
                    </button>
                  </div>
                </motion.div>
              ))}
        </div>

        <div className="mt-10 text-center md:hidden">
          <Link to="/menu" className="inline-flex items-center text-bosal-deep-green font-medium underline decoration-bosal-bright-green underline-offset-4">
            View full menu
          </Link>
        </div>
      </div>

      {/* Success Toast Notification */}
      <AnimatePresence>
        {showToast && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.9 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-bosal-deep-green text-bosal-beige px-6 py-4 rounded-full shadow-2xl flex items-center gap-3"
          >
            <CheckCircle className="w-6 h-6 text-bosal-bright-green" />
            <span className="font-medium whitespace-nowrap">Added to your cart successfully!</span>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};

export default FeaturedDishes;
