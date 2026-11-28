import React from 'react';

const CategoryButton = ({ 
  cat, 
  isActive, 
  onClick, 
  variant = 'sidebar' // 'sidebar' or 'chip'
}) => {
  const Icon = cat.icon;
  
  if (variant === 'chip') {
    return (
      <button
        type="button"
        key={cat.id}
        onClick={() => onClick(cat.id)}
        aria-pressed={isActive}
        className={`whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-medium transition-all flex items-center gap-1.5 ${
          isActive ? cat.chipActiveClasses : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
        }`}
      >
        <Icon size={14} />
        {cat.name}
      </button>
    );
  }
  
  // Sidebar variant (default)
  return (
    <button
      type="button"
      key={cat.id}
      onClick={() => onClick(cat.id)}
      aria-pressed={isActive}
      className={`w-full text-left px-3 py-3 rounded-xl border transition-all duration-200 flex items-center gap-3 ${
        isActive
          ? cat.activeClasses
          : 'border-transparent text-gray-700 hover:border-gray-200 hover:bg-white/70'
      }`}
    >
      <span
        className={`flex items-center justify-center w-10 h-10 rounded-2xl transition-colors ${
          isActive ? cat.iconActiveClasses : 'bg-gray-100 text-gray-500'
        }`}
      >
        <Icon size={18} />
      </span>
      <span className="flex-1">
        <span className="block text-sm font-semibold tracking-tight">{cat.name}</span>
        <span className="block text-xs text-gray-500">{cat.description}</span>
      </span>
      {isActive && (
        <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
      )}
    </button>
  );
};

export default CategoryButton;
