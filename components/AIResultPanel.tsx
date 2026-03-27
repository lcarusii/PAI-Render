import React, { useState, useRef, useEffect } from 'react';
import { Move, Download, Trash2, Clock, Image as ImageIcon } from 'lucide-react';
import { AIResult } from '../types';

interface AIResultPanelProps {
  history: AIResult[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
}

const AIResultPanel: React.FC<AIResultPanelProps> = ({ history, activeId, onSelect, onDelete }) => {
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [startPos, setStartPos] = useState({ x: 0, y: 0 });
  const viewerRef = useRef<HTMLDivElement>(null);

  const activeResult = history.find(item => item.id === activeId);

  // Reset view when active ID changes
  useEffect(() => {
    if (activeId) {
      setScale(1);
      setPosition({ x: 0, y: 0 });
    }
  }, [activeId]);

  const handleWheel = (e: React.WheelEvent) => {
    if (!activeResult) return;
    const delta = -e.deltaY * 0.001;
    setScale(prev => Math.min(Math.max(0.1, prev + delta), 5));
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!activeResult) return;
    setIsDragging(true);
    setStartPos({ x: e.clientX - position.x, y: e.clientY - position.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging) {
      setPosition({ x: e.clientX - startPos.x, y: e.clientY - startPos.y });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  if (history.length === 0) {
      return (
          <div className="flex flex-col items-center justify-center h-full text-gray-500 bg-[#1c1c1c]">
              <ImageIcon className="w-10 h-10 mb-2 opacity-20" />
              <div className="text-xs">暂无渲染记录</div>
          </div>
      );
  }

  return (
    <div className="flex h-full bg-[#1c1c1c] text-white overflow-hidden">
        {/* Sidebar History */}
        <div className="w-24 bg-[#151515] border-r border-[#333] flex flex-col overflow-y-auto custom-scrollbar shrink-0">
            {history.map((item) => (
                <div 
                    key={item.id}
                    onClick={() => onSelect(item.id)}
                    className={`relative aspect-square cursor-pointer group border-b border-[#252525] ${activeId === item.id ? 'border-l-2 border-l-emerald-500 bg-[#222]' : 'hover:bg-[#1e1e1e]'}`}
                >
                    <img src={item.url} className="w-full h-full object-cover" alt="History" />
                    
                    {/* Delete overlay */}
                    <div className="absolute top-0 right-0 p-1 opacity-0 group-hover:opacity-100 transition-opacity">
                         <button 
                            onClick={(e) => { e.stopPropagation(); onDelete(item.id); }}
                            className="bg-black/50 hover:bg-red-900/80 p-1 rounded text-white"
                            title="删除"
                         >
                             <Trash2 className="w-3 h-3" />
                         </button>
                    </div>

                    {/* Active Indicator */}
                    {activeId === item.id && (
                        <div className="absolute inset-0 border-2 border-emerald-500 pointer-events-none"></div>
                    )}
                </div>
            ))}
        </div>

        {/* Main Viewer Area */}
        <div className="flex-1 flex flex-col h-full overflow-hidden">
            {/* Toolbar */}
            <div className="flex items-center justify-between px-3 py-2 border-b border-[#333] bg-[#252525] shrink-0">
                <div className="flex items-center gap-2 overflow-hidden">
                     <button onClick={() => { setScale(1); setPosition({x:0,y:0}) }} className="p-1.5 text-gray-400 hover:text-white rounded hover:bg-[#333] transition-colors" title="重置视图">
                        <Move className="w-3.5 h-3.5" />
                     </button>
                     <span className="text-[10px] text-gray-500 font-mono">{(scale * 100).toFixed(0)}%</span>
                     {activeResult && (
                         <div className="flex items-center text-[10px] text-gray-500 ml-2 border-l border-gray-700 pl-2 truncate" title={activeResult.prompt}>
                             <Clock className="w-3 h-3 mr-1" />
                             <span className="truncate max-w-[200px]">{new Date(activeResult.timestamp).toLocaleTimeString()}</span>
                         </div>
                     )}
                </div>
                {activeResult && (
                    <div className="flex items-center gap-2">
                        <a href={activeResult.url} download={`ai_render_${activeResult.timestamp}.png`} className="flex items-center gap-1.5 px-2 py-1 text-[10px] bg-emerald-600 hover:bg-emerald-500 text-white rounded transition-colors" title="下载">
                            <Download className="w-3 h-3" /> <span className="hidden sm:inline">下载</span>
                        </a>
                    </div>
                )}
            </div>
            
            {/* Canvas */}
            <div 
                className="flex-1 overflow-hidden relative cursor-move bg-[#0a0a0a] flex items-center justify-center"
                onWheel={handleWheel}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
                ref={viewerRef}
            >
                {activeResult ? (
                    <div 
                        style={{ 
                            transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
                            transition: isDragging ? 'none' : 'transform 0.1s ease-out',
                            transformOrigin: 'center center',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: '100%',
                            height: '100%'
                        }}
                    >
                        <img 
                          src={activeResult.url} 
                          alt="Result" 
                          className="max-w-none shadow-2xl pointer-events-none"
                          style={{
                              maxWidth: '90%',
                              maxHeight: '90%',
                              objectFit: 'contain'
                          }} 
                        />
                    </div>
                ) : (
                    <div className="text-gray-500 text-xs">请选择一张渲染图</div>
                )}
            </div>
        </div>
    </div>
  );
};

export default AIResultPanel;