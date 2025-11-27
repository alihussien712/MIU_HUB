// src/components/AnimatedLogo.jsx
import { motion } from 'framer-motion';

export default function AnimatedLogo() {
  return (
    <motion.div
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="flex flex-col items-center"
    >
      <motion.div
        className="text-4xl font-bold text-red-600"
        whileHover={{ scale: 1.05 }}
      >
        MIU HUB
      </motion.div>
      <motion.div 
        className="h-1 w-20 bg-red-500 mt-2"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ delay: 0.3, duration: 0.5 }}
      />
    </motion.div>
  );
}