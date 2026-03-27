import React, { useState } from 'react';
import { RenderConfig } from '../types';
import SliderControl from './SliderControl';
import CollapsibleSection from './CollapsibleSection';
import { Layers, Aperture, Settings, Eye, EyeOff, RotateCcw, Sparkles, Scan, Film } from 'lucide-react';

interface RendererPanelProps {
  config: RenderConfig;
  setConfig: (config: RenderConfig) => void;
  onReset: () => void;
  onInteractStart: () => void; // For History
}

type Tab = 'Kernel' | 'Imager' | 'Post';

const RendererPanel: React.FC<RendererPanelProps> = ({ config, setConfig, onReset, onInteractStart }) => {
  const [activeTab, setActiveTab] = useState<Tab>('Imager');

  const update = (key: keyof RenderConfig, value: any) => {
    setConfig({ ...config, [key]: value });
  };

  return (
    <div className="flex flex-col h-full bg-[#1c1c1c] text-white">
      {/* Enable Toggle & Reset */}
      <div className="p-3 bg-[#252525] border-b border-[#333] flex justify-between items-center">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-gray-300">实时渲染引擎</span>
            <button 
                    onClick={() => { onInteractStart(); update('enablePostProcessing', !config.enablePostProcessing); }}
                    className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono ${config.enablePostProcessing ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/50' : 'bg-gray-800 text-gray-500 border border-gray-700'}`}
                >
                    {config.enablePostProcessing ? 'ON' : 'OFF'}
            </button>
          </div>
          <button 
            onClick={onReset}
            className="p-1.5 text-gray-400 hover:text-white hover:bg-[#333] rounded transition-colors"
            title="重置渲染设置"
          >
             <RotateCcw className="w-3.5 h-3.5" />
          </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[#333] bg-[#222]">
        {[
          { id: 'Kernel', icon: Settings, label: '核心' },
          { id: 'Imager', icon: Aperture, label: '成像' },
          { id: 'Post', icon: Layers, label: '后期' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as Tab)}
            className={`flex-1 flex items-center justify-center py-2 text-[10px] font-medium tracking-wide transition-colors ${
              activeTab === tab.id
                ? 'text-emerald-400 bg-[#1c1c1c] border-t-2 border-emerald-500'
                : 'text-gray-500 hover:text-gray-300 hover:bg-[#2a2a2a]'
            }`}
          >
            <tab.icon className="w-3 h-3 mr-1.5" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        
        {/* === KERNEL (AO & Quality) === */}
        {activeTab === 'Kernel' && (
           <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
             <CollapsibleSection 
               title="环境光遮蔽 (AO)" 
               id="render_ao"
               icon={<Scan className="w-3 h-3 text-emerald-500" />}
               headerRight={
                <button onClick={() => { onInteractStart(); update('ao', !config.ao); }} className="text-gray-400 hover:text-white">
                     {config.ao ? <Eye className="w-3 h-3"/> : <EyeOff className="w-3 h-3"/>}
                </button>
               }
             >
                  {config.ao && (
                    <div className="space-y-3">
                        <SliderControl label="强度 (Intensity)" value={config.aoIntensity} min={0} max={5} step={0.1} onChange={(v) => update('aoIntensity', v)} onFocus={onInteractStart} />
                        <SliderControl label="半径 (Radius)" value={config.aoRadius} min={0.1} max={2} step={0.1} onChange={(v) => update('aoRadius', v)} onFocus={onInteractStart} />
                    </div>
                  )}
             </CollapsibleSection>
           </div>
        )}

        {/* === IMAGER (Color & Tone) === */}
        {activeTab === 'Imager' && (
            <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                <CollapsibleSection 
                  title="相机成像 (Imager)" 
                  id="render_imager"
                  icon={<Aperture className="w-3 h-3 text-emerald-500" />}
                >
                    <div className="space-y-3">
                        <SliderControl label="曝光 (Exposure)" value={config.exposure} min={-2} max={2} step={0.05} onChange={(v) => update('exposure', v)} onFocus={onInteractStart} />
                        <SliderControl label="对比度 (Contrast)" value={config.contrast} min={-1} max={1} step={0.05} onChange={(v) => update('contrast', v)} onFocus={onInteractStart} />
                        <SliderControl label="饱和度 (Saturation)" value={config.saturation} min={-1} max={1} step={0.05} onChange={(v) => update('saturation', v)} onFocus={onInteractStart} />
                        <SliderControl label="亮度 (Brightness)" value={config.brightness} min={-1} max={1} step={0.05} onChange={(v) => update('brightness', v)} onFocus={onInteractStart} />
                        
                        <div className="pt-2 border-t border-[#333] mt-2">
                            <label className="flex items-center justify-between text-[10px] text-gray-400 cursor-pointer">
                               <span>ACES 色调映射 (Tone Mapping)</span>
                               <input 
                                    type="checkbox" 
                                    checked={config.toneMapping} 
                                    onFocus={onInteractStart}
                                    onChange={(e) => { onInteractStart(); update('toneMapping', e.target.checked); }} 
                                    className="accent-emerald-500" 
                                />
                            </label>
                        </div>
                    </div>
                </CollapsibleSection>
            </div>
        )}

        {/* === POST (Bloom, Glare, Effects) === */}
        {activeTab === 'Post' && (
            <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                
                {/* Bloom / Glare */}
                <CollapsibleSection 
                  title="辉光 (Bloom)" 
                  id="render_bloom"
                  icon={<Sparkles className="w-3 h-3 text-yellow-500" />}
                  headerRight={
                    <button onClick={() => { onInteractStart(); update('bloom', !config.bloom); }} className="text-gray-400 hover:text-white">
                         {config.bloom ? <Eye className="w-3 h-3"/> : <EyeOff className="w-3 h-3"/>}
                    </button>
                  }
                >
                     {config.bloom && (
                        <div className="space-y-3">
                            <SliderControl label="强度 (Intensity)" value={config.bloomIntensity} min={0} max={5} step={0.1} onChange={(v) => update('bloomIntensity', v)} onFocus={onInteractStart} />
                            <SliderControl label="阈值 (Threshold)" value={config.bloomThreshold} min={0} max={2} step={0.05} onChange={(v) => update('bloomThreshold', v)} onFocus={onInteractStart} />
                            <SliderControl label="半径 (Radius)" value={config.bloomRadius} min={0} max={1.5} step={0.05} onChange={(v) => update('bloomRadius', v)} onFocus={onInteractStart} />
                        </div>
                     )}
                </CollapsibleSection>

                {/* Vignette */}
                <CollapsibleSection 
                  title="镜头暗角 (Vignette)" 
                  id="render_vignette"
                  icon={<Layers className="w-3 h-3 text-blue-400" />}
                  headerRight={
                    <button onClick={() => { onInteractStart(); update('vignette', !config.vignette); }} className="text-gray-400 hover:text-white">
                         {config.vignette ? <Eye className="w-3 h-3"/> : <EyeOff className="w-3 h-3"/>}
                    </button>
                  }
                >
                    {config.vignette && (
                        <div className="space-y-3">
                            <SliderControl label="深度 (Darkness)" value={config.vignetteDarkness} min={0} max={1} step={0.05} onChange={(v) => update('vignetteDarkness', v)} onFocus={onInteractStart} />
                            <SliderControl label="范围 (Offset)" value={config.vignetteOffset} min={0} max={1} step={0.05} onChange={(v) => update('vignetteOffset', v)} onFocus={onInteractStart} />
                        </div>
                    )}
                </CollapsibleSection>

                {/* Chromatic Aberration */}
                <CollapsibleSection 
                  title="光谱色散 (Spectral)" 
                  id="render_chromatic"
                  icon={<Aperture className="w-3 h-3 text-purple-400" />}
                  headerRight={
                    <button onClick={() => { onInteractStart(); update('chromaticAberration', !config.chromaticAberration); }} className="text-gray-400 hover:text-white">
                         {config.chromaticAberration ? <Eye className="w-3 h-3"/> : <EyeOff className="w-3 h-3"/>}
                    </button>
                  }
                >
                    {config.chromaticAberration && (
                         <div className="space-y-3">
                             <SliderControl label="色散强度 (Dispersion)" value={config.chromaticAberrationOffset} min={0} max={0.05} step={0.001} onChange={(v) => update('chromaticAberrationOffset', v)} onFocus={onInteractStart} />
                         </div>
                    )}
                </CollapsibleSection>

                {/* Noise */}
                <CollapsibleSection 
                  title="胶片颗粒 (Film Grain)" 
                  id="render_noise"
                  icon={<Film className="w-3 h-3 text-gray-500" />}
                  headerRight={
                    <button onClick={() => { onInteractStart(); update('noise', !config.noise); }} className="text-gray-400 hover:text-white">
                         {config.noise ? <Eye className="w-3 h-3"/> : <EyeOff className="w-3 h-3"/>}
                    </button>
                  }
                >
                    {config.noise && (
                        <div className="space-y-3">
                            <SliderControl label="颗粒度 (Amount)" value={config.noiseOpacity} min={0} max={0.5} step={0.01} onChange={(v) => update('noiseOpacity', v)} onFocus={onInteractStart} />
                        </div>
                    )}
                </CollapsibleSection>

            </div>
        )}
      </div>
    </div>
  );
};

export default RendererPanel;