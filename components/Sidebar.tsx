
import React, { useRef, useState } from 'react';
import { Upload, Box, Image as ImageIcon, Trash2, ChevronRight, Layers, Move, RotateCw, Maximize, Repeat, FlipVertical, FlipHorizontal, Eye, EyeOff, RefreshCcw, GripHorizontal, Scaling, BoxSelect, Rotate3D, Loader2, FolderPlus, Folder, ChevronDown, Plus } from 'lucide-react';
import { ModelData, SceneMesh, TextureTransform, MeshConfig, ObjectTransform, TransformMode, GroupData } from '../types';
import SliderControl from './SliderControl';
import CollapsibleSection from './CollapsibleSection';
import * as THREE from 'three';

interface SidebarProps {
  onModelUpload: (file: File) => void;
  onTextureUpload: (file: File) => void;
  models: Record<string, ModelData>;
  groups: Record<string, GroupData>;
  currentConfig?: MeshConfig;
  onClearModel: (id: string) => void;
  meshList: Record<string, SceneMesh[]>;
  selectedMeshName: string | null;
  onSelectMesh: (name: string | null) => void;
  selectedObjectId: string | null;
  onSelectObject: (id: string | null) => void;
  onUpdateTransform: (transform: TextureTransform) => void;
  onTransformStart: () => void;
  onRemoveTexture: (meshName: string) => void;
  onToggleVisibility: (meshName: string) => void;
  onResetMesh: (meshName: string) => void;
  meshConfigs: Record<string, MeshConfig>;
  onObjectTransformChange: (id: string, transform: ObjectTransform) => void;
  isModelLoading?: boolean;
  onCreateGroup: () => void;
  onDeleteGroup: (id: string) => void;
  onSetModelGroup: (modelId: string, groupId?: string) => void;
  onUpdateGroup: (id: string, updates: Partial<GroupData>) => void;
}

const Sidebar: React.FC<SidebarProps> = ({ 
  onModelUpload, 
  onTextureUpload, 
  models, 
  groups,
  currentConfig,
  onClearModel,
  meshList,
  selectedMeshName,
  onSelectMesh,
  selectedObjectId,
  onSelectObject,
  onUpdateTransform,
  onTransformStart,
  onRemoveTexture,
  onToggleVisibility,
  onResetMesh,
  meshConfigs,
  onObjectTransformChange,
  isModelLoading,
  onCreateGroup,
  onDeleteGroup,
  onSetModelGroup,
  onUpdateGroup
}) => {
  const modelInputRef = useRef<HTMLInputElement>(null);
  const textureInputRef = useRef<HTMLInputElement>(null);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [expandedModels, setExpandedModels] = useState<Record<string, boolean>>({});

  const handleModelChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onModelUpload(e.target.files[0]);
    }
  };

  const handleTextureChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onTextureUpload(e.target.files[0]);
    }
  };

  const updateTextureTransform = (key: keyof TextureTransform, value: any) => {
      if (!currentConfig) return;
      onUpdateTransform({ ...currentConfig.transform, [key]: value });
  };

  const objectTransform = selectedMeshName 
      ? meshConfigs[selectedMeshName]?.objectTransform 
      : (selectedObjectId ? (models[selectedObjectId]?.transform || groups[selectedObjectId]?.transform) : null);

  const updateObjectTransform = (type: 'position' | 'rotation' | 'scale', axis: 0 | 1 | 2, value: number) => {
      const targetId = selectedMeshName || selectedObjectId;
      if (!targetId || !objectTransform) return;
      const newTransform = { ...objectTransform };
      const newArr = [...newTransform[type]] as [number, number, number];
      newArr[axis] = value;
      newTransform[type] = newArr;
      onObjectTransformChange(targetId, newTransform);
  };

  const toggleMirror = (axis: 'mirrorX' | 'mirrorY' | 'mirrorZ') => {
      const targetId = selectedMeshName || selectedObjectId;
      if (!targetId || !objectTransform) return;
      onTransformStart();
      onObjectTransformChange(targetId, {
          ...objectTransform,
          [axis]: !objectTransform[axis]
      });
  };

  const toggleGroupExpand = (id: string) => {
      setExpandedGroups(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleModelExpand = (id: string) => {
      setExpandedModels(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const renderModelItem = (model: ModelData) => {
      const isExpanded = expandedModels[model.id];
      const isSelected = selectedObjectId === model.id;
      const meshes = meshList[model.id] || [];

      return (
          <div key={model.id} className="space-y-0.5">
              <div 
                onClick={() => onSelectObject(model.id)}
                className={`group flex items-center justify-between px-2 py-1.5 rounded cursor-pointer transition-colors ${isSelected ? 'bg-emerald-600/20 border border-emerald-500/50' : 'hover:bg-[#2a2a2a] border border-transparent'}`}
              >
                  <div className="flex items-center flex-1 overflow-hidden">
                      <button 
                        onClick={(e) => { e.stopPropagation(); toggleModelExpand(model.id); }}
                        className="p-0.5 hover:bg-white/10 rounded mr-1"
                      >
                          {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                      </button>
                      <Box className={`w-3.5 h-3.5 mr-2 ${isSelected ? 'text-emerald-400' : 'text-gray-400'}`} />
                      <span className={`text-xs truncate ${isSelected ? 'text-emerald-100 font-medium' : 'text-gray-300'}`}>{model.filename}</span>
                  </div>
                  <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={(e) => { e.stopPropagation(); onClearModel(model.id); }}
                        className="p-1 text-gray-500 hover:text-red-400"
                        title="删除模型"
                      >
                          <Trash2 className="w-3 h-3" />
                      </button>
                  </div>
              </div>
              {isExpanded && (
                  <div className="ml-6 space-y-0.5 border-l border-gray-800 pl-2 py-1">
                      {isModelLoading && meshes.length === 0 && <div className="text-[10px] text-gray-600 italic">加载中...</div>}
                      {meshes.map(mesh => {
                          const configKey = `${model.id}:${mesh.name}`;
                          const config = meshConfigs[configKey];
                          const isVisible = config ? config.visible : true;
                          const isMeshSelected = selectedMeshName === configKey;

                          return (
                              <div 
                                key={mesh.id}
                                onClick={() => onSelectMesh(configKey)}
                                className={`flex items-center justify-between px-2 py-1 rounded cursor-pointer transition-colors ${isMeshSelected ? 'bg-emerald-600 text-white' : 'hover:bg-[#2a2a2a] text-gray-400'}`}
                              >
                                  <div className="flex items-center flex-1 overflow-hidden">
                                      <Layers className="w-3 h-3 mr-2 opacity-50" />
                                      <span className={`text-[10px] truncate ${!isVisible && 'opacity-30 line-through'}`}>{mesh.name}</span>
                                  </div>
                                  <button 
                                    onClick={(e) => { e.stopPropagation(); onToggleVisibility(configKey); }}
                                    className="p-1 hover:text-white"
                                  >
                                      {isVisible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                                  </button>
                              </div>
                          );
                      })}
                  </div>
              )}
          </div>
      );
  };

  return (
    <div className="flex flex-col h-full bg-[#1c1c1c] text-white">
      <div className="flex-1 overflow-y-auto custom-scrollbar">
            
            {/* Scene Objects Section */}
            <CollapsibleSection 
              title="场景对象 (Scene Objects)" 
              id="sidebar_objects"
              icon={<Layers className="w-3 h-3 text-emerald-500" />}
              headerRight={
                <div className="flex items-center gap-1">
                    <button 
                        onClick={onCreateGroup}
                        className="p-1 bg-[#2a2a2a] hover:bg-[#333] rounded text-gray-400 hover:text-emerald-400 transition-colors"
                        title="新建分组"
                    >
                        <FolderPlus className="w-3 h-3" />
                    </button>
                    <button 
                        onClick={() => modelInputRef.current?.click()}
                        className="p-1 bg-[#2a2a2a] hover:bg-[#333] rounded text-gray-400 hover:text-emerald-400 transition-colors"
                        title="导入模型"
                    >
                        <Plus className="w-3 h-3" />
                    </button>
                    <input type="file" ref={modelInputRef} onChange={handleModelChange} accept=".obj,.glb,.gltf" className="hidden" />
                </div>
              }
            >
                <div className="space-y-1">
                    {/* Render Groups */}
                    {Object.values(groups).map(group => {
                        const isExpanded = expandedGroups[group.id];
                        const isSelected = selectedObjectId === group.id;
                        const groupModels = Object.values(models).filter(m => m.groupId === group.id);

                        return (
                            <div key={group.id} className="space-y-0.5">
                                <div 
                                    onClick={() => onSelectObject(group.id)}
                                    className={`group flex items-center justify-between px-2 py-1.5 rounded cursor-pointer transition-colors ${isSelected ? 'bg-emerald-600/30 border border-emerald-500/50' : 'hover:bg-[#2a2a2a] border border-transparent'}`}
                                >
                                    <div className="flex items-center flex-1 overflow-hidden">
                                        <button 
                                            onClick={(e) => { e.stopPropagation(); toggleGroupExpand(group.id); }}
                                            className="p-0.5 hover:bg-white/10 rounded mr-1"
                                        >
                                            {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                                        </button>
                                        <Folder className={`w-3.5 h-3.5 mr-2 ${isSelected ? 'text-emerald-400' : 'text-gray-400'}`} />
                                        <input 
                                            value={group.name}
                                            onChange={(e) => onUpdateGroup(group.id, { name: e.target.value })}
                                            onClick={(e) => e.stopPropagation()}
                                            className="bg-transparent border-none focus:ring-0 text-xs text-gray-300 w-full p-0"
                                        />
                                    </div>
                                    <button 
                                        onClick={(e) => { e.stopPropagation(); onDeleteGroup(group.id); }}
                                        className="p-1 text-gray-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
                                    >
                                        <Trash2 className="w-3 h-3" />
                                    </button>
                                </div>
                                {isExpanded && (
                                    <div className="ml-4 space-y-0.5 border-l border-gray-800 pl-2 py-1">
                                        {groupModels.length === 0 && <div className="text-[10px] text-gray-600 italic p-1">空分组 (拖入模型)</div>}
                                        {groupModels.map(renderModelItem)}
                                    </div>
                                )}
                            </div>
                        );
                    })}

                    {/* Render Ungrouped Models */}
                    {Object.values(models).filter(m => !m.groupId).map(renderModelItem)}

                    {Object.keys(models).length === 0 && Object.keys(groups).length === 0 && (
                        <div className="text-center py-8 bg-[#1a1a1a] rounded border border-dashed border-gray-800">
                            <Box className="w-8 h-8 text-gray-700 mx-auto mb-2" />
                            <p className="text-[10px] text-gray-600">暂无场景对象，请导入模型</p>
                        </div>
                    )}
                </div>
            </CollapsibleSection>

            {/* Object Transform Section */}
            {(selectedObjectId || selectedMeshName) && objectTransform && (
                <CollapsibleSection 
                  title={selectedMeshName ? '部件变换 (Mesh Transform)' : '对象变换 (Transform)'} 
                  id="sidebar_transform"
                  icon={<BoxSelect className="w-3 h-3 text-emerald-500" />}
                >
                    <div className="space-y-4">
                        {/* Mirror Controls */}
                        <div className="grid grid-cols-3 gap-2">
                           <button 
                                onClick={() => toggleMirror('mirrorX')}
                                className={`flex flex-col items-center justify-center p-2 rounded border text-[9px] transition-all ${objectTransform.mirrorX ? 'bg-emerald-900/30 border-emerald-500 text-emerald-300' : 'bg-[#151515] border-gray-800 text-gray-600 hover:border-gray-600'}`}
                                title="左右镜像"
                           >
                                <FlipHorizontal className="w-3 h-3 mb-1" />
                                镜像 X
                           </button>
                           <button 
                                onClick={() => toggleMirror('mirrorY')}
                                className={`flex flex-col items-center justify-center p-2 rounded border text-[9px] transition-all ${objectTransform.mirrorY ? 'bg-emerald-900/30 border-emerald-500 text-emerald-300' : 'bg-[#151515] border-gray-800 text-gray-600 hover:border-gray-600'}`}
                                title="上下镜像"
                           >
                                <FlipVertical className="w-3 h-3 mb-1" />
                                镜像 Y
                           </button>
                           <button 
                                onClick={() => toggleMirror('mirrorZ')}
                                className={`flex flex-col items-center justify-center p-2 rounded border text-[9px] transition-all ${objectTransform.mirrorZ ? 'bg-emerald-900/30 border-emerald-500 text-emerald-300' : 'bg-[#151515] border-gray-800 text-gray-600 hover:border-gray-600'}`}
                                title="前后镜像"
                           >
                                <RefreshCcw className="w-3 h-3 mb-1 rotate-90" />
                                镜像 Z
                           </button>
                        </div>

                        {/* Group Assignment */}
                        {selectedObjectId && models[selectedObjectId] && (
                            <div className="pt-2 border-t border-gray-800">
                                <label className="text-[9px] text-gray-500 uppercase mb-1 block">所属分组</label>
                                <select 
                                    value={models[selectedObjectId].groupId || ''}
                                    onChange={(e) => onSetModelGroup(selectedObjectId, e.target.value || undefined)}
                                    className="w-full bg-[#111] border border-gray-800 rounded text-[10px] px-2 py-1 text-gray-300 focus:border-emerald-500 focus:outline-none"
                                >
                                    <option value="">(无分组)</option>
                                    {Object.values(groups).map(g => (
                                        <option key={g.id} value={g.id}>{g.name}</option>
                                    ))}
                                </select>
                            </div>
                        )}

                        {/* Coordinates */}
                        <div className="space-y-3 pt-1">
                             <div className="space-y-1">
                                <SliderControl label="位置 X" value={objectTransform.position[0]} min={-10} max={10} step={0.1} onChange={(v) => updateObjectTransform('position', 0, v)} onFocus={onTransformStart} />
                                <SliderControl label="位置 Y" value={objectTransform.position[1]} min={-10} max={10} step={0.1} onChange={(v) => updateObjectTransform('position', 1, v)} onFocus={onTransformStart} />
                                <SliderControl label="位置 Z" value={objectTransform.position[2]} min={-10} max={10} step={0.1} onChange={(v) => updateObjectTransform('position', 2, v)} onFocus={onTransformStart} />
                             </div>
                             <div className="space-y-1 pt-2 border-t border-gray-800">
                                <SliderControl label="旋转 X" value={objectTransform.rotation[0]} min={-180} max={180} step={1} onChange={(v) => updateObjectTransform('rotation', 0, v)} onFocus={onTransformStart} unit="°" />
                                <SliderControl label="旋转 Y" value={objectTransform.rotation[1]} min={-180} max={180} step={1} onChange={(v) => updateObjectTransform('rotation', 1, v)} onFocus={onTransformStart} unit="°" />
                                <SliderControl label="旋转 Z" value={objectTransform.rotation[2]} min={-180} max={180} step={1} onChange={(v) => updateObjectTransform('rotation', 2, v)} onFocus={onTransformStart} unit="°" />
                             </div>
                             <div className="space-y-1 pt-2 border-t border-gray-800">
                                <SliderControl label="缩放 X" value={objectTransform.scale[0]} min={0} max={5} step={0.01} onChange={(v) => updateObjectTransform('scale', 0, v)} onFocus={onTransformStart} />
                                <SliderControl label="缩放 Y" value={objectTransform.scale[1]} min={0} max={5} step={0.01} onChange={(v) => updateObjectTransform('scale', 1, v)} onFocus={onTransformStart} />
                                <SliderControl label="缩放 Z" value={objectTransform.scale[2]} min={0} max={5} step={0.01} onChange={(v) => updateObjectTransform('scale', 2, v)} onFocus={onTransformStart} />
                             </div>
                        </div>
                    </div>
                </CollapsibleSection>
            )}

            {/* Texture Section */}
            <CollapsibleSection 
              title="贴图变换 (Texture)" 
              id="sidebar_texture"
              icon={<ImageIcon className="w-3 h-3 text-emerald-500" />}
            >
                <div className="space-y-3">
                    <div className="flex gap-2">
                        <button 
                            onClick={() => textureInputRef.current?.click()}
                            className={`flex-1 h-16 border border-dashed rounded transition-all flex flex-col items-center justify-center group ${
                                selectedMeshName ? 'border-gray-600 bg-[#1e1e1e] hover:border-emerald-500 hover:bg-[#2a2a2a] cursor-pointer' : 'border-gray-700 bg-[#151515] opacity-50 cursor-not-allowed'
                            }`}
                            disabled={!selectedMeshName}
                        >
                            <ImageIcon className="w-4 h-4 text-gray-500 group-hover:text-emerald-500 mb-1 transition-colors" />
                            <span className="text-[10px] text-gray-400">
                                {selectedMeshName ? (currentConfig?.textureUrl ? '替换当前贴图' : '上传贴图') : '请先选择模型部件'}
                            </span>
                        </button>
                        <input 
                            type="file" 
                            ref={textureInputRef} 
                            onChange={handleTextureChange} 
                            accept="image/*" 
                            className="hidden" 
                        />
                    </div>

                    {currentConfig && currentConfig.textureName && (
                    <div className="space-y-4">
                        <div className="flex items-center text-[10px] text-emerald-400 pb-2 border-b border-gray-800 font-mono">
                            <ImageIcon className="w-3 h-3 mr-2" />
                            <span className="truncate">{currentConfig.textureName}</span>
                        </div>

                        <div className="space-y-3">
                            <div>
                                <div className="flex items-center text-[10px] text-gray-600 mb-2 uppercase tracking-tighter">
                                    <Move className="w-3 h-3 mr-1" /> 平移 (U/V Offset)
                                </div>
                                <div className="space-y-2">
                                    <SliderControl 
                                        label="U (X)" value={currentConfig.transform.offsetX} min={-2} max={2} step={0.01} 
                                        onChange={(v) => updateTextureTransform('offsetX', v)} onFocus={onTransformStart}
                                    />
                                    <SliderControl 
                                        label="V (Y)" value={currentConfig.transform.offsetY} min={-2} max={2} step={0.01} 
                                        onChange={(v) => updateTextureTransform('offsetY', v)} onFocus={onTransformStart}
                                    />
                                </div>
                            </div>

                            <SliderControl 
                                label="旋转 (Rotation)" icon={<RotateCw className="w-3 h-3"/>}
                                value={currentConfig.transform.rotation} min={0} max={360} step={1} 
                                onChange={(v) => updateTextureTransform('rotation', v)} onFocus={onTransformStart}
                                unit="°"
                            />

                            <div>
                                <div className="flex items-center text-[10px] text-gray-600 mb-2 uppercase tracking-tighter">
                                    <Maximize className="w-3 h-3 mr-1" /> 缩放 (UV Repeat)
                                </div>
                                <div className="space-y-2">
                                    <SliderControl 
                                        label="X" value={currentConfig.transform.repeatX} min={0.1} max={10} step={0.1} 
                                        onChange={(v) => updateTextureTransform('repeatX', v)} onFocus={onTransformStart}
                                    />
                                    <SliderControl 
                                        label="Y" value={currentConfig.transform.repeatY} min={0.1} max={10} step={0.1} 
                                        onChange={(v) => updateTextureTransform('repeatY', v)} onFocus={onTransformStart}
                                    />
                                </div>
                            </div>

                             <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-800 mt-2">
                                 <button 
                                    onClick={() => {
                                        onTransformStart();
                                        updateTextureTransform('flipX', !currentConfig.transform.flipX);
                                    }}
                                    className={`flex items-center justify-center py-1.5 rounded text-[10px] border ${currentConfig.transform.flipX ? 'bg-emerald-900/30 border-emerald-500 text-emerald-200' : 'bg-[#151515] border-gray-800 text-gray-500'}`}
                                 >
                                     <FlipHorizontal className="w-3 h-3 mr-1" /> 水平翻转
                                 </button>

                                 <button 
                                    onClick={() => {
                                        onTransformStart();
                                        updateTextureTransform('flipY', !currentConfig.transform.flipY);
                                    }}
                                    className={`flex items-center justify-center py-1.5 rounded text-[10px] border ${currentConfig.transform.flipY ? 'bg-emerald-900/30 border-emerald-500 text-emerald-200' : 'bg-[#151515] border-gray-800 text-gray-500'}`}
                                 >
                                     <FlipVertical className="w-3 h-3 mr-1" /> 垂直翻转
                                 </button>
                                 
                                 <button 
                                    onClick={() => {
                                        onTransformStart();
                                        onUpdateTransform({
                                            offsetX: 0, offsetY: 0, rotation: 0, repeatX: 1, repeatY: 1, 
                                            flipX: false, flipY: true,
                                            wrapS: 1000, wrapT: 1000
                                        });
                                    }}
                                    className="col-span-2 flex items-center justify-center py-1.5 rounded text-[10px] bg-[#151515] border border-gray-800 text-gray-500 hover:bg-[#222]"
                                 >
                                     <RefreshCcw className="w-3 h-3 mr-1" /> 重置贴图变换
                                 </button>
                             </div>
                        </div>
                    </div>
                    )}
                </div>
            </CollapsibleSection>
      </div>
    </div>
  );
};

export default Sidebar;
