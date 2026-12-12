import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import useToastStore from '../../store/toastStore';

const stylesByType = {
  success: {
    container: 'bg-bosal-deep-green text-bosal-beige border-bosal-bright-green/40',
    iconBg: 'bg-bosal-bright-green/20 text-bosal-bright-green',
    Icon: CheckCircle2,
  },
  error: {
    container: 'bg-white text-bosal-deep-green border-red-200',
    iconBg: 'bg-red-100 text-red-600',
    Icon: AlertCircle,
  },
  warning: {
    container: 'bg-white text-bosal-deep-green border-amber-200',
    iconBg: 'bg-amber-100 text-amber-600',
    Icon: AlertTriangle,
  },
  info: {
    container: 'bg-white text-bosal-deep-green border-bosal-deep-green/15',
    iconBg: 'bg-bosal-beige text-bosal-deep-green',
    Icon: Info,
  },
};

const ToastContainer = () => {
  const { toasts, removeToast } = useToastStore();

  return (
    <div
      aria-live="polite"
      className="fixed top-5 right-5 z-[100] flex flex-col gap-3 w-[calc(100vw-2.5rem)] max-w-sm pointer-events-none"
    >
      <AnimatePresence>
        {toasts.map((item) => {
          const style = stylesByType[item.type] || stylesByType.info;
          const IconComponent = style.Icon;

          return (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, x: 40, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40, scale: 0.95 }}
              transition={{ duration: 0.22 }}
              className={`pointer-events-auto rounded-2xl border shadow-2xl p-4 flex items-start gap-3.5 ${style.container}`}
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${style.iconBg}`}>
                <IconComponent className="w-5 h-5" />
              </div>

              <div className="flex-1 min-w-0">
                {item.title && (
                  <p className="font-bold text-sm leading-snug mb-0.5">{item.title}</p>
                )}
                <p className={`text-sm leading-relaxed ${item.type === 'success' ? 'text-bosal-beige/85' : 'text-bosal-deep-green/75'}`}>
                  {item.message}
                </p>
              </div>

              <button
                onClick={() => removeToast(item.id)}
                aria-label="Close notification"
                className={`p-1 rounded-lg transition-colors shrink-0 ${
                  item.type === 'success'
                    ? 'text-bosal-beige/60 hover:text-bosal-beige hover:bg-white/10'
                    : 'text-gray-400 hover:text-bosal-deep-green hover:bg-gray-100'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};

export default ToastContainer;
