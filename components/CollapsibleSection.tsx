import React, { useState, useEffect } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

interface CollapsibleSectionProps {
  title: string;
  id: string;
  children: React.ReactNode;
  defaultExpanded?: boolean;
  icon?: React.ReactNode;
  headerRight?: React.ReactNode;
}

const CollapsibleSection: React.FC<CollapsibleSectionProps> = ({
  title,
  id,
  children,
  defaultExpanded = true,
  icon,
  headerRight
}) => {
  const [isExpanded, setIsExpanded] = useState(() => {
    if (typeof window === 'undefined') return defaultExpanded;
    const saved = localStorage.getItem(`section_${id}`);
    return saved !== null ? JSON.parse(saved) : defaultExpanded;
  });

  useEffect(() => {
    localStorage.setItem(`section_${id}`, JSON.stringify(isExpanded));
  }, [isExpanded, id]);

  return (
    <section className="border-b border-[#333] last:border-b-0">
      <div 
        className="flex items-center justify-between py-3 px-4 cursor-pointer hover:bg-white/5 transition-colors select-none"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center">
          {isExpanded ? <ChevronDown className="w-3 h-3 text-gray-500 mr-2" /> : <ChevronRight className="w-3 h-3 text-gray-500 mr-2" />}
          {icon && <span className="mr-2">{icon}</span>}
          <h2 className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">{title}</h2>
        </div>
        {headerRight && (
          <div onClick={(e) => e.stopPropagation()}>
            {headerRight}
          </div>
        )}
      </div>
      {isExpanded && (
        <div className="px-4 pb-4 animate-in fade-in slide-in-from-top-1 duration-200">
          {children}
        </div>
      )}
    </section>
  );
};

export default CollapsibleSection;
