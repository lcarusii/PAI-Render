
import React from 'react';
import { Camera, Maximize, Ratio, RefreshCcw, Video } from 'lucide-react';
import { CameraConfig, OutputAspectRatio } from '../types';
import SliderControl from './SliderControl';
import CollapsibleSection from './CollapsibleSection';

interface CameraPanelProps {
  cameraConfig: CameraConfig;
  setCameraConfig: (config: CameraConfig) => void;
  onInteractStart: () => void;
}

const CameraPanel: React.FC<CameraPanelProps> = ({
  cameraConfig,
  setCameraConfig,
  onInteractStart
}) => {

  const updateCamera = (key: keyof CameraConfig, value: any) => {
      setCameraConfig({ ...cameraConfig, [key]: value });
  };

  return (
    <div className="flex flex-col h-full bg-[#1c1c1c] text-white">
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        
        {/* Lens Settings */}
        <CollapsibleSection 
          title="镜头属性 (Lens)" 
          id="camera_lens"
          icon={<Video className="w-3 h-3 text-emerald-500" />}
        >
          <div className="space-y-4">
             <SliderControl 
                label="焦距 (Focal Length)" value={cameraConfig.focalLength} min={15} max={150} step={1} 
                onChange={(v) => updateCamera('focalLength', v)} onFocus={onInteractStart} unit="mm"
             />
             
             <div className="flex justify-between items-center py-2 border-b border-gray-900">
                <span className="text-[10px] text-gray-400">移轴偏移 (Shift X)</span>
                <div className="flex items-center gap-2">
                   <input 
                      type="number" 
                      value={cameraConfig.filmOffset ?? 0}
                      step={0.1}
                      onChange={(e) => updateCamera('filmOffset', parseFloat(e.target.value) || 0)}
                      className="w-12 bg-[#111] border border-gray-800 text-[10px] text-gray-300 rounded px-1 text-center font-mono"
                   />
                </div>
             </div>
             
             <button 
                onClick={() => { onInteractStart(); setCameraConfig({ ...cameraConfig, focalLength: 35, filmOffset: 0 }); }}
                className="w-full flex items-center justify-center py-1.5 bg-[#1a1a1a] border border-gray-800 text-[9px] text-gray-500 hover:text-gray-300 rounded transition-colors"
             >
                <RefreshCcw className="w-3 h-3 mr-1.5" /> 重置镜头状态
             </button>
          </div>
        </CollapsibleSection>

        <div className="p-4">
            <div className="p-3 bg-emerald-900/10 border border-emerald-900/30 rounded text-[9px] text-emerald-500/80 leading-relaxed">
                <span className="font-bold">Cinema 4D 操作提示:</span>
                <br/>
                鼠标右键旋转，滚轮缩放，按住 Alt + 鼠标中键平移视图。当前镜头参数直接影响渲染构图。
            </div>
        </div>

      </div>
    </div>
  );
};

export default CameraPanel;

