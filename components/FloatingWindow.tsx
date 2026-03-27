import React, { useState, useEffect, useRef } from 'react';
import { X, Minus, GripHorizontal } from 'lucide-react';

interface FloatingWindowProps {
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  onClose?: () => void;
  onFocus: () => void;
  onUpdate: (x: number, y: number, width: number, height: number) => void;
  children: React.ReactNode;
  minWidth?: number;
  minHeight?: number;
  styleOverride?: React.CSSProperties;
  hideHeader?: boolean;
  snapTargets?: { id: string, x: number, y: number, width: number, height: number }[];
}

const FloatingWindow: React.FC<FloatingWindowProps> = ({
  title,
  x,
  y,
  width,
  height,
  zIndex,
  onClose,
  onFocus,
  onUpdate,
  children,
  minWidth = 250,
  minHeight = 200,
  styleOverride,
  hideHeader,
  snapTargets
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const startPos = useRef({ x: 0, y: 0 });
  const startDims = useRef({ x: 0, y: 0, w: 0, h: 0 });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        const dx = e.clientX - startPos.current.x;
        const dy = e.clientY - startPos.current.y;
        
        let newX = startDims.current.x + dx;
        let newY = startDims.current.y + dy;
        
        const SNAP_DISTANCE = 10;
        
        // Snap to screen edges
        if (newY < 48 + SNAP_DISTANCE) newY = 48;
        if (newY + height > window.innerHeight - SNAP_DISTANCE) newY = window.innerHeight - height;
        if (newX < SNAP_DISTANCE) newX = 0;
        if (newX + width > window.innerWidth - SNAP_DISTANCE) newX = window.innerWidth - width;

        // Snap to other windows
        if (snapTargets) {
            for (const target of snapTargets) {
                // Snap X
                if (Math.abs(newX - target.x) < SNAP_DISTANCE) newX = target.x;
                else if (Math.abs(newX - (target.x + target.width)) < SNAP_DISTANCE) newX = target.x + target.width;
                else if (Math.abs((newX + width) - target.x) < SNAP_DISTANCE) newX = target.x - width;
                else if (Math.abs((newX + width) - (target.x + target.width)) < SNAP_DISTANCE) newX = target.x + target.width - width;
                
                // Snap Y
                if (Math.abs(newY - target.y) < SNAP_DISTANCE) newY = target.y;
                else if (Math.abs(newY - (target.y + target.height)) < SNAP_DISTANCE) newY = target.y + target.height;
                else if (Math.abs((newY + height) - target.y) < SNAP_DISTANCE) newY = target.y - height;
                else if (Math.abs((newY + height) - (target.y + target.height)) < SNAP_DISTANCE) newY = target.y + target.height - height;
            }
        }
        
        // Prevent moving above the top bar (48px)
        newY = Math.max(48, newY);
        
        // Prevent moving off-screen horizontally (keep entire window visible)
        newX = Math.max(0, Math.min(newX, window.innerWidth - width));
        
        // Prevent moving off-screen vertically (keep entire window visible)
        newY = Math.min(newY, Math.max(48, window.innerHeight - height));

        onUpdate(newX, newY, width, height);
      }
      if (isResizing) {
        const dx = e.clientX - startPos.current.x;
        const dy = e.clientY - startPos.current.y;
        
        let newW = Math.max(minWidth, startDims.current.w + dx);
        let newH = Math.max(minHeight, startDims.current.h + dy);
        
        const SNAP_DISTANCE = 10;
        
        // Snap to screen edges
        if (x + newW > window.innerWidth - SNAP_DISTANCE) newW = window.innerWidth - x;
        if (y + newH > window.innerHeight - SNAP_DISTANCE) newH = window.innerHeight - y;

        // Snap to other windows
        if (snapTargets) {
            for (const target of snapTargets) {
                // Snap Width
                if (Math.abs((x + newW) - target.x) < SNAP_DISTANCE) newW = target.x - x;
                else if (Math.abs((x + newW) - (target.x + target.width)) < SNAP_DISTANCE) newW = target.x + target.width - x;
                
                // Snap Height
                if (Math.abs((y + newH) - target.y) < SNAP_DISTANCE) newH = target.y - y;
                else if (Math.abs((y + newH) - (target.y + target.height)) < SNAP_DISTANCE) newH = target.y + target.height - y;
            }
        }
        
        // Prevent resizing beyond the right and bottom edges of the screen
        if (x + newW > window.innerWidth) newW = window.innerWidth - x;
        if (y + newH > window.innerHeight) newH = window.innerHeight - y;
        
        onUpdate(x, y, newW, newH);
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      setIsResizing(false);
    };

    if (isDragging || isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, isResizing, x, y, width, height, minWidth, minHeight, onUpdate]);

  const handleHeaderMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    onFocus();
    setIsDragging(true);
    startPos.current = { x: e.clientX, y: e.clientY };
    startDims.current = { x, y, w: width, h: height };
  };

  const handleResizeMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    onFocus();
    setIsResizing(true);
    startPos.current = { x: e.clientX, y: e.clientY };
    startDims.current = { x, y, w: width, h: height };
  };

  return (
    <div
      className={`absolute bg-[#1c1c1c] border border-[#333] shadow-2xl rounded-lg overflow-hidden flex flex-col ${hideHeader ? '!border-none !rounded-none !shadow-none' : ''}`}
      style={styleOverride || {
        left: x,
        top: y,
        width,
        height,
        zIndex,
        boxShadow: '0 10px 30px rgba(0,0,0,0.5)'
      }}
      onMouseDown={onFocus}
    >
      {/* Header */}
      {!hideHeader && (
        <div
          className="h-8 bg-[#252525] border-b border-[#333] flex items-center justify-between px-3 cursor-move select-none"
          onMouseDown={handleHeaderMouseDown}
        >
          <div className="flex items-center text-gray-300 text-xs font-bold tracking-wide">
            <GripHorizontal className="w-3 h-3 mr-2 opacity-50" />
            {title}
          </div>
          <div className="flex items-center gap-2">
            {onClose && (
              <button onClick={(e) => { e.stopPropagation(); onClose(); }} className="text-gray-500 hover:text-white">
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-hidden relative">
        {children}
      </div>

      {/* Resize Handle */}
      {!hideHeader && (
        <div
          className="absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize flex items-center justify-center z-10"
          onMouseDown={handleResizeMouseDown}
        >
          <svg viewBox="0 0 6 6" className="w-2 h-2 fill-gray-500">
            <path d="M6 6L6 0L0 6Z" />
          </svg>
        </div>
      )}
    </div>
  );
};

export default FloatingWindow;