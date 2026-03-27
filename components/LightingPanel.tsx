import React, { useRef } from 'react';
import { 
  Sun, 
  ImageIcon,
  Eye,
  EyeOff,
  Lightbulb,
  Palette,
  Orbit,
  CloudSun,
  Grid as GridIcon,
  ExternalLink
} from 'lucide-react';
import { LightingConfig } from '../types';
import SliderControl from './SliderControl';
import CollapsibleSection from './CollapsibleSection';
import * as THREE from 'three';

interface LightingPanelProps {
  lighting: LightingConfig;
  setLighting: (config: LightingConfig | ((prev: LightingConfig) => LightingConfig)) => void;
  onHdrUpload: (file: File) => void;
  onInteractStart: () => void;
}

const LightingPanel: React.FC<LightingPanelProps> = ({
  lighting,
  setLighting,
  onHdrUpload,
  onInteractStart
}) => {
  const hdrInputRef = useRef<HTMLInputElement>(null);

  const updateLighting = (key: keyof LightingConfig, value: any) => {
    console.log('updateLighting', key, value);
    setLighting((prev: LightingConfig) => ({ ...prev, [key]: value }));
  };
  
  const updateLightPosition = (lightType: 'directional' | 'fill', axis: 0 | 1 | 2, value: number) => {
      setLighting((prev: LightingConfig) => {
          const key = `${lightType}Position` as keyof LightingConfig;
          const currentPos = [...prev[key] as [number, number, number]];
          currentPos[axis] = value;
          return { ...prev, [key]: currentPos };
      });
  };

  const getSpherical = (pos: [number, number, number]) => {
      const vec = new THREE.Vector3(pos[0], pos[1], pos[2]);
      const spherical = new THREE.Spherical().setFromVector3(vec);
      return {
          radius: spherical.radius,
          phi: THREE.MathUtils.radToDeg(spherical.phi),
          theta: THREE.MathUtils.radToDeg(spherical.theta)
      };
  };

  const updateLightSpherical = (lightType: 'directional' | 'fill', param: 'radius' | 'phi' | 'theta', value: number) => {
      setLighting((prev: LightingConfig) => {
          const key = `${lightType}Position` as keyof LightingConfig;
          const currentPos = prev[key] as [number, number, number];
          
          const { radius, phi, theta } = getSpherical(currentPos);
          
          const newSpherical = new THREE.Spherical(
              param === 'radius' ? value : radius,
              THREE.MathUtils.degToRad(param === 'phi' ? value : phi),
              THREE.MathUtils.degToRad(param === 'theta' ? value : theta)
          );

          newSpherical.phi = Math.max(0.01, Math.min(Math.PI - 0.01, newSpherical.phi));

          const newVec = new THREE.Vector3().setFromSpherical(newSpherical);
          return { ...prev, [key]: [newVec.x, newVec.y, newVec.z] };
      });
  };

  const handleHdrChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files[0]) {
          onHdrUpload(e.target.files[0]);
      }
  };

  const mainLightSpherical = getSpherical(lighting.directionalPosition);
  const fillLightSpherical = getSpherical(lighting.fillPosition);

  return (
    <div className="flex flex-col h-full bg-[#1c1c1c] text-white">
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        
        {/* Global Environment */}
        <CollapsibleSection 
          title="环境与背景" 
          id="lighting_env"
          icon={<Sun className="w-3 h-3 text-emerald-500" />}
          headerRight={
            <div className="flex items-center gap-3">
              <a 
                href="https://polyhaven.com/hdris" 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-[9px] text-gray-500 hover:text-emerald-400 flex items-center transition-colors"
                title="下载免费 HDR 素材"
              >
                <ExternalLink className="w-2.5 h-2.5 mr-1" /> Poly Haven
              </a>
              <button 
                onClick={() => hdrInputRef.current?.click()} 
                className="text-[10px] text-emerald-500 hover:text-emerald-400 flex items-center transition-colors"
              >
                <ImageIcon className="w-3 h-3 mr-1" /> 上传 HDR
              </button>
            </div>
          }
        >
            <input type="file" ref={hdrInputRef} onChange={handleHdrChange} accept=".hdr,.exr,.jpg,.jpeg,.png" className="hidden" />
            
            <div className="space-y-3 mb-4">
                <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-400">背景颜色</span>
                    <div className="flex items-center bg-[#111] border border-gray-700 rounded px-1.5 py-0.5">
                        <input 
                            type="color" 
                            value={lighting.backgroundColor}
                            onChange={(e) => {
                                onInteractStart();
                                updateLighting('backgroundColor', e.target.value);
                            }}
                            className="w-4 h-4 bg-transparent border-none cursor-pointer outline-none p-0"
                        />
                    </div>
                </div>
                <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-400">启用环境光</span>
                    <button 
                        onClick={() => {
                            onInteractStart();
                            updateLighting('envEnabled', !lighting.envEnabled);
                        }}
                        className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] ${lighting.envEnabled ? 'bg-emerald-500/20 text-emerald-400' : 'bg-gray-800 text-gray-500'}`}
                    >
                        {lighting.envEnabled ? 'ON' : 'OFF'}
                    </button>
                </div>
            </div>

            {lighting.envEnabled && (
                <div className="space-y-4 animate-in fade-in slide-in-from-top-1 duration-200 border-t border-[#333] pt-4">
                    <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-400">显示环境背景</span>
                        <button 
                            onClick={() => {
                                onInteractStart();
                                updateLighting('backgroundVisible', !lighting.backgroundVisible);
                            }}
                            className={`p-1 rounded ${lighting.backgroundVisible ? 'text-emerald-500 bg-emerald-900/20' : 'text-gray-500 bg-[#1a1a1a]'}`}
                            title={lighting.backgroundVisible ? "正在显示环境图作为背景" : "正在显示自定义颜色作为背景"}
                        >
                            {lighting.backgroundVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                        </button>
                    </div>
                    <div>
                        <select 
                            value={lighting.environmentPreset}
                            onFocus={onInteractStart}
                            onChange={(e) => updateLighting('environmentPreset', e.target.value)}
                            disabled={!!lighting.environmentUrl}
                            className="w-full bg-[#1e1e1e] border border-gray-700 text-gray-300 text-xs rounded p-2 focus:outline-none focus:border-emerald-500 disabled:opacity-50"
                        >
                            <option value="studio">摄影棚 (Studio)</option>
                            <option value="rim_light">产品轮廓光 (Rim Light)</option>
                            <option value="top_light">产品顶光 (Top Light)</option>
                            <option value="park">春天的草原 (Spring)</option>
                            <option value="city">城市 (City)</option>
                            <option value="sunset">日落 (Sunset)</option>
                            <option value="forest">森林 (Forest)</option>
                            <option value="warehouse">仓库 (Warehouse)</option>
                        </select>
                    </div>

                    <SliderControl 
                        label="强度" value={lighting.ambientIntensity} min={0} max={20} step={0.1} 
                        onChange={(v) => updateLighting('ambientIntensity', v)} onFocus={onInteractStart}
                    />
                    <SliderControl 
                        label="旋转" value={lighting.environmentRotation} min={0} max={360} step={1} 
                        onChange={(v) => updateLighting('environmentRotation', v)} onFocus={onInteractStart} unit="°"
                    />
                    <SliderControl 
                        label="背景模糊" value={lighting.backgroundBlur} min={0} max={1} step={0.05} 
                        onChange={(v) => updateLighting('backgroundBlur', v)} onFocus={onInteractStart}
                    />
                </div>
            )}
        </CollapsibleSection>

        {/* Helpers & Shadow Settings */}
        <CollapsibleSection 
          title="视窗助手与阴影" 
          id="lighting_shadows"
          icon={<CloudSun className="w-3 h-3 text-gray-500" />}
        >
             <div className="space-y-3">
                 {/* Grid Toggle */}
                 <div className="flex items-center justify-between px-1 mb-2">
                     <span className="text-xs text-gray-400 flex items-center">
                        <GridIcon className="w-3 h-3 mr-1.5 opacity-60" /> 地面网格
                     </span>
                     <button 
                        onClick={() => {
                            onInteractStart();
                            updateLighting('gridVisible', !lighting.gridVisible);
                        }}
                        className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] ${lighting.gridVisible ? 'bg-emerald-500/20 text-emerald-400' : 'bg-gray-800 text-gray-500'}`}
                     >
                        {lighting.gridVisible ? '显示' : '隐藏'}
                     </button>
                 </div>

                 <div className="space-y-1 pt-2 border-t border-[#252525]">
                     <div className="text-[10px] text-gray-400 font-bold">主光投影 (Soft Shadows)</div>
                     <SliderControl 
                        label="虚化 (Blur/Size)" value={lighting.directionalShadowBlur} min={0} max={20} step={0.5} 
                        onChange={(v) => updateLighting('directionalShadowBlur', v)} onFocus={onInteractStart}
                    />
                 </div>

                 <div className="space-y-1 pt-2 border-t border-[#252525]">
                     <div className="text-[10px] text-gray-400 font-bold">地面投影 (Contact Shadows)</div>
                     <SliderControl 
                        label="密度 (Opacity)" value={lighting.groundShadowOpacity} min={0} max={1} step={0.05} 
                        onChange={(v) => updateLighting('groundShadowOpacity', v)} onFocus={onInteractStart}
                    />
                    <SliderControl 
                        label="虚化 (Blur)" value={lighting.groundShadowBlur} min={0} max={5} step={0.1} 
                        onChange={(v) => updateLighting('groundShadowBlur', v)} onFocus={onInteractStart}
                    />
                 </div>
             </div>
        </CollapsibleSection>
        
        <CollapsibleSection 
          title="主光 (Main Light)" 
          id="lighting_main"
          icon={<Lightbulb className="w-3 h-3 text-yellow-500" />}
          headerRight={
            <div className="flex items-center bg-[#111] border border-gray-700 rounded px-1.5 py-0.5">
                <Palette className="w-2.5 h-2.5 text-gray-500 mr-1.5" />
                <input 
                    type="color" 
                    value={lighting.directionalColor}
                    onChange={(e) => {
                        onInteractStart();
                        updateLighting('directionalColor', e.target.value);
                    }}
                    className="w-4 h-4 bg-transparent border-none cursor-pointer outline-none p-0"
                />
            </div>
          }
        >
             <div className="space-y-2">
                <SliderControl 
                    label="强度" value={lighting.directionalIntensity} min={0} max={100} step={0.1} 
                    onChange={(v) => updateLighting('directionalIntensity', v)} onFocus={onInteractStart}
                />
                
                {/* Orbit / Rotation Controls */}
                 <div className="space-y-1 pt-2 pb-2 border-b border-[#252525] mb-2">
                    <div className="text-[9px] text-gray-500 mb-1 flex items-center"><Orbit className="w-3 h-3 mr-1"/> 角度 (Rotation)</div>
                    <SliderControl label="水平" value={mainLightSpherical.theta} min={-180} max={180} step={1} onChange={(v) => updateLightSpherical('directional', 'theta', v)} onFocus={onInteractStart} unit="°" />
                    <SliderControl label="垂直" value={mainLightSpherical.phi} min={0} max={180} step={1} onChange={(v) => updateLightSpherical('directional', 'phi', v)} onFocus={onInteractStart} unit="°" />
                    <SliderControl label="距离" value={mainLightSpherical.radius} min={1} max={100} step={0.5} onChange={(v) => updateLightSpherical('directional', 'radius', v)} onFocus={onInteractStart} />
                </div>

                {/* Position XYZ */}
                <div className="space-y-1">
                    <div className="text-[9px] text-gray-600 mb-1">坐标 (XYZ)</div>
                    <div className="grid grid-cols-1 gap-1">
                        <SliderControl label="X" value={lighting.directionalPosition[0]} min={-100} max={100} step={0.5} onChange={(v) => updateLightPosition('directional', 0, v)} onFocus={onInteractStart} />
                        <SliderControl label="Y" value={lighting.directionalPosition[1]} min={-100} max={100} step={0.5} onChange={(v) => updateLightPosition('directional', 1, v)} onFocus={onInteractStart} />
                        <SliderControl label="Z" value={lighting.directionalPosition[2]} min={-100} max={100} step={0.5} onChange={(v) => updateLightPosition('directional', 2, v)} onFocus={onInteractStart} />
                    </div>
                </div>
             </div>
        </CollapsibleSection>

        <CollapsibleSection 
          title="补光 (Fill Light)" 
          id="lighting_fill"
          icon={<Lightbulb className="w-3 h-3 text-blue-400" />}
          headerRight={
            <div className="flex items-center bg-[#111] border border-gray-700 rounded px-1.5 py-0.5">
                <Palette className="w-2.5 h-2.5 text-gray-500 mr-1.5" />
                <input 
                    type="color" 
                    value={lighting.fillColor}
                    onChange={(e) => {
                        onInteractStart();
                        updateLighting('fillColor', e.target.value);
                    }}
                    className="w-4 h-4 bg-transparent border-none cursor-pointer outline-none p-0"
                />
            </div>
          }
        >
             <div className="space-y-2">
                <SliderControl 
                    label="强度" value={lighting.fillIntensity} min={0} max={100} step={0.1} 
                    onChange={(v) => updateLighting('fillIntensity', v)} onFocus={onInteractStart}
                />

                 {/* Orbit / Rotation Controls */}
                 <div className="space-y-1 pt-2 pb-2 border-b border-[#252525] mb-2">
                    <div className="text-[9px] text-gray-500 mb-1 flex items-center"><Orbit className="w-3 h-3 mr-1"/> 角度 (Rotation)</div>
                    <SliderControl label="水平" value={fillLightSpherical.theta} min={-180} max={180} step={1} onChange={(v) => updateLightSpherical('fill', 'theta', v)} onFocus={onInteractStart} unit="°" />
                    <SliderControl label="垂直" value={fillLightSpherical.phi} min={0} max={180} step={1} onChange={(v) => updateLightSpherical('fill', 'phi', v)} onFocus={onInteractStart} unit="°" />
                    <SliderControl label="距离" value={fillLightSpherical.radius} min={1} max={100} step={0.5} onChange={(v) => updateLightSpherical('fill', 'radius', v)} onFocus={onInteractStart} />
                </div>

                {/* Position XYZ */}
                <div className="space-y-1">
                    <div className="text-[9px] text-gray-600 mb-1">坐标 (XYZ)</div>
                    <div className="grid grid-cols-1 gap-1">
                        <SliderControl label="X" value={lighting.fillPosition[0]} min={-100} max={100} step={0.5} onChange={(v) => updateLightPosition('fill', 0, v)} onFocus={onInteractStart} />
                        <SliderControl label="Y" value={lighting.fillPosition[1]} min={-100} max={100} step={0.5} onChange={(v) => updateLightPosition('fill', 1, v)} onFocus={onInteractStart} />
                        <SliderControl label="Z" value={lighting.fillPosition[2]} min={-100} max={100} step={0.5} onChange={(v) => updateLightPosition('fill', 2, v)} onFocus={onInteractStart} />
                    </div>
                </div>
             </div>
        </CollapsibleSection>
      </div>
    </div>
  );
};

export default LightingPanel;