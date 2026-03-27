import React, { useState, useEffect, useRef, useCallback } from 'react';

interface SliderControlProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  onFocus?: () => void;
  icon?: React.ReactNode;
  unit?: string;
  className?: string;
}

const SliderControl: React.FC<SliderControlProps> = ({
  label,
  value,
  min,
  max,
  step,
  onChange,
  onFocus,
  icon,
  unit,
  className = ""
}) => {
  const [localValue, setLocalValue] = useState(value.toString());
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Drag state
  const isDragging = useRef(false);
  const startY = useRef(0);
  const startValue = useRef(0);

  // Sync with prop value when not being edited by user
  useEffect(() => {
    if (!isFocused && !isDragging.current) {
      // Format display value: remove trailing zeros if decimal, max 3 decimals
      const formatted = Number.isInteger(value) 
        ? value.toString() 
        : parseFloat(value.toFixed(3)).toString();
      setLocalValue(formatted);
    }
  }, [value, isFocused]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setLocalValue(val);

    // Allow typing '-' or '.' or '-.' without parsing yet
    if (val === '' || val === '-' || val === '.' || val === '-.') return;

    const num = parseFloat(val);
    if (!isNaN(num)) {
      onChange(num);
    }
  };

  const handleBlur = () => {
    setIsFocused(false);
    // On blur, revert to valid prop value to ensure consistency
    const formatted = Number.isInteger(value) 
        ? value.toString() 
        : parseFloat(value.toFixed(3)).toString();
    setLocalValue(formatted);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      onChange(parseFloat((value + step).toFixed(3)));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      onChange(parseFloat((value - step).toFixed(3)));
    }
  };

  const handleArrowPointerDown = useCallback((e: React.PointerEvent, direction: 1 | -1) => {
    e.preventDefault();
    isDragging.current = true;
    startY.current = e.clientY;
    startValue.current = value;
    onFocus?.();
    
    document.body.style.cursor = 'ns-resize';
    let hasMoved = false;
    
    const handlePointerMove = (moveEvent: PointerEvent) => {
      if (!isDragging.current) return;
      
      const deltaY = startY.current - moveEvent.clientY;
      if (Math.abs(deltaY) > 2) {
        hasMoved = true;
      }
      
      const currentStep = moveEvent.shiftKey ? step * 10 : step;
      const newValue = startValue.current + (deltaY * currentStep);
      onChange(parseFloat(newValue.toFixed(3)));
    };
    
    const handlePointerUp = (upEvent: PointerEvent) => {
      isDragging.current = false;
      document.body.style.cursor = '';
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      
      if (!hasMoved) {
        const currentStep = upEvent.shiftKey ? step * 10 : step;
        onChange(parseFloat((value + direction * currentStep).toFixed(3)));
      }
    };
    
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
  }, [value, step, onChange, onFocus]);

  return (
    <div className={className}>
      <div className="flex justify-between items-center mb-1">
        <label className="flex items-center text-[10px] text-gray-400">
          {icon && <span className="mr-1.5 opacity-70">{icon}</span>}
          {label}
        </label>
        <div className="flex items-center">
            <div className="relative flex items-center w-20 bg-[#111] border border-gray-700 rounded overflow-hidden focus-within:border-emerald-500 transition-colors pr-3">
              <input
                  ref={inputRef}
                  type="text"
                  value={localValue}
                  onFocus={() => {
                    setIsFocused(true);
                    onFocus?.();
                  }}
                  onBlur={handleBlur}
                  onChange={handleInputChange}
                  onKeyDown={handleKeyDown}
                  className="w-full bg-transparent text-gray-300 text-[10px] pl-2 pr-1 py-0.5 text-right focus:outline-none font-mono"
              />
              <div className="absolute right-0 top-0 bottom-0 flex flex-col w-3 border-l border-gray-700">
                <div 
                  className="flex-1 flex items-center justify-center cursor-ns-resize text-gray-500 hover:text-white hover:bg-gray-600 select-none"
                  onPointerDown={(e) => handleArrowPointerDown(e, 1)}
                >
                  <svg width="6" height="4" viewBox="0 0 6 4" fill="currentColor"><path d="M3 0L6 4H0L3 0Z"/></svg>
                </div>
                <div 
                  className="flex-1 flex items-center justify-center cursor-ns-resize text-gray-500 hover:text-white hover:bg-gray-600 select-none border-t border-gray-700"
                  onPointerDown={(e) => handleArrowPointerDown(e, -1)}
                >
                  <svg width="6" height="4" viewBox="0 0 6 4" fill="currentColor"><path d="M3 4L0 0H6L3 4Z"/></svg>
                </div>
              </div>
            </div>
            {unit && <span className="ml-1 text-[9px] text-gray-600 w-3">{unit}</span>}
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onPointerDown={onFocus}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-emerald-500 block mt-1"
      />
    </div>
  );
};

export default SliderControl;