// src/components/LogoIntro.jsx
import { motion } from 'framer-motion';
import { useState, useEffect } from 'react';

const LogoIntro = ({ onComplete }) => {
  // Background animation
  const backgroundVariants = {
    hidden: { opacity: 0 },
    visible: { 
      opacity: 1,
      transition: { 
        duration: 0.5,
        onComplete: () => {
          // Start the exit animation after a delay
          setTimeout(() => {
            setExitAnimation(true);
          }, 1500);
        }
      }
    },
    exit: {
      opacity: 0,
      transition: { 
        duration: 0.8,
        ease: [0.4, 0, 0.2, 1],
        onComplete: onComplete
      }
    }
  };

  // Track exit animation state
  const [exitAnimation, setExitAnimation] = useState(false);

  // Trigger exit animation when component mounts
  useEffect(() => {
    // Fallback in case the animation gets stuck
    const timer = setTimeout(() => {
      setExitAnimation(true);
      onComplete?.();
    }, 5000); // 5 second timeout

    return () => clearTimeout(timer);
  }, [onComplete]);

  // Container animation
  const containerVariants = {
    hidden: { 
      scale: 0.8,
      opacity: 0,
      y: 20
    },
    visible: {
      scale: 1,
      opacity: 1,
      y: 0,
      transition: {
        type: "spring",
        damping: 20,
        stiffness: 100,
        delay: 0.2
      }
    }
  };

  // Logo text animation
  const logoTextVariants = {
    hidden: { 
      opacity: 0,
      y: 20
    },
    visible: (i) => ({
      opacity: 1,
      y: 0,
      transition: {
        delay: i * 0.08 + 0.3,
        type: "spring",
        damping: 12,
        stiffness: 100
      }
    }),
    pulse: {
      scale: [1, 1.03, 1],
      textShadow: [
        "0 0 10px rgba(239, 68, 68, 0.4)",
        "0 0 25px rgba(239, 68, 68, 0.7)",
        "0 0 10px rgba(239, 68, 68, 0.4)"
      ],
      transition: {
        duration: 3,
        repeat: Infinity,
        repeatType: "reverse",
        ease: "easeInOut"
      }
    }
  };

  // Decorative elements
  const decorVariants = {
    hidden: { scale: 0, opacity: 0 },
    visible: {
      scale: 1,
      opacity: 0.1,
      transition: {
        delay: 0.8,
        duration: 1,
        ease: [0.4, 0, 0.2, 1]
      }
    }
  };

  // Split text into individual letters
  const text = "MIU HUB";
  const letters = text.split('');

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100"
      variants={backgroundVariants}
      initial="hidden"
      animate={exitAnimation ? "exit" : "visible"}
      onAnimationComplete={(definition) => {
        if (definition === 'exit' && onComplete) {
          onComplete();
        }
      }}
    >
      {/* Decorative circles */}
      <motion.div 
        className="absolute w-64 h-64 rounded-full bg-red-400 mix-blend-multiply filter blur-xl opacity-20"
        variants={decorVariants}
      />
      <motion.div 
        className="absolute w-80 h-80 rounded-full bg-blue-400 mix-blend-multiply filter blur-xl opacity-20"
        variants={decorVariants}
        style={{ 
          left: '60%',
          top: '40%',
          width: '20rem',
          height: '20rem'
        }}
      />
      
      <motion.div
        className="relative z-10 text-center flex flex-col items-center"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {/* MIU Logo */}
        <motion.div 
          className="mb-6 w-64 h-32 relative"
          variants={{
            hidden: { scale: 0.8, opacity: 0 },
            visible: {
              scale: 1,
              opacity: 1,
              transition: {
                duration: 0.5,
                ease: [0.6, 0.05, 0.15, 0.99]
              }
            }
          }}
        >
          <img 
            src="/miu-logo.png" 
            alt="MIU Logo" 
            className="w-full h-full object-contain"
          />
        </motion.div>

        <div className="relative inline-block">
          {letters.map((letter, index) => (
            <motion.span
              key={index}
              className={`inline-block text-5xl font-bold ${
                letter === ' ' ? 'w-4' : ''
              } bg-gradient-to-r from-red-600 to-red-800 bg-clip-text text-transparent`}
              custom={index}
              variants={logoTextVariants}
              initial="hidden"
              animate="visible"
              whileHover={{ y: -5 }}
            >
              {letter}
            </motion.span>
          ))}
          <motion.div 
            className="absolute -bottom-2 left-0 right-0 h-1 bg-gradient-to-r from-red-500 to-red-700 rounded-full"
            variants={{
              hidden: { scaleX: 0 },
              visible: { 
                scaleX: 1,
                transition: {
                  delay: 0.8,
                  duration: 0.8,
                  ease: [0.4, 0, 0.2, 1]
                }
              }
            }}
            initial="hidden"
            animate="visible"
          />
        </div>
        
        <motion.div 
          className="mt-6 text-gray-600 text-sm font-medium tracking-wider"
          variants={{
            hidden: { opacity: 0, y: 10 },
            visible: {
              opacity: 1,
              y: 0,
              transition: {
                delay: 1,
                duration: 0.6
              }
            }
          }}
          initial="hidden"
          animate="visible"
        >
          Connecting Minds, Building Community
        </motion.div>
      </motion.div>
    </motion.div>
  );
};

export default LogoIntro;