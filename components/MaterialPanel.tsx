
import React from 'react';
import { Palette, Zap, Sparkles, Droplets, Layers, Box } from 'lucide-react';
import { MeshConfig, MaterialConfig } from '../types';
import SliderControl from './SliderControl';
import CollapsibleSection from './CollapsibleSection';

interface MaterialPanelProps {
  selectedMeshName: string | null;
  currentMeshConfig?: MeshConfig;
  onUpdateMaterial: (material: MaterialConfig) => void;
  onInteractStart: () => void;
}

const MaterialPanel: React.FC<MaterialPanelProps> = ({
  selectedMeshName,
  currentMeshConfig,
  onUpdateMaterial,
  onInteractStart
}) => {
  // Default values if no material config exists yet
  const mat = currentMeshConfig?.material || {
      color: '#ffffff',
      metalness: 0.1,
      roughness: 0.5,
      transmission: 0,
      opacity: 1,
      clearcoat: 0,
      ior: 1.5
  };

  const handleChange = (key: keyof MaterialConfig, value: any) => {
      onUpdateMaterial({ ...mat, [key]: value });
  };

  if (!selectedMeshName) {
      return (
          <div className="flex flex-col items-center justify-center h-full text-gray-500 text-xs bg-[#1c1c1c]">
              <Layers className="w-8 h-8 mb-2 opacity-20" />
              <div className="tracking-tight opacity-50 uppercase text-[10px]">请选择一个模型部件进行编辑</div>
          </div>
      );
  }

  return (
    <div className="flex flex-col h-full bg-[#1c1c1c] text-white">
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        <div className="p-4 border-b border-[#333]">
             <div className="flex items-center mb-1">
                <Layers className="w-3 h-3 mr-2 text-emerald-500" />
                <span className="text-[10px] text-gray-500 uppercase font-bold tracking-wider">当前选中部件</span>
             </div>
             <div className="text-[10px] text-gray-300 font-mono truncate uppercase tracking-wider bg-[#111] p-1.5 rounded border border-gray-800" title={selectedMeshName}>
                 {selectedMeshName}
             </div>
        </div>

        <CollapsibleSection 
          title="基础属性" 
          id="material_base"
          icon={<Palette className="w-3 h-3 text-emerald-500" />}
        >
             <div className="space-y-4">
                 {/* Color */}
                 <div className="flex items-center justify-between">
                    <label className="text-[10px] text-gray-400 flex items-center uppercase tracking-tight">
                        <Palette className="w-3 h-3 mr-1.5 opacity-70" /> 漫反射颜色
                    </label>
                    <div className="flex items-center bg-[#111] border border-gray-700 rounded px-2 py-1">
                        <input 
                            type="color" 
                            value={mat.color}
                            onChange={(e) => {
                                onInteractStart();
                                handleChange('color', e.target.value);
                            }}
                            className="w-4 h-4 bg-transparent border-none cursor-pointer outline-none p-0"
                        />
                        <span className="ml-2 text-[10px] font-mono text-gray-400 uppercase">{mat.color}</span>
                    </div>
                 </div>

                 <SliderControl 
                    label="不透明度 (Opacity)" 
                    value={mat.opacity} min={0} max={1} step={0.01} 
                    onChange={(v) => handleChange('opacity', v)} onFocus={onInteractStart}
                 />
             </div>
        </CollapsibleSection>

        <CollapsibleSection 
          title="物理特性" 
          id="material_physical"
          icon={<Zap className="w-3 h-3 text-yellow-500" />}
        >
             <div className="space-y-4">
                 <SliderControl 
                    label="反射率 (Metalness)" icon={<Zap className="w-3 h-3"/>}
                    value={mat.metalness} min={0} max={1} step={0.01} 
                    onChange={(v) => handleChange('metalness', v)} onFocus={onInteractStart}
                 />

                 <SliderControl 
                    label="粗糙度 (Roughness)" icon={<Sparkles className="w-3 h-3"/>}
                    value={mat.roughness} min={0} max={1} step={0.01} 
                    onChange={(v) => handleChange('roughness', v)} onFocus={onInteractStart}
                 />
             </div>
        </CollapsibleSection>

        <CollapsibleSection 
          title="透射与清漆" 
          id="material_advanced"
          icon={<Droplets className="w-3 h-3 text-blue-400" />}
        >
             <div className="space-y-4">
                 <SliderControl 
                    label="透射度 (Transmission)" icon={<Droplets className="w-3 h-3"/>}
                    value={mat.transmission} min={0} max={1} step={0.01} 
                    onChange={(v) => handleChange('transmission', v)} onFocus={onInteractStart}
                 />

                 {mat.transmission > 0 && (
                     <SliderControl 
                        label="折射率 (IOR)" 
                        value={mat.ior} min={1} max={2.5} step={0.01} 
                        onChange={(v) => handleChange('ior', v)} onFocus={onInteractStart}
                     />
                 )}

                 <SliderControl 
                    label="清漆强度 (Clearcoat)" 
                    value={mat.clearcoat} min={0} max={1} step={0.01} 
                    onChange={(v) => handleChange('clearcoat', v)} onFocus={onInteractStart}
                 />
             </div>
        </CollapsibleSection>
      </div>
    </div>
  );
};

export default MaterialPanel;
