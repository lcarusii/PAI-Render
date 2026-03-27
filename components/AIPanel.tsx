
import React, { useState, useRef, useEffect } from 'react';
import { Wand2, X, Plus, Loader2, Ratio, Eye, EyeOff, Server, Settings2, Info, Monitor } from 'lucide-react';
import { AIAspectRatio, AIConfig, AIProvider, AIResolution } from '../types';
import CollapsibleSection from './CollapsibleSection';

interface AIPanelProps {
  onGenerate: (prompt: string, refImages: string[], aspectRatio: AIAspectRatio, resolution: AIResolution, config: AIConfig) => void;
  isRendering: boolean;
  error: string | null;
}

const LOCAL_STORAGE_KEY = 'packviz_ai_config_v1';

const AIPanel: React.FC<AIPanelProps> = ({ 
  onGenerate, 
  isRendering, 
  error, 
}) => {
  // Config State
  const [provider, setProvider] = useState<AIProvider>('volcengine');
  
  // Provider Specific Configs - removed geminiApiKey management
  const [openaiBaseUrl, setOpenaiBaseUrl] = useState("https://api.yyds168.net/v1");
  const [openaiApiKey, setOpenaiApiKey] = useState("");
  const [openaiModel, setOpenaiModel] = useState("gpt-4o");
  
  // Volcengine Configs
  const [volcApiKey, setVolcApiKey] = useState("");
  const [volcEndpointId, setVolcEndpointId] = useState("");
  const [volcBaseUrl, setVolcBaseUrl] = useState("https://ark.cn-beijing.volces.com/api/v3");

  const [prompt, setPrompt] = useState("");
  const [refImages, setRefImages] = useState<string[]>([]);
  const [aspectRatio, setAspectRatio] = useState<AIAspectRatio>('1:1');
  const [resolution, setResolution] = useState<AIResolution>('2k');
  
  const [showKey, setShowKey] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- Persistence ---
  useEffect(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
        try {
            const data = JSON.parse(saved);
            if (data.provider) setProvider(data.provider);
            if (data.openaiBaseUrl) setOpenaiBaseUrl(data.openaiBaseUrl);
            if (data.openaiApiKey) setOpenaiApiKey(data.openaiApiKey);
            if (data.openaiModel) setOpenaiModel(data.openaiModel);
            if (data.volcApiKey) setVolcApiKey(data.volcApiKey);
            if (data.volcEndpointId) setVolcEndpointId(data.volcEndpointId);
            if (data.volcBaseUrl) setVolcBaseUrl(data.volcBaseUrl);
        } catch (e) {
            console.error("Failed to load saved AI config", e);
        }
    }
  }, []);

  useEffect(() => {
      const data = {
          provider,
          openaiBaseUrl,
          openaiApiKey,
          openaiModel,
          volcApiKey,
          volcEndpointId,
          volcBaseUrl
      };
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  }, [provider, openaiBaseUrl, openaiApiKey, openaiModel, volcApiKey, volcEndpointId, volcBaseUrl]);

  // --- File Handling ---
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      const remainingSlots = 10 - refImages.length;
      const filesToProcess = files.slice(0, remainingSlots);

      filesToProcess.forEach((file) => {
        const reader = new FileReader();
        reader.onload = (ev) => {
          if (ev.target?.result) {
            setRefImages(prev => [...prev, ev.target!.result as string]);
          }
        };
        reader.readAsDataURL(file as File);
      });
    }
  };

  const removeImage = (index: number) => {
    setRefImages(prev => prev.filter((_, i) => i !== index));
  };

  const getEstResolution = (ratio: AIAspectRatio, res: AIResolution) => {
      // Rough estimation for display purposes
      let w = 1024, h = 1024;
      let mult = 1;
      if (res === '2k') mult = 1.5; // Approx for Seedream scaling
      if (res === '4k') mult = 2.0;

      switch(ratio) {
          case '1:1': w=1024; h=1024; break;
          case '4:3': w=1024; h=768; break;
          case '16:9': w=1024; h=576; break;
          case '9:16': w=576; h=1024; break;
      }
      
      // If Volcengine, they map 1k/2k/4k to specific pixel counts
      if (provider === 'volcengine') {
          if (res === '1k') return `~1K (${ratio})`;
          if (res === '2k') return `~2K (${ratio})`;
          if (res === '4k') return `~4K (${ratio})`;
      }

      return `${Math.round(w*mult)} x ${Math.round(h*mult)}`;
  };

  const handleGenerateClick = () => {
      const config: AIConfig = {
          provider,
          openaiBaseUrl,
          openaiApiKey: openaiApiKey || undefined,
          openaiModel,
          volcApiKey,
          volcEndpointId,
          volcBaseUrl
      };
      onGenerate(prompt, refImages, aspectRatio, resolution, config);
  };

  return (
    <div className="flex flex-col h-full bg-[#1c1c1c] text-white">
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        
        {/* Provider Selection */}
        <CollapsibleSection 
          title="渲染引擎选择" 
          id="ai_provider"
          icon={<Server className="w-3 h-3 text-emerald-500" />}
        >
            <div className="grid grid-cols-1 gap-2">
                {(['volcengine', 'openai', 'gemini'] as AIProvider[]).map((p) => (
                    <button
                        key={p}
                        onClick={() => setProvider(p)}
                        className={`flex items-center px-3 py-2 text-xs rounded font-medium transition-all border ${
                            provider === p 
                            ? 'bg-[#2a2a2a] text-emerald-400 border-emerald-500 shadow-sm' 
                            : 'bg-[#151515] text-gray-500 border-transparent hover:bg-[#222] hover:text-gray-300'
                        }`}
                    >
                        <div className={`w-2 h-2 rounded-full mr-2 ${provider === p ? 'bg-emerald-500' : 'bg-gray-600'}`} />
                        {p === 'volcengine' && '即梦 Seedream (火山引擎)'}
                        {p === 'openai' && 'OpenAI / 兼容接口'}
                        {p === 'gemini' && 'Google Gemini 2.5'}
                    </button>
                ))}
            </div>
        </CollapsibleSection>

        {/* Configuration Based on Provider */}
        <CollapsibleSection 
          title="引擎配置" 
          id="ai_config"
          icon={<Settings2 className="w-3 h-3 text-emerald-500" />}
          headerRight={
            <button onClick={() => setShowKey(!showKey)} className="text-gray-500 hover:text-white" title={showKey ? "隐藏密钥" : "显示密钥"}>
                {showKey ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
            </button>
          }
        >
             {provider === 'gemini' && (
                 <div className="animate-in fade-in zoom-in-95 duration-200">
                    <div className="flex items-start bg-emerald-900/10 border border-emerald-900/30 p-2 rounded text-[10px] text-emerald-200/70">
                        <Info className="w-3 h-3 mr-1.5 flex-shrink-0 mt-0.5" />
                        <div>
                            Gemini 引擎将自动使用系统提供的 API Key 进行安全连接。
                        </div>
                    </div>
                 </div>
             )}

             {provider === 'openai' && (
                 <div className="space-y-3 animate-in fade-in zoom-in-95 duration-200">
                    <div>
                        <label className="text-[10px] text-gray-400 block mb-1">接口地址 (Base URL)</label>
                        <input 
                            type="text"
                            placeholder="https://api.openai.com/v1"
                            className="w-full bg-[#111] border border-gray-700 rounded p-2 text-xs text-gray-300 focus:border-emerald-500 focus:outline-none font-mono"
                            value={openaiBaseUrl}
                            onChange={(e) => setOpenaiBaseUrl(e.target.value)}
                        />
                    </div>
                    <div>
                        <label className="text-[10px] text-gray-400 block mb-1">API Key</label>
                        <input 
                            type={showKey ? "text" : "password"}
                            placeholder="sk-..."
                            className="w-full bg-[#111] border border-gray-700 rounded p-2 text-xs text-gray-300 focus:border-emerald-500 focus:outline-none font-mono"
                            value={openaiApiKey}
                            onChange={(e) => setOpenaiApiKey(e.target.value)}
                        />
                    </div>
                    <div>
                        <label className="text-[10px] text-gray-400 block mb-1">模型名称 (Model)</label>
                        <input 
                            type="text"
                            placeholder="gpt-4o, claude-3-5-sonnet..."
                            className="w-full bg-[#111] border border-gray-700 rounded p-2 text-xs text-gray-300 focus:border-emerald-500 focus:outline-none font-mono"
                            value={openaiModel}
                            onChange={(e) => setOpenaiModel(e.target.value)}
                        />
                    </div>
                 </div>
             )}

             {provider === 'volcengine' && (
                 <div className="space-y-3 animate-in fade-in zoom-in-95 duration-200">
                     <div className="flex items-start bg-emerald-900/10 border border-emerald-900/30 p-2 rounded text-[10px] text-emerald-200/70 mb-2">
                        <Info className="w-3 h-3 mr-1.5 flex-shrink-0 mt-0.5" />
                        <div>
                            请在火山引擎控制台 (Ark) 获取 API Key 和接入点 ID。
                            <br/>API Key 用于鉴权，接入点 ID 对应您部署的模型 (如 ep-2024...)。
                        </div>
                     </div>
                     <div>
                        <label className="text-[10px] text-gray-400 block mb-1">API Key (Ark)</label>
                        <input 
                            type={showKey ? "text" : "password"}
                            placeholder="输入 Volcengine Ark API Key (Bearer Token)"
                            className="w-full bg-[#111] border border-gray-700 rounded p-2 text-xs text-gray-300 focus:border-emerald-500 focus:outline-none font-mono"
                            value={volcApiKey}
                            onChange={(e) => setVolcApiKey(e.target.value)}
                        />
                     </div>
                     <div>
                        <label className="text-[10px] text-gray-400 block mb-1">接入点 ID (Endpoint ID / Model)</label>
                        <input 
                            type="text"
                            placeholder="例如: ep-20250212000000-xxxxx 或 doubao-seedream-..."
                            className="w-full bg-[#111] border border-gray-700 rounded p-2 text-xs text-gray-300 focus:border-emerald-500 focus:outline-none font-mono"
                            value={volcEndpointId}
                            onChange={(e) => setVolcEndpointId(e.target.value)}
                        />
                    </div>
                    <div>
                        <label className="text-[10px] text-gray-500 block mb-1">接口地址 (通常无需修改)</label>
                        <input 
                            type="text"
                            placeholder="https://ark.cn-beijing.volces.com/api/v3"
                            className="w-full bg-[#111] border border-gray-700 rounded p-2 text-[10px] text-gray-500 focus:border-gray-500 focus:outline-none font-mono"
                            value={volcBaseUrl}
                            onChange={(e) => setVolcBaseUrl(e.target.value)}
                        />
                     </div>
                 </div>
             )}
        </CollapsibleSection>

        {/* Common Inputs */}
        <CollapsibleSection 
          title="渲染提示词 (Prompt)" 
          id="ai_prompt"
          icon={<Wand2 className="w-3 h-3 text-emerald-500" />}
        >
            <textarea 
               placeholder="描述您想要生成的材质、光影、背景氛围 (例如: '未来感银色金属质感，悬浮在深邃太空中，蓝色霓虹侧光，8k分辨率')..."
               className="w-full bg-[#111] border border-gray-700 rounded p-3 text-xs text-gray-300 min-h-[100px] resize-none focus:border-emerald-500 focus:outline-none custom-scrollbar"
               value={prompt}
               onChange={(e) => setPrompt(e.target.value)}
            />
        </CollapsibleSection>

        {/* Output Settings (Ratio & Resolution) */}
        <CollapsibleSection 
          title="输出设置" 
          id="ai_output"
          icon={<Ratio className="w-3 h-3 text-emerald-500" />}
          headerRight={<span className="text-[10px] text-emerald-400 font-mono">{getEstResolution(aspectRatio, resolution)}</span>}
        >
             <div className="grid grid-cols-2 gap-3">
                 {/* Aspect Ratio */}
                 <div className="space-y-1">
                    <label className="text-[10px] text-gray-500">比例</label>
                    <div className="grid grid-cols-2 gap-1">
                        {(['1:1', '4:3', '16:9', '9:16'] as AIAspectRatio[]).map((ratio) => (
                            <button
                                key={ratio}
                                onClick={() => setAspectRatio(ratio)}
                                className={`py-1.5 text-[10px] rounded border ${aspectRatio === ratio ? 'bg-emerald-900/40 border-emerald-500 text-white' : 'bg-[#151515] border-gray-700 text-gray-400 hover:border-gray-500'}`}
                            >
                                {ratio}
                            </button>
                        ))}
                    </div>
                 </div>

                 {/* Resolution */}
                 <div className="space-y-1">
                    <label className="text-[10px] text-gray-500 flex items-center"><Monitor className="w-3 h-3 mr-1" />分辨率</label>
                    <div className="grid grid-cols-3 gap-1">
                        {(['1k', '2k', '4k'] as AIResolution[]).map((res) => (
                            <button
                                key={res}
                                onClick={() => setResolution(res)}
                                className={`py-1.5 text-[10px] rounded border uppercase ${resolution === res ? 'bg-emerald-900/40 border-emerald-500 text-white' : 'bg-[#151515] border-gray-700 text-gray-400 hover:border-gray-500'}`}
                            >
                                {res}
                            </button>
                        ))}
                    </div>
                 </div>
             </div>
        </CollapsibleSection>

        <CollapsibleSection 
          title="风格参考图 (可选)" 
          id="ai_ref"
          icon={<Plus className="w-3 h-3 text-emerald-500" />}
          headerRight={<span className="text-[10px] text-gray-600">{refImages.length}/3</span>}
        >
             <div className="grid grid-cols-4 gap-2">
                {refImages.map((img, idx) => (
                    <div key={idx} className="relative aspect-square rounded overflow-hidden border border-gray-700 group">
                        <img src={img} alt={`ref-${idx}`} className="w-full h-full object-cover" />
                        <button 
                            onClick={() => removeImage(idx)}
                            className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"
                        >
                            <X className="w-4 h-4 text-white" />
                        </button>
                    </div>
                ))}
                {refImages.length < 3 && (
                    <button 
                        onClick={() => fileInputRef.current?.click()}
                        className="aspect-square rounded border border-dashed border-gray-600 bg-[#151515] hover:border-emerald-500 hover:bg-[#222] transition-all flex flex-col items-center justify-center"
                    >
                        <Plus className="w-4 h-4 text-gray-500" />
                        <span className="text-[8px] text-gray-500 mt-1">添加</span>
                    </button>
                )}
             </div>
             <input 
                type="file" 
                multiple 
                ref={fileInputRef} 
                onChange={handleFileChange} 
                accept="image/*" 
                className="hidden" 
             />
        </CollapsibleSection>

        <div className="p-4 space-y-4">
            <button 
                onClick={handleGenerateClick}
                disabled={isRendering}
                className="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-sm font-bold rounded shadow-lg disabled:opacity-50 flex items-center justify-center transition-all"
            >
                {isRendering ? (
                    <>
                        <Loader2 className="w-4 h-4 animate-spin mr-2" />
                        AI 渲染生成中...
                    </>
                ) : (
                    '开始生成渲染图'
                )}
            </button>
            
            {error && (
                <div className="p-3 bg-red-900/30 border border-red-800 rounded text-xs text-red-300 break-words">
                    <span className="font-bold">出错:</span> {error}
                </div>
            )}
        </div>
      </div>
    </div>
  );
};

export default AIPanel;
