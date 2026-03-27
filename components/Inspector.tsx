
import React from 'react';
import { 
  Move, 
  Rotate3D, 
  Maximize, 
  Camera,
  BoxSelect,
  FlipHorizontal,
  FlipVertical,
  RefreshCcw
} from 'lucide-react';
import { TransformMode, CameraConfig, ObjectTransform } from '../types';
import SliderControl from './SliderControl';

interface InspectorProps {
  cameraConfig: CameraConfig;
  setCameraConfig: (config: CameraConfig) => void;
  transformMode: TransformMode;
  setTransformMode: (mode: TransformMode) => void;
  selectedMeshName: string | null;
  objectTransform?: ObjectTransform | null;
  onObjectTransformChange?: (transform: ObjectTransform) => void;
  onInteractStart: () => void;
}

const Inspector: React.FC<InspectorProps> = ({
  cameraConfig,
  setCameraConfig,
  transformMode,
  setTransformMode,
  selectedMeshName,
  objectTransform,
  onObjectTransformChange,
  onInteractStart
}) => {

  const updateCamera = (key: keyof CameraConfig, value: any) => {
      setCameraConfig({ ...cameraConfig, [key]: value });
  };

  const updateTransform = (type: 'position' | 'rotation' | 'scale', axis: 0 | 1 | 2, value: number) => {
      if (!objectTransform || !onObjectTransformChange) return;
      const newTransform = { ...objectTransform };
      const newArr = [...newTransform[type]] as [number, number, number];
      newArr[axis] = value;
      newTransform[type] = newArr;
      onObjectTransformChange(newTransform);
  };

  const toggleMirror = (axis: 'mirrorX' | 'mirrorY' | 'mirrorZ') => {
      if (!objectTransform || !onObjectTransformChange) return;
      onInteractStart();
      onObjectTransformChange({
          ...objectTransform,
          [axis]: !objectTransform[axis]
      });
  };

  return (
    <div className="flex flex-col h-full bg-[#1c1c1c] text-white">
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        
        {/* Transform Tools */}
        <section className="p-4 border-b border-[#333]">
           <h2 className="text-[10px] uppercase font-bold text-gray-500 mb-3 tracking-wider">变换工具</h2>
           <div className="flex bg-[#1e1e1e] rounded p-1 border border-gray-700">
             {[
               { id: TransformMode.TRANSLATE, icon: Move, label: '移动' },
               { id: TransformMode.ROTATE, icon: Rotate3D, label: '旋转' },
               { id: TransformMode.SCALE, icon: Maximize, label: '缩放' }
             ].map((tool) => (
               <button
                 key={tool.id}
                 onClick={() => setTransformMode(tool.id)}
                 className={`flex-1 flex flex-col items-center py-2 rounded transition-colors ${
                   transformMode === tool.id 
                    ? 'bg-emerald-600 text-white shadow-sm' 
                    : 'text-gray-400 hover:bg-[#2a2a2a] hover:text-gray-200'
                 }`}
                 title={tool.label}
               >
                 <tool.icon className="w-4 h-4 mb-1" />
                 <span className="text-[10px]">{tool.label}</span>
               </button>
             ))}
           </div>
           
           {selectedMeshName ? (
             <div className="mt-4">
               <div className="text-[10px] text-emerald-400 truncate font-mono mb-3 flex items-center bg-emerald-900/10 p-1.5 rounded border border-emerald-900/30">
                 <BoxSelect className="w-3 h-3 mr-1.5 flex-shrink-0" />
                 {selectedMeshName}
               </div>
               
               {/* Object Mirroring Controls */}
               <div className="grid grid-cols-3 gap-2 mb-4">
                   <button 
                        onClick={() => toggleMirror('mirrorX')}
                        className={`flex flex-col items-center justify-center p-2 rounded border text-[9px] transition-all ${objectTransform?.mirrorX ? 'bg-emerald-900/30 border-emerald-500 text-emerald-300' : 'bg-[#1a1a1a] border-gray-700 text-gray-500 hover:border-gray-500'}`}
                        title="左右镜像"
                   >
                        <FlipHorizontal className="w-3.5 h-3.5 mb-1" />
                        镜像 X
                   </button>
                   <button 
                        onClick={() => toggleMirror('mirrorY')}
                        className={`flex flex-col items-center justify-center p-2 rounded border text-[9px] transition-all ${objectTransform?.mirrorY ? 'bg-emerald-900/30 border-emerald-500 text-emerald-300' : 'bg-[#1a1a1a] border-gray-700 text-gray-500 hover:border-gray-500'}`}
                        title="上下镜像"
                   >
                        <FlipVertical className="w-3.5 h-3.5 mb-1" />
                        镜像 Y
                   </button>
                   <button 
                        onClick={() => toggleMirror('mirrorZ')}
                        className={`flex flex-col items-center justify-center p-2 rounded border text-[9px] transition-all ${objectTransform?.mirrorZ ? 'bg-emerald-900/30 border-emerald-500 text-emerald-300' : 'bg-[#1a1a1a] border-gray-700 text-gray-500 hover:border-gray-500'}`}
                        title="前后镜像"
                   >
                        <RefreshCcw className="w-3.5 h-3.5 mb-1 rotate-90" />
                        镜像 Z
                   </button>
               </div>

               {/* Object Transform Inputs */}
               {objectTransform && (
                   <div className="space-y-4 pt-4 border-t border-[#333]">
                       {/* Position */}
                       <div className="space-y-1">
                           <div className="text-[10px] text-gray-500 font-bold mb-1 uppercase tracking-tighter">位置 (Position)</div>
                           <div className="grid grid-cols-1 gap-1">
                               <SliderControl 
                                    label="X" value={objectTransform.position[0]} min={-50} max={50} step={0.1} 
                                    onChange={(v) => updateTransform('position', 0, v)} onFocus={onInteractStart}
                                />
                                <SliderControl 
                                    label="Y" value={objectTransform.position[1]} min={-50} max={50} step={0.1} 
                                    onChange={(v) => updateTransform('position', 1, v)} onFocus={onInteractStart}
                                />
                                <SliderControl 
                                    label="Z" value={objectTransform.position[2]} min={-50} max={50} step={0.1} 
                                    onChange={(v) => updateTransform('position', 2, v)} onFocus={onInteractStart}
                                />
                           </div>
                       </div>
                       
                       {/* Rotation */}
                       <div className="space-y-1">
                           <div className="text-[10px] text-gray-500 font-bold mb-1 uppercase tracking-tighter">旋转 (Rotation °)</div>
                           <div className="grid grid-cols-1 gap-1">
                               <SliderControl 
                                    label="X" value={objectTransform.rotation[0]} min={-360} max={360} step={1} 
                                    onChange={(v) => updateTransform('rotation', 0, v)} onFocus={onInteractStart}
                                />
                                <SliderControl 
                                    label="Y" value={objectTransform.rotation[1]} min={-360} max={360} step={1} 
                                    onChange={(v) => updateTransform('rotation', 1, v)} onFocus={onInteractStart}
                                />
                                <SliderControl 
                                    label="Z" value={objectTransform.rotation[2]} min={-360} max={360} step={1} 
                                    onChange={(v) => updateTransform('rotation', 2, v)} onFocus={onInteractStart}
                                />
                           </div>
                       </div>

                       {/* Scale */}
                       <div className="space-y-1">
                           <div className="text-[10px] text-gray-500 font-bold mb-1 uppercase tracking-tighter">缩放 (Scale)</div>
                           <div className="grid grid-cols-1 gap-1">
                               <SliderControl 
                                    label="X" value={objectTransform.scale[0]} min={0.1} max={50} step={0.1} 
                                    onChange={(v) => updateTransform('scale', 0, v)} onFocus={onInteractStart}
                                />
                                <SliderControl 
                                    label="Y" value={objectTransform.scale[1]} min={0.1} max={50} step={0.1} 
                                    onChange={(v) => updateTransform('scale', 1, v)} onFocus={onInteractStart}
                                />
                                <SliderControl 
                                    label="Z" value={objectTransform.scale[2]} min={0.1} max={50} step={0.1} 
                                    onChange={(v) => updateTransform('scale', 2, v)} onFocus={onInteractStart}
                                />
                           </div>
                       </div>
                   </div>
               )}
             </div>
           ) : (
             <div className="mt-4 p-4 bg-gray-900/30 rounded border border-gray-800 text-[10px] text-gray-600 italic flex items-center justify-center">
               请先在视窗中选择一个模型部件
             </div>
           )}
        </section>

        {/* Camera Lens Settings */}
        <section className="p-4 border-b border-[#333]">
           <div className="flex items-center mb-3">
             <Camera className="w-3 h-3 text-gray-500 mr-2" />
             <h2 className="text-[10px] uppercase font-bold text-gray-500 tracking-wider">镜头控制</h2>
          </div>
          <div className="space-y-3">
             <SliderControl 
                label="焦距 (Zoom)" value={cameraConfig.focalLength} min={15} max={200} step={1} 
                onChange={(v) => updateCamera('focalLength', v)} onFocus={onInteractStart} unit="mm"
             />
             <SliderControl 
                label="移轴 (Shift X)" value={cameraConfig.filmOffset} min={-10} max={10} step={0.1} 
                onChange={(v) => updateCamera('filmOffset', v)} onFocus={onInteractStart}
             />
             <button 
                  className="text-[9px] text-gray-500 mt-1 hover:text-white hover:underline transition-all w-full text-right"
                  onClick={() => { onInteractStart(); updateCamera('filmOffset', 0); }}
                >
                  重置移轴
             </button>
          </div>
        </section>

      </div>
    </div>
  );
};

export default Inspector;
