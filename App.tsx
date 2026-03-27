
import React, { useState, useRef, useCallback, useEffect } from 'react';
import Scene from './components/Scene';
import Sidebar from './components/Sidebar';
import CameraPanel from './components/CameraPanel';
import LightingPanel from './components/LightingPanel';
import AIPanel from './components/AIPanel';
import RendererPanel from './components/RendererPanel';
import AIResultPanel from './components/AIResultPanel';
import MaterialPanel from './components/MaterialPanel';
import FloatingWindow from './components/FloatingWindow';
import LoadingOverlay from './components/LoadingOverlay';
import { LightingConfig, ModelData, TransformMode, SceneMesh, TextureTransform, MeshConfig, CameraConfig, WindowState, AIAspectRatio, RenderConfig, CameraState, AIConfig, AIResolution, ObjectTransform, ProjectFile, MaterialConfig, AIResult, OutputAspectRatio, GroupData, CameraView } from './types';
import { generateAIRender } from './services/geminiService';
import { Undo2, Redo2, Box, Sliders, Wand2, MonitorPlay, Image as ImageIcon, Save, FolderOpen, Download, Sun, Layers, Camera as CameraIcon, Video, Monitor, Maximize, LayoutDashboard, Move, RotateCw } from 'lucide-react';
import * as THREE from 'three';

// Initial states
const INITIAL_TRANSFORM: TextureTransform = {
  offsetX: 0, offsetY: 0, rotation: 0, repeatX: 1, repeatY: 1,
  flipX: false, flipY: true, 
  wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping
};

const INITIAL_LIGHTING: LightingConfig = {
  ambientIntensity: 0.5,
  gridVisible: false, 
  envEnabled: false, 
  environmentUrl: null,
  environmentPreset: 'studio',
  environmentRotation: 0,
  backgroundVisible: true,
  backgroundBlur: 0,
  directionalIntensity: 1.5,
  directionalPosition: [5, 10, 5],
  directionalColor: '#ffffff',
  directionalShadowBlur: 5,
  fillIntensity: 0.5,
  fillPosition: [-5, 5, 5],
  fillColor: '#ffffff',
  groundShadowOpacity: 0.6,
  groundShadowBlur: 2,
  cameraLightIntensity: 0.5,
  backgroundColor: '#1c1c1c'
};

const INITIAL_CAMERA: CameraConfig = {
    focalLength: 35,
    filmOffset: 0
};

const INITIAL_RENDER: RenderConfig = {
    enablePostProcessing: false,
    ao: true,
    aoIntensity: 1.2,
    aoRadius: 0.5,
    exposure: 0,
    contrast: 0.1,
    saturation: 0,
    brightness: 0,
    toneMapping: true,
    bloom: true,
    bloomIntensity: 0.5,
    bloomThreshold: 0.9,
    bloomRadius: 0.8,
    chromaticAberration: false,
    chromaticAberrationOffset: 0.002,
    noise: true,
    noiseOpacity: 0.05,
    vignette: false,
    vignetteOffset: 0.5,
    vignetteDarkness: 0.5
};

const INITIAL_OBJECT_TRANSFORM: ObjectTransform = {
  position: [0, 0, 0],
  rotation: [0, 0, 0],
  scale: [1, 1, 1],
  mirrorX: false,
  mirrorY: false,
  mirrorZ: false,
  visible: true
};

interface HistoryState {
  meshConfigs: Record<string, MeshConfig>;
  lighting: LightingConfig;
  camera: CameraConfig;
  renderConfig: RenderConfig;
  models: Record<string, ModelData>;
  groups: Record<string, GroupData>;
}

const blobToBase64 = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

const base64ToBlob = async (base64: string): Promise<Blob> => {
    const res = await fetch(base64);
    return await res.blob();
};

function App() {
  const [models, setModels] = useState<Record<string, ModelData>>({});
  const [groups, setGroups] = useState<Record<string, GroupData>>({});
  const [isModelLoading, setIsModelLoading] = useState(false);
  const [meshList, setMeshList] = useState<Record<string, SceneMesh[]>>({});
  const [selectedMeshName, setSelectedMeshName] = useState<string | null>(null); // Format: "modelId:meshName"
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null); // modelId or groupId
  const [transformMode, setTransformMode] = useState<TransformMode>(TransformMode.ROTATE);

  const [meshConfigs, setMeshConfigs] = useState<Record<string, MeshConfig>>({});
  const [lighting, setLighting] = useState<LightingConfig>(INITIAL_LIGHTING);
  const [cameraConfig, setCameraConfig] = useState<CameraConfig>(INITIAL_CAMERA);
  const [renderConfig, setRenderConfig] = useState<RenderConfig>(INITIAL_RENDER);

  const cameraStateRef = useRef<CameraState | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.Camera | null>(null);
  const [loadedCameraState, setLoadedCameraState] = useState<CameraState | null>(null);

  const [past, setPast] = useState<HistoryState[]>([]);
  const [future, setFuture] = useState<HistoryState[]>([]);

  const [isAIRendering, setIsAIRendering] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("");
  
  const [aiHistory, setAiHistory] = useState<AIResult[]>([]);
  const [activeResultId, setActiveResultId] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [frameKey, setFrameKey] = useState(0);
  const [cameraView, setCameraView] = useState<{ type: CameraView, timestamp: number } | null>(null);
  
  const glRef = useRef<THREE.WebGLRenderer | null>(null);
  const composerRef = useRef<any>(null);
  const projectInputRef = useRef<HTMLInputElement>(null);
  const viewportHeaderRef = useRef<HTMLDivElement>(null);

  const WINDOWS_STORAGE_KEY = 'packviz_windows_layout_v1';

  const [windows, setWindows] = useState<WindowState[]>(() => {
      const defaultWindows = [
          { id: 'viewport', title: '场景', isOpen: true, x: 360, y: 80, width: Math.max(400, window.innerWidth - 720), height: Math.max(300, window.innerHeight - 100), zIndex: 5 },
          { id: 'sidebar', title: '对象与管理', isOpen: true, x: 20, y: 80, width: 320, height: 750, zIndex: 10 },
          { id: 'material', title: '材质编辑', isOpen: true, x: window.innerWidth - 340, y: 80, width: 300, height: 500, zIndex: 11 },
          { id: 'camera', title: '镜头控制', isOpen: false, x: window.innerWidth - 340, y: 600, width: 300, height: 400, zIndex: 10 },
          { id: 'renderer', title: '渲染器控制', isOpen: false, x: 340, y: 80, width: 300, height: 500, zIndex: 11 },
          { id: 'lighting', title: '灯光与环境', isOpen: false, x: window.innerWidth - 680, y: 80, width: 320, height: 500, zIndex: 10 },
          { id: 'aipanel', title: 'AI 渲染', isOpen: false, x: window.innerWidth / 2 - 200, y: 100, width: 400, height: 600, zIndex: 10 },
          { id: 'airesult', title: 'AI渲染视窗', isOpen: false, x: window.innerWidth / 2 - 250, y: 150, width: 600, height: 500, zIndex: 12 },
      ];

      const saved = localStorage.getItem(WINDOWS_STORAGE_KEY);
      if (saved) {
          try {
              const parsed = JSON.parse(saved);
              return defaultWindows.map(def => {
                  const savedWin = parsed.find((w: any) => w.id === def.id);
                  if (savedWin) {
                      // Ensure window is not completely off-screen
                      const x = Math.min(Math.max(0, savedWin.x), window.innerWidth - 50);
                      const y = Math.min(Math.max(48, savedWin.y), window.innerHeight - 50);
                      return { ...def, ...savedWin, x, y };
                  }
                  return def;
              });
          } catch (e) {
              return defaultWindows;
          }
      }
      return defaultWindows;
  });

  useEffect(() => {
      localStorage.setItem(WINDOWS_STORAGE_KEY, JSON.stringify(windows));
  }, [windows]);

  const updateWindow = (id: string, updates: Partial<WindowState>) => {
      setWindows(prev => prev.map(w => w.id === id ? { ...w, ...updates } : w));
  };

  const focusWindow = (id: string) => {
      setWindows(prev => {
          const maxZ = Math.max(...prev.map(w => w.zIndex));
          // If already at top, don't increment unnecessarily but ensure it's the highest
          const currentWin = prev.find(w => w.id === id);
          if (currentWin && currentWin.zIndex === maxZ && prev.filter(w => w.zIndex === maxZ).length === 1) {
              return prev;
          }
          return prev.map(w => w.id === id ? { ...w, zIndex: maxZ + 1 } : w);
      });
  };

  const toggleWindow = (id: string) => {
      setWindows(prev => {
          const maxZ = Math.max(...prev.map(w => w.zIndex));
          return prev.map(w => {
              if (w.id === id) {
                  const newState = !w.isOpen;
                  return { ...w, isOpen: newState, zIndex: newState ? maxZ + 1 : w.zIndex };
              }
              return w;
          });
      });
  };

  const handleNavClick = (id: string) => {
      setWindows(prev => {
          const maxZ = Math.max(...prev.map(w => w.zIndex));
          const targetWin = prev.find(w => w.id === id);
          if (!targetWin) return prev;

          let newX = targetWin.x;
          let newY = targetWin.y;
          
          // Ensure window is within viewport bounds
          if (newX + targetWin.width > window.innerWidth) {
              newX = Math.max(0, window.innerWidth - targetWin.width - 20);
          }
          if (newY + targetWin.height > window.innerHeight) {
              newY = Math.max(48, window.innerHeight - targetWin.height - 20);
          }
          if (newX < 0) newX = 20;
          if (newY < 48) newY = 80;

          // If it's closed, open it, bring to front, and clamp to screen
          if (!targetWin.isOpen) {
              return prev.map(w => w.id === id ? { ...w, isOpen: true, zIndex: maxZ + 1, x: newX, y: newY } : w);
          }

          // If it's open but not top-most, bring to front and clamp
          const isTopMost = targetWin.zIndex === maxZ && prev.filter(w => w.zIndex === maxZ).length === 1;
          if (!isTopMost) {
              return prev.map(w => w.id === id ? { ...w, zIndex: maxZ + 1, x: newX, y: newY } : w);
          }

          // If it's open and top-most, close it
          return prev.map(w => w.id === id ? { ...w, isOpen: false } : w);
      });
  };

  const handleAutoArrange = () => {
      setWindows(prev => {
          const maxZ = Math.max(...prev.map(w => w.zIndex));
          const screenW = window.innerWidth;
          const screenH = window.innerHeight;
          const padding = 8;
          const topOffset = 56;
          
          return prev.map(w => {
              let newX = w.x;
              let newY = w.y;
              let newW = w.width;
              let newH = w.height;
              
              switch (w.id) {
                  case 'sidebar':
                      newX = padding;
                      newY = topOffset;
                      newW = 320;
                      newH = screenH - topOffset - padding;
                      break;
                  case 'viewport':
                      newX = 320 + padding * 2;
                      newY = topOffset;
                      newW = Math.max(400, screenW - 320 - 600 - padding * 4);
                      newH = screenH - topOffset - padding;
                      break;
                  case 'material':
                      newX = screenW - 300 - padding;
                      newY = topOffset;
                      newW = 300;
                      newH = 400;
                      break;
                  case 'camera':
                      newX = screenW - 300 - padding;
                      newY = topOffset + 400 + padding;
                      newW = 300;
                      newH = Math.max(200, screenH - topOffset - 400 - padding * 2);
                      break;
                  case 'lighting':
                      newX = screenW - 600 - padding * 2;
                      newY = topOffset;
                      newW = 300;
                      newH = 400;
                      break;
                  case 'renderer':
                      newX = screenW - 600 - padding * 2;
                      newY = topOffset + 400 + padding;
                      newW = 300;
                      newH = Math.max(200, screenH - topOffset - 400 - padding * 2);
                      break;
                  case 'aipanel':
                      newX = screenW / 2 - 200;
                      newY = topOffset + 40;
                      newW = 400;
                      newH = Math.min(600, screenH - topOffset - 80);
                      break;
                  case 'airesult':
                      newX = screenW / 2 - 300;
                      newY = topOffset + 80;
                      newW = 600;
                      newH = Math.min(500, screenH - topOffset - 120);
                      break;
              }
              
              // Clamp to screen
              if (newX + newW > screenW) newX = Math.max(0, screenW - newW - padding);
              if (newY + newH > screenH) newY = Math.max(48, screenH - newH - padding);
              if (newX < 0) newX = padding;
              if (newY < 48) newY = topOffset;

              return { ...w, x: newX, y: newY, width: newW, height: newH, isOpen: true, zIndex: maxZ + 1 };
          });
      });
  };

  const [sceneKey, setSceneKey] = useState(0);

  const recordHistory = useCallback(() => {
    const currentState: HistoryState = {
      meshConfigs: { ...meshConfigs },
      lighting: { ...lighting },
      camera: { ...cameraConfig },
      renderConfig: { ...renderConfig },
      models: { ...models },
      groups: { ...groups }
    };
    setPast(prev => {
        const next = [...prev, currentState];
        if (next.length > 30) return next.slice(next.length - 30);
        return next;
    });
    setFuture([]);
  }, [meshConfigs, lighting, cameraConfig, renderConfig, models, groups]);

  const undo = () => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    const newPast = past.slice(0, past.length - 1);
    const current: HistoryState = { 
        meshConfigs, lighting, camera: cameraConfig, renderConfig, 
        models, groups 
    };
    setFuture(prev => {
        const next = [current, ...prev];
        if (next.length > 30) return next.slice(0, 30);
        return next;
    });
    setMeshConfigs(previous.meshConfigs);
    setLighting(previous.lighting);
    setCameraConfig(previous.camera);
    setRenderConfig(previous.renderConfig);
    setModels(previous.models);
    setGroups(previous.groups);
    setPast(newPast);
  };

  const redo = () => {
    if (future.length === 0) return;
    const next = future[0];
    const newFuture = future.slice(1);
    const current: HistoryState = { 
        meshConfigs, lighting, camera: cameraConfig, renderConfig,
        models, groups
    };
    setPast(prev => {
        const nextPast = [...prev, current];
        if (nextPast.length > 30) return nextPast.slice(nextPast.length - 30);
        return nextPast;
    });
    setMeshConfigs(next.meshConfigs);
    setLighting(next.lighting);
    setCameraConfig(next.camera);
    setRenderConfig(next.renderConfig);
    setModels(next.models);
    setGroups(next.groups);
    setFuture(newFuture);
  };

  const onInteractStart = () => {
      recordHistory();
  };

  const renderHighResBlob = async (targetWidth: number, targetHeight: number): Promise<{ blob: Blob; width: number; height: number }> => {
      if (!glRef.current || !sceneRef.current || !cameraRef.current) {
          throw new Error('场景未初始化，无法截图。');
      }

      const gl = glRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current as THREE.PerspectiveCamera;

      // Save original state to restore later
      const originalSize = new THREE.Vector2();
      gl.getSize(originalSize);
      const originalPixelRatio = gl.getPixelRatio();
      const originalRenderTarget = gl.getRenderTarget();
      const originalScissorTest = gl.getScissorTest();
      const originalViewport = new THREE.Vector4();
      gl.getViewport(originalViewport);
      const originalScissor = new THREE.Vector4();
      gl.getScissor(originalScissor);
      const originalAutoClear = gl.autoClear;

      const originalAspect = camera.aspect;
      const originalFov = camera.fov;
      let originalComposerPixelRatio = 1;
      const originalBackground = scene.background;
      const originalClearColor = new THREE.Color();
      gl.getClearColor(originalClearColor);
      const originalClearAlpha = gl.getClearAlpha();

      try {
          gl.autoClear = true;
          gl.setPixelRatio(1);
          gl.setSize(targetWidth, targetHeight, false);

          // Verify actual size (browser/GPU might cap it further)
          const actualWidth = gl.domElement.width;
          const actualHeight = gl.domElement.height;
          const actualAspect = actualWidth / actualHeight;

          gl.setRenderTarget(null);
          gl.setViewport(0, 0, actualWidth, actualHeight);
          gl.setScissor(0, 0, actualWidth, actualHeight);
          gl.setScissorTest(false);

          const filmHeight = 24;
          camera.aspect = actualAspect;
          camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(filmHeight / (2 * cameraConfig.focalLength)));
          camera.updateProjectionMatrix();

          scene.background = null;
          gl.setClearColor(0x000000, 0);
          gl.clear();

          // Reuse the same high-quality pipeline as export.
          if (composerRef.current && renderConfig.enablePostProcessing) {
              const composer = composerRef.current;

              originalComposerPixelRatio = composer.getPixelRatio ? composer.getPixelRatio() : 1;
              if (composer.setPixelRatio) composer.setPixelRatio(1);
              composer.setSize(actualWidth, actualHeight);

              if (composer.renderTarget1) gl.setRenderTarget(composer.renderTarget1);
              gl.clear();
              if (composer.renderTarget2) gl.setRenderTarget(composer.renderTarget2);
              gl.clear();
              gl.setRenderTarget(null);

              composer.render(0.016);
              composer.render(0.016);
              composer.render(0.016);
          } else {
              gl.render(scene, camera);
          }

          const blob = await new Promise<Blob | null>(resolve => gl.domElement.toBlob(resolve, 'image/png'));
          if (!blob || blob.size < 100) {
              throw new Error('浏览器无法生成截图，请稍后重试。');
          }

          return { blob, width: actualWidth, height: actualHeight };
      } finally {
          scene.background = originalBackground;
          gl.setClearColor(originalClearColor, originalClearAlpha);

          if (composerRef.current && renderConfig.enablePostProcessing) {
              const composer = composerRef.current;
              if (composer.setPixelRatio) composer.setPixelRatio(originalComposerPixelRatio);
              composer.setSize(originalSize.x, originalSize.y);
          }

          camera.aspect = originalAspect;
          camera.fov = originalFov;
          camera.updateProjectionMatrix();

          gl.setPixelRatio(originalPixelRatio);
          gl.setSize(originalSize.x, originalSize.y, false);
          gl.setRenderTarget(originalRenderTarget);
          gl.setViewport(originalViewport.x, originalViewport.y, originalViewport.z, originalViewport.w);
          gl.setScissor(originalScissor.x, originalScissor.y, originalScissor.z, originalScissor.w);
          gl.setScissorTest(originalScissorTest);
          gl.autoClear = originalAutoClear;
          gl.render(scene, camera);
      }
  };

  const handleCaptureHighRes = async (targetWidth: number) => {
      if (!glRef.current) return;

      const viewportWin = windows.find(w => w.id === 'viewport');
      if (!viewportWin) return;

      const canvasWidth = viewportWin.width;
      const canvasHeight = viewportWin.height - 48;
      const aspect = canvasWidth / canvasHeight;
      let targetHeight = Math.round(targetWidth / aspect);

      const glContext = glRef.current.getContext();
      const maxViewportDims = glContext.getParameter(glContext.MAX_VIEWPORT_DIMS);
      const maxRes = Math.min(maxViewportDims[0], maxViewportDims[1], 16384);

      if (targetWidth > maxRes) {
          const scale = maxRes / targetWidth;
          targetWidth = maxRes;
          targetHeight = Math.round(targetHeight * scale);
      }
      if (targetHeight > maxRes) {
          const scale = maxRes / targetHeight;
          targetHeight = maxRes;
          targetWidth = Math.round(targetWidth * scale);
      }

      setIsLoading(true);
      setLoadingMessage(`正在准备 ${targetWidth}x${targetHeight} 高精度渲染...`);
      await new Promise(resolve => setTimeout(resolve, 200));

      try {
          const { blob, width, height } = await renderHighResBlob(targetWidth, targetHeight);
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.download = `PAIRender_Pro_Output_${width}x${height}.png`;
          link.href = url;
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch (error: any) {
          console.error('Export error:', error);
          alert(error.message || '导出失败，请尝试较低的分辨率。');
      } finally {
          setIsLoading(false);
      }
  };

  const captureSceneForAI = async (resolution: AIResolution, aspectRatio: AIAspectRatio): Promise<string> => {
      if (!glRef.current || !sceneRef.current || !cameraRef.current) {
          throw new Error('场景未初始化，无法截图。');
      }

      const targetByResolution: Record<AIResolution, number> = {
          '1k': 1024,
          '2k': 2048,
          '4k': 3072 // 避免上传体积和生成耗时暴涨，保持高质量输入
      };

      const ratioByAspect: Record<AIAspectRatio, number> = {
          '1:1': 1,
          '4:3': 4 / 3,
          '16:9': 16 / 9,
          '9:16': 9 / 16
      };

      const longEdge = targetByResolution[resolution];
      const ratio = ratioByAspect[aspectRatio];

      let targetWidth = longEdge;
      let targetHeight = Math.round(longEdge / ratio);
      if (ratio < 1) {
          targetHeight = longEdge;
          targetWidth = Math.round(longEdge * ratio);
      }

      const glContext = glRef.current.getContext();
      const maxViewportDims = glContext.getParameter(glContext.MAX_VIEWPORT_DIMS);
      const maxRes = Math.min(maxViewportDims[0], maxViewportDims[1], 4096);
      if (targetWidth > maxRes || targetHeight > maxRes) {
          const scale = Math.min(maxRes / targetWidth, maxRes / targetHeight);
          targetWidth = Math.max(512, Math.floor(targetWidth * scale));
          targetHeight = Math.max(512, Math.floor(targetHeight * scale));
      }

      const { blob } = await renderHighResBlob(targetWidth, targetHeight);
      return await blobToBase64(blob);
  };

  const handleModelUpload = (file: File) => {
    const url = URL.createObjectURL(file);
    const name = file.name.toLowerCase();
    const type = (name.endsWith('.glb') || name.endsWith('.gltf')) ? 'glb' : 'obj';
    const filename = (file.name && !file.name.includes('?')) ? file.name : `Model_${Date.now().toString().slice(-4)}.${type}`;
    const id = 'model_' + Math.random().toString(36).substr(2, 9);
    
    recordHistory();
    setModels(prev => ({
        ...prev,
        [id]: {
            id,
            url,
            filename,
            type,
            transform: { ...INITIAL_OBJECT_TRANSFORM }
        }
    }));
    setIsModelLoading(true);
    setSelectedObjectId(id);
    setSelectedMeshName(null);
  };

  const handleNewScene = () => {
      if (window.confirm("确定要新建场景吗？所有未保存的内容都将丢失。")) {
          // Revoke all URLs
          Object.values(models).forEach(m => {
              if (m.url) URL.revokeObjectURL(m.url);
          });
          Object.values(meshConfigs).forEach(c => {
              if (c.textureUrl) URL.revokeObjectURL(c.textureUrl);
          });
          
          setModels({});
          setGroups({});
          setMeshConfigs({});
          setLighting({ 
              ...INITIAL_LIGHTING, 
              directionalPosition: [...INITIAL_LIGHTING.directionalPosition], 
              fillPosition: [...INITIAL_LIGHTING.fillPosition] 
          });
          setCameraConfig({ ...INITIAL_CAMERA });
          setRenderConfig({ ...INITIAL_RENDER });
          setMeshList({});
          setSelectedMeshName(null);
          setSelectedObjectId(null);
          setPast([]);
          setFuture([]);
          setAiHistory([]);
          setActiveResultId(null);
          setLoadedCameraState(null);
          setIsModelLoading(false);
          setIsAIRendering(false);
          setAiError(null);
          setTransformMode(TransformMode.TRANSLATE);
          setSceneKey(prev => prev + 1);
      }
  };

  const handleTextureUpload = (file: File) => {
    if (!selectedMeshName) return;
    const url = URL.createObjectURL(file);
    recordHistory();
    setMeshConfigs(prev => ({
      ...prev,
      [selectedMeshName]: {
        textureUrl: url,
        textureName: file.name,
        transform: { ...INITIAL_TRANSFORM },
        visible: true
      }
    }));
  };

  const handleUpdateMaterial = (material: MaterialConfig) => {
      if (!selectedMeshName) return;
      setMeshConfigs(prev => {
          const prevConfig = prev[selectedMeshName];
          return {
              ...prev,
              [selectedMeshName]: {
                  transform: prevConfig?.transform || INITIAL_TRANSFORM,
                  visible: prevConfig?.visible ?? true,
                  textureUrl: prevConfig?.textureUrl ?? null,
                  textureName: prevConfig?.textureName ?? null,
                  material
              }
          };
      });
  };

  const handleRemoveTexture = (meshName: string) => {
    if (!meshConfigs[meshName]) return;
    recordHistory();
    setMeshConfigs(prev => {
      const next = { ...prev };
      if (next[meshName]) next[meshName].textureUrl = null;
      return next;
    });
  };

  const handleToggleVisibility = (meshName: string) => {
      recordHistory();
      setMeshConfigs(prev => {
          const current = prev[meshName];
          if (!current) {
              return { 
                  ...prev, 
                  [meshName]: { 
                      textureUrl: null, textureName: null, 
                      transform: { ...INITIAL_TRANSFORM }, 
                      visible: false 
                    } 
                };
          }
          return {
              ...prev,
              [meshName]: { ...current, visible: !current.visible }
          };
      });
  };

  const handleResetMesh = (meshName: string) => {
      recordHistory();
      setMeshConfigs(prev => {
          const next = { ...prev };
          delete next[meshName]; 
          return next;
      });
  };

  const handleUpdateTextureTransform = (newTransform: TextureTransform) => {
    if (!selectedMeshName || !meshConfigs[selectedMeshName]) return;
    setMeshConfigs(prev => ({
      ...prev,
      [selectedMeshName]: { ...prev[selectedMeshName], transform: newTransform }
    }));
  };

  const handleLightingChange = (newConfig: LightingConfig | ((prev: LightingConfig) => LightingConfig)) => {
      setLighting(newConfig);
  };

  const handleHdrUpload = (file: File) => {
    const url = URL.createObjectURL(file);
    recordHistory();
    setLighting(prev => ({ ...prev, environmentUrl: url, envEnabled: true }));
  };

  const handleResetRenderConfig = () => {
      recordHistory();
      setRenderConfig(INITIAL_RENDER);
  };

  const handleSaveProject = async () => {
      setIsLoading(true);
      setLoadingMessage("正在打包工程文件...");
      try {
          const savedModels = [];
          for (const model of Object.values(models)) {
              const res = await fetch(model.url);
              const blob = await res.blob();
              const base64 = await blobToBase64(blob);
              savedModels.push({ ...model, base64 });
          }

          const serializableMeshConfigs: any = {};
          for (const [key, val] of Object.entries(meshConfigs)) {
              const config = val as MeshConfig;
              let texBase64 = null;
              if (config.textureUrl) {
                  try {
                      const res = await fetch(config.textureUrl);
                      const blob = await res.blob();
                      texBase64 = await blobToBase64(blob);
                      console.log(`Saved texture for ${key}: ${texBase64.substring(0, 20)}...`);
                  } catch (e) {
                      console.error(`Failed to save texture for ${key}:`, e);
                  }
              }
              serializableMeshConfigs[key] = {
                  ...config,
                  textureUrl: null,
                  textureBase64: texBase64
              };
          }
          const projectData: ProjectFile = {
              version: '1.1',
              models: savedModels as any,
              groups: Object.values(groups),
              meshConfigs: serializableMeshConfigs,
              lighting,
              camera: cameraConfig,
              renderConfig
          };
          const json = JSON.stringify(projectData);
          const blob = new Blob([json], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `PAIRender_Project_${new Date().getTime()}.json`;
          a.click();
          URL.revokeObjectURL(url);
      } catch (err) {
          console.error("Save failed", err);
          alert("保存工程失败");
      } finally {
          setIsLoading(false);
      }
  };

  const handleLoadProject = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!e.target.files || !e.target.files[0]) return;
      const file = e.target.files[0];
      setIsLoading(true);
      setLoadingMessage("正在读取工程文件...");
      const reader = new FileReader();
      reader.onload = async (ev) => {
          try {
              const json = ev.target?.result as string;
              const project: any = JSON.parse(json);
              
              const newModels: Record<string, ModelData> = {};
              if (project.models) {
                  for (const m of project.models) {
                      const blob = await base64ToBlob(m.base64);
                      const url = URL.createObjectURL(blob);
                      newModels[m.id] = { ...m, url };
                  }
              } else if (project.modelData) {
                  // Legacy support
                  const blob = await base64ToBlob(project.modelData.base64);
                  const url = URL.createObjectURL(blob);
                  const id = 'model_legacy';
                  newModels[id] = { id, url, filename: project.modelData.filename, type: project.modelData.type, transform: { ...INITIAL_OBJECT_TRANSFORM } };
              }
              setModels(newModels);

              const newGroups: Record<string, GroupData> = {};
              if (project.groups) {
                  project.groups.forEach((g: any) => newGroups[g.id] = g);
              }
              setGroups(newGroups);

              const newMeshConfigs: Record<string, MeshConfig> = {};
              for (const [key, rawConfig] of Object.entries(project.meshConfigs as Record<string, any>)) {
                  const config = rawConfig as any;
                  let textureUrl = null;
                  if (config.textureBase64) {
                      const blob = await base64ToBlob(config.textureBase64);
                      textureUrl = URL.createObjectURL(blob);
                  }
                  newMeshConfigs[key] = { 
                      textureUrl, 
                      textureName: config.textureName, 
                      transform: config.transform, 
                      visible: config.visible, 
                      material: config.material,
                      objectTransform: config.objectTransform || { ...INITIAL_OBJECT_TRANSFORM }
                  };
              }
              setMeshConfigs(newMeshConfigs);
              if (project.lighting) setLighting(project.lighting);
              if (project.camera) setCameraConfig(project.camera);
              if (project.renderConfig) setRenderConfig(project.renderConfig);
              setPast([]);
              setFuture([]);
              setMeshList({});
              setSelectedObjectId(null);
              setSelectedMeshName(null);
          } catch (err) {
              console.error("Load failed", err);
              alert("读取工程文件失败");
          } finally {
              setIsLoading(false);
          }
      };
      reader.readAsText(file);
      e.target.value = '';
  };

  const handleGenerate = async (prompt: string, refImages: string[], aspectRatio: AIAspectRatio, resolution: AIResolution, config: AIConfig) => {
    if (!glRef.current) return;

    // Check for Gemini API Key if using Gemini
    if (config.provider === 'gemini') {
        try {
            const hasKey = await (window as any).aistudio.hasSelectedApiKey();
            if (!hasKey) {
                await (window as any).aistudio.openSelectKey();
            }
        } catch (e) {
            console.warn("API Key selection check failed, attempting to proceed anyway", e);
        }
    }

    setIsAIRendering(true);
    setAiError(null);
    try {
      const base64Image = await captureSceneForAI(resolution, aspectRatio);
      const finalPrompt = prompt.trim() || "该包装设计的高质量摄影棚拍摄效果，背景干净。";
      const resultImageUrl = await generateAIRender(base64Image, refImages, finalPrompt, aspectRatio, resolution, config);
      const newResult: AIResult = {
          id: Date.now().toString() + Math.random().toString().slice(2,6),
          url: resultImageUrl,
          timestamp: Date.now(),
          prompt: finalPrompt
      };
      setAiHistory(prev => [newResult, ...prev]);
      setActiveResultId(newResult.id);
      setWindows(prev => {
          const maxZ = Math.max(...prev.map(w => w.zIndex));
          return prev.map(w => w.id === 'airesult' ? { ...w, isOpen: true, zIndex: maxZ + 1 } : w);
      });
    } catch (err: any) {
      setAiError(err.message || "发生了意外错误。");
    } finally {
      setIsAIRendering(false);
    }
  };
  
  const handleSelectResult = (id: string) => setActiveResultId(id);
  const handleDeleteResult = (id: string) => {
      setAiHistory(prev => {
          const newState = prev.filter(item => item.id !== id);
          if (activeResultId === id) setActiveResultId(newState.length > 0 ? newState[0].id : null);
          return newState;
      });
  };

  const handleClearModel = (id: string) => {
    setModels(prev => {
        const next = { ...prev };
        if (next[id]) {
            if (next[id].url) URL.revokeObjectURL(next[id].url);
            delete next[id];
        }
        return next;
    });
    setMeshList(prev => {
        const next = { ...prev };
        delete next[id];
        return next;
    });
    setMeshConfigs(prev => {
        const next = { ...prev };
        Object.keys(next).forEach(key => {
            if (key.startsWith(`${id}:`)) {
                if (next[key].textureUrl) URL.revokeObjectURL(next[key].textureUrl);
                delete next[key];
            }
        });
        return next;
    });
    if (selectedObjectId === id) setSelectedObjectId(null);
  };

  const handleSelectMesh = (name: string | null) => {
      if (name) {
          setMeshConfigs(prev => {
              if (!prev[name]) {
                  return {
                      ...prev,
                      [name]: {
                          textureUrl: null,
                          textureName: null,
                          transform: { ...INITIAL_TRANSFORM },
                          visible: true,
                          objectTransform: { ...INITIAL_OBJECT_TRANSFORM }
                      }
                  };
              } else if (!prev[name].objectTransform) {
                  return {
                      ...prev,
                      [name]: {
                          ...prev[name],
                          objectTransform: { ...INITIAL_OBJECT_TRANSFORM }
                      }
                  };
              }
              return prev;
          });
      }
      setSelectedMeshName(name);
      if (name) setSelectedObjectId(null);
  };

  const handleSelectObject = (id: string | null) => {
      setSelectedObjectId(id);
      if (id) setSelectedMeshName(null);
  };

  const handleMeshesLoaded = (modelId: string, meshes: SceneMesh[]) => {
      setMeshList(prev => ({ ...prev, [modelId]: meshes }));
      setIsModelLoading(false);
  }

  const handleUpdateObjectTransform = (id: string, transform: ObjectTransform) => {
      if (models[id]) {
          setModels(prev => ({
              ...prev,
              [id]: { ...prev[id], transform }
          }));
      } else if (groups[id]) {
          setGroups(prev => ({
              ...prev,
              [id]: { ...prev[id], transform }
          }));
      } else if (id.includes(':')) {
          setMeshConfigs(prev => ({
              ...prev,
              [id]: { 
                  ...(prev[id] || {
                      textureUrl: null,
                      textureName: null,
                      transform: { ...INITIAL_TRANSFORM },
                      visible: true
                  }), 
                  objectTransform: transform 
              }
          }));
      }
  };

  const handleCameraViewChange = (view: CameraView) => {
      setCameraView({ type: view, timestamp: Date.now() });
      // Reset lighting to default
      recordHistory();
      setLighting(prev => ({
          ...prev,
          directionalPosition: [5, 5, 5],
          directionalIntensity: 1,
          directionalColor: '#ffffff',
          fillPosition: [-5, 2, -5],
          fillIntensity: 0.5,
          fillColor: '#ffffff',
          environmentRotation: 0
      }));
  };

  const handleCreateGroup = () => {
      const id = 'group_' + Math.random().toString(36).substr(2, 9);
      recordHistory();
      setGroups(prev => ({
          ...prev,
          [id]: {
              id,
              name: '新建分组',
              transform: { ...INITIAL_OBJECT_TRANSFORM }
          }
      }));
      setSelectedObjectId(id);
  };

  const handleDeleteGroup = (id: string) => {
      recordHistory();
      setGroups(prev => {
          const next = { ...prev };
          delete next[id];
          return next;
      });
      setModels(prev => {
          const next = { ...prev };
          Object.keys(next).forEach(mid => {
              if (next[mid].groupId === id) next[mid].groupId = undefined;
          });
          return next;
      });
      if (selectedObjectId === id) setSelectedObjectId(null);
  };

  const handleSetModelGroup = (modelId: string, groupId?: string) => {
      recordHistory();
      setModels(prev => ({
          ...prev,
          [modelId]: { ...prev[modelId], groupId }
      }));
  };

  return (
    <div className="relative h-screen w-screen bg-[#1c1c1c] text-white overflow-hidden font-sans" style={{
        backgroundImage: 'radial-gradient(#333 1px, transparent 1px)',
        backgroundSize: '20px 20px'
    }}>
      <div className="absolute top-0 left-0 right-0 h-12 bg-[#2b2b2b]/90 backdrop-blur border-b border-[#333] z-50 flex items-center justify-between px-4">
          <div className="flex items-center gap-4">
               <h1 className="font-bold text-sm tracking-wide mr-4"><span className="text-emerald-500">PAI</span> Render</h1>
               <div className="h-6 w-px bg-gray-700 mx-2"></div>
               <button onClick={handleNewScene} className="text-gray-400 hover:text-white flex items-center gap-1.5 px-2 py-1 rounded hover:bg-[#444]" title="新建场景">
                    <Box className="w-4 h-4" />
                    <span className="text-xs hidden md:inline">新建</span>
               </button>
               <button onClick={handleSaveProject} className="text-gray-400 hover:text-white flex items-center gap-1.5 px-2 py-1 rounded hover:bg-[#444]" title="保存工程">
                    <Save className="w-4 h-4" />
                    <span className="text-xs hidden md:inline">保存</span>
               </button>
               <button onClick={() => projectInputRef.current?.click()} className="text-gray-400 hover:text-white flex items-center gap-1.5 px-2 py-1 rounded hover:bg-[#444]" title="打开工程">
                    <FolderOpen className="w-4 h-4" />
                    <span className="text-xs hidden md:inline">打开</span>
               </button>
               <input type="file" ref={projectInputRef} onChange={handleLoadProject} accept=".json" className="hidden" />
               <div className="h-6 w-px bg-gray-700 mx-2"></div>
               
               {/* Transform Controls */}
               <div className="flex bg-[#111] rounded p-0.5 border border-gray-800 mr-2">
                    {[
                      { id: TransformMode.TRANSLATE, icon: Move, label: '位移' },
                      { id: TransformMode.ROTATE, icon: RotateCw, label: '旋转' },
                      { id: TransformMode.SCALE, icon: Maximize, label: '缩放' }
                    ].map((tool) => (
                      <button
                        key={tool.id}
                        onClick={() => setTransformMode(tool.id)}
                        className={`flex items-center justify-center px-3 py-1 rounded transition-colors ${
                          transformMode === tool.id ? 'bg-emerald-600 text-white shadow-sm' : 'text-gray-500 hover:text-gray-300'
                        }`}
                        title={tool.label}
                      >
                        <tool.icon className="w-3.5 h-3.5" />
                        <span className="text-[10px] font-medium ml-1.5 hidden lg:inline">{tool.label}</span>
                       </button>
                    ))}
               </div>

               <div className="h-6 w-px bg-gray-700 mx-2"></div>
               <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] text-gray-400 flex items-center gap-1"><CameraIcon className="w-3 h-3" /> 渲染输出:</span>
                    <div className="flex items-center gap-1">
                        <button onClick={() => handleCaptureHighRes(2560)} className="text-[10px] px-2 py-1 bg-emerald-900/50 hover:bg-emerald-700 text-emerald-100 rounded transition-colors" title="2560px 宽度">2K</button>
                        <button onClick={() => handleCaptureHighRes(3840)} className="text-[10px] px-2 py-1 bg-emerald-900/50 hover:bg-emerald-700 text-emerald-100 rounded transition-colors" title="3840px 宽度">4K</button>
                    </div>
                </div>
               <div className="h-6 w-px bg-gray-700 mx-2"></div>
               <button onClick={() => handleNavClick('viewport')} className={`p-2 rounded hover:bg-[#444] ${windows.find(w=>w.id==='viewport')?.isOpen ? 'text-emerald-400' : 'text-gray-400'}`} title="场景">
                  <Monitor className="w-4 h-4" />
               </button>
               <button onClick={() => handleNavClick('sidebar')} className={`p-2 rounded hover:bg-[#444] ${windows.find(w=>w.id==='sidebar')?.isOpen ? 'text-emerald-400' : 'text-gray-400'}`} title="对象管理">
                  <Box className="w-4 h-4" />
               </button>
               <button onClick={() => handleNavClick('material')} className={`p-2 rounded hover:bg-[#444] ${windows.find(w=>w.id==='material')?.isOpen ? 'text-emerald-400' : 'text-gray-400'}`} title="材质编辑">
                  <Layers className="w-4 h-4" />
               </button>
               <button onClick={() => handleNavClick('camera')} className={`p-2 rounded hover:bg-[#444] ${windows.find(w=>w.id==='camera')?.isOpen ? 'text-emerald-400' : 'text-gray-400'}`} title="镜头控制">
                  <Video className="w-4 h-4" />
               </button>
               <button onClick={() => handleNavClick('renderer')} className={`p-2 rounded hover:bg-[#444] ${windows.find(w=>w.id==='renderer')?.isOpen ? 'text-emerald-400' : 'text-gray-400'}`} title="渲染器控制">
                  <MonitorPlay className="w-4 h-4" />
               </button>
               <button onClick={() => handleNavClick('lighting')} className={`p-2 rounded hover:bg-[#444] ${windows.find(w=>w.id==='lighting')?.isOpen ? 'text-yellow-400' : 'text-gray-400'}`} title="灯光与环境">
                  <Sun className="w-4 h-4" />
               </button>
               <button onClick={() => handleNavClick('aipanel')} className={`p-2 rounded hover:bg-[#444] ${windows.find(w=>w.id==='aipanel')?.isOpen ? 'text-purple-400' : 'text-gray-400'}`} title="AI渲染">
                  <Wand2 className="w-4 h-4" />
               </button>
               <button onClick={() => handleNavClick('airesult')} className={`p-2 rounded hover:bg-[#444] ${windows.find(w=>w.id==='airesult')?.isOpen ? 'text-blue-400' : 'text-gray-400'}`} title="查看结果">
                    <ImageIcon className="w-4 h-4" />
               </button>
          </div>
          <div className="flex items-center gap-4">
             <div className="flex gap-1">
                <button onClick={undo} disabled={past.length === 0} className="p-2 text-gray-400 hover:text-white disabled:opacity-30"><Undo2 className="w-4 h-4" /></button>
                <button onClick={redo} disabled={future.length === 0} className="p-2 text-gray-400 hover:text-white disabled:opacity-30"><Redo2 className="w-4 h-4" /></button>
             </div>
             <div className="h-6 w-px bg-gray-700 mx-1"></div>
             <button onClick={handleAutoArrange} className="text-emerald-400 hover:text-emerald-300 flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-900/30 hover:bg-emerald-800/50 border border-emerald-500/30 transition-colors" title="自动排列所有窗口">
                <LayoutDashboard className="w-4 h-4" />
                <span className="text-xs font-medium hidden md:inline">自动排列</span>
             </button>
          </div>
      </div>
      {isLoading && <LoadingOverlay message={loadingMessage} />}
      {windows.map((win) => {
          const isHidden = !win.isOpen;
          
          let styleOverride: React.CSSProperties | undefined = undefined;
          if (isHidden) {
              styleOverride = { display: 'none' };
          }

          return (
            <FloatingWindow
                key={win.id}
                {...win}
                snapTargets={windows.filter(w => w.id !== win.id && w.id !== 'viewport').map(w => ({ id: w.id, x: w.x, y: w.y, width: w.width, height: w.height }))}
                onUpdate={(x, y, w, h) => updateWindow(win.id, { x, y, width: w, height: h })}
                onFocus={() => focusWindow(win.id)}
                onClose={() => toggleWindow(win.id)}
                styleOverride={styleOverride}
            >
                {win.id === 'viewport' && (
                    <div className="w-full h-full bg-[#111] flex flex-col">
                        <div 
                            ref={viewportHeaderRef}
                            className="min-h-[48px] h-auto bg-[#252525] border-b border-[#333] flex items-center px-3 py-2 justify-start shrink-0 flex-wrap gap-y-2 gap-x-4"
                        >
                            <div className="flex items-center gap-1 flex-wrap">
                                <button onClick={() => handleCameraViewChange('front')} className="text-[10px] px-1.5 py-0.5 bg-[#333] hover:bg-[#444] rounded text-gray-300 transition-colors">Front</button>
                                <button onClick={() => handleCameraViewChange('back')} className="text-[10px] px-1.5 py-0.5 bg-[#333] hover:bg-[#444] rounded text-gray-300 transition-colors">Back</button>
                                <button onClick={() => handleCameraViewChange('left')} className="text-[10px] px-1.5 py-0.5 bg-[#333] hover:bg-[#444] rounded text-gray-300 transition-colors">Left</button>
                                <button onClick={() => handleCameraViewChange('right')} className="text-[10px] px-1.5 py-0.5 bg-[#333] hover:bg-[#444] rounded text-gray-300 transition-colors">Right</button>
                                <button onClick={() => handleCameraViewChange('top')} className="text-[10px] px-1.5 py-0.5 bg-[#333] hover:bg-[#444] rounded text-gray-300 transition-colors">Top</button>
                                <button onClick={() => handleCameraViewChange('bottom')} className="text-[10px] px-1.5 py-0.5 bg-[#333] hover:bg-[#444] rounded text-gray-300 transition-colors">Bottom</button>
                            </div>
                            
                            <div className="h-4 w-px bg-gray-700 hidden sm:block"></div>
                            
                            <div className="flex items-center gap-1 flex-wrap">
                                <button 
                                    onClick={() => {
                                        const headerH = viewportHeaderRef.current?.offsetHeight || 48;
                                        const totalOffset = headerH + 32;
                                        const maxWidth = window.innerWidth - 40;
                                        const maxHeight = window.innerHeight - 40;
                                        
                                        let w = win.width;
                                        let h = Math.round(w / (16/9)) + totalOffset;
                                        
                                        if (h > maxHeight) {
                                            h = maxHeight;
                                            w = Math.round((h - totalOffset) * (16/9));
                                        }
                                        if (w > maxWidth) {
                                            w = maxWidth;
                                            h = Math.round(w / (16/9)) + totalOffset;
                                        }

                                        let x = win.x;
                                        let y = win.y;
                                        if (x + w > window.innerWidth) x = Math.max(0, window.innerWidth - w);
                                        if (y + h > window.innerHeight) y = Math.max(0, window.innerHeight - h);

                                        updateWindow('viewport', { width: w, height: h, x, y });
                                    }} 
                                    className="text-[10px] px-1.5 py-0.5 bg-[#333] hover:bg-[#444] rounded text-gray-300 transition-colors"
                                >16:9</button>
                                <button 
                                    onClick={() => {
                                        const headerH = viewportHeaderRef.current?.offsetHeight || 48;
                                        const totalOffset = headerH + 32;
                                        const maxWidth = window.innerWidth - 40;
                                        const maxHeight = window.innerHeight - 40;
                                        
                                        let w = win.width;
                                        let h = Math.round(w / (4/3)) + totalOffset;
                                        
                                        if (h > maxHeight) {
                                            h = maxHeight;
                                            w = Math.round((h - totalOffset) * (4/3));
                                        }
                                        if (w > maxWidth) {
                                            w = maxWidth;
                                            h = Math.round(w / (4/3)) + totalOffset;
                                        }

                                        let x = win.x;
                                        let y = win.y;
                                        if (x + w > window.innerWidth) x = Math.max(0, window.innerWidth - w);
                                        if (y + h > window.innerHeight) y = Math.max(0, window.innerHeight - h);

                                        updateWindow('viewport', { width: w, height: h, x, y });
                                    }} 
                                    className="text-[10px] px-1.5 py-0.5 bg-[#333] hover:bg-[#444] rounded text-gray-300 transition-colors"
                                >4:3</button>
                                <button 
                                    onClick={() => {
                                        const headerH = viewportHeaderRef.current?.offsetHeight || 48;
                                        const totalOffset = headerH + 32;
                                        const maxWidth = window.innerWidth - 40;
                                        const maxHeight = window.innerHeight - 40;
                                        
                                        let w = win.width;
                                        let h = w + totalOffset;
                                        
                                        if (h > maxHeight) {
                                            h = maxHeight;
                                            w = h - totalOffset;
                                        }
                                        if (w > maxWidth) {
                                            w = maxWidth;
                                            h = w + totalOffset;
                                        }

                                        let x = win.x;
                                        let y = win.y;
                                        if (x + w > window.innerWidth) x = Math.max(0, window.innerWidth - w);
                                        if (y + h > window.innerHeight) y = Math.max(0, window.innerHeight - h);

                                        updateWindow('viewport', { width: w, height: h, x, y });
                                    }} 
                                    className="text-[10px] px-1.5 py-0.5 bg-[#333] hover:bg-[#444] rounded text-gray-300 transition-colors"
                                >1:1</button>
                                <button 
                                    onClick={() => {
                                        const headerH = viewportHeaderRef.current?.offsetHeight || 48;
                                        const totalOffset = headerH + 32;
                                        const maxWidth = window.innerWidth - 40;
                                        const maxHeight = window.innerHeight - 40;
                                        
                                        let w = win.width;
                                        let h = Math.round(w / (9/16)) + totalOffset;
                                        
                                        if (h > maxHeight) {
                                            h = maxHeight;
                                            w = Math.round((h - totalOffset) * (9/16));
                                        }
                                        if (w > maxWidth) {
                                            w = maxWidth;
                                            h = Math.round(w / (9/16)) + totalOffset;
                                        }

                                        let x = win.x;
                                        let y = win.y;
                                        if (x + w > window.innerWidth) x = Math.max(0, window.innerWidth - w);
                                        if (y + h > window.innerHeight) y = Math.max(0, window.innerHeight - h);

                                        updateWindow('viewport', { width: w, height: h, x, y });
                                    }} 
                                    className="text-[10px] px-1.5 py-0.5 bg-[#333] hover:bg-[#444] rounded text-gray-300 transition-colors"
                                >9:16</button>
                            </div>

                            <div className="h-4 w-px bg-gray-700 hidden sm:block"></div>

                            <div className="flex items-center gap-2 shrink-0 bg-[#333] px-2 py-1 rounded">
                                <span className="text-[10px] text-gray-400">格式:</span>
                                <select 
                                    value={renderConfig.format || 'png'}
                                    onChange={(e) => setRenderConfig(prev => ({ ...prev, format: e.target.value as 'png' | 'jpg' }))}
                                    className="bg-transparent text-[10px] text-gray-300 outline-none cursor-pointer"
                                >
                                    <option value="png">PNG (透明)</option>
                                    <option value="jpg">JPG (背景)</option>
                                </select>
                            </div>

                            <div className="h-4 w-px bg-gray-700 hidden sm:block"></div>

                            <div className="flex items-center gap-2 shrink-0 bg-[#333] px-2 py-1 rounded">
                                <span className="text-[10px] text-gray-400">背景:</span>
                                <input 
                                    type="color" 
                                    value={lighting.backgroundColor}
                                    onChange={(e) => {
                                        recordHistory();
                                        setLighting(prev => ({ ...prev, backgroundColor: e.target.value }));
                                    }}
                                    className="w-4 h-4 bg-transparent border-none cursor-pointer outline-none p-0"
                                />
                            </div>
                        </div>
                        <div className="flex-1 relative">
                            <Scene 
                                key={sceneKey}
                                models={Object.values(models)}
                                groups={Object.values(groups)}
                                transformMode={transformMode}
                                lighting={lighting}
                                cameraConfig={cameraConfig}
                                renderConfig={renderConfig}
                                meshConfigs={meshConfigs}
                                onMeshSelect={setSelectedMeshName}
                                selectedMeshName={selectedMeshName}
                                selectedObjectId={selectedObjectId}
                                onSelectObject={setSelectedObjectId}
                                setGlRef={(gl, scene, camera, composer) => {
                                    glRef.current = gl;
                                    if (scene) sceneRef.current = scene;
                                    if (camera) cameraRef.current = camera;
                                    if (composer) composerRef.current = composer;
                                }}
                                onMeshesLoaded={handleMeshesLoaded}
                                cameraStateRef={cameraStateRef}
                                initialCameraState={loadedCameraState}
                                onObjectTransformChange={handleUpdateObjectTransform}
                                onInteractStart={recordHistory}
                                frameKey={frameKey}
                                cameraView={cameraView}
                                viewportSize={{ 
                                    width: Math.round(win.width), 
                                    height: Math.round(win.height - 32 - (viewportHeaderRef.current?.offsetHeight || 48)) 
                                }}
                            />
                        </div>
                    </div>
                )}
                {win.id === 'sidebar' && <Sidebar 
                    key={sceneKey}
                    onModelUpload={handleModelUpload} 
                    onTextureUpload={handleTextureUpload} 
                    models={models} 
                    groups={groups}
                    currentConfig={selectedMeshName ? meshConfigs[selectedMeshName] : undefined} 
                    onClearModel={handleClearModel} 
                    meshList={meshList} 
                    selectedMeshName={selectedMeshName} 
                    onSelectMesh={handleSelectMesh} 
                    selectedObjectId={selectedObjectId}
                    onSelectObject={handleSelectObject}
                    onUpdateTransform={handleUpdateTextureTransform} 
                    onTransformStart={onInteractStart} 
                    onRemoveTexture={handleRemoveTexture} 
                    onToggleVisibility={handleToggleVisibility} 
                    onResetMesh={handleResetMesh} 
                    meshConfigs={meshConfigs}
                    onObjectTransformChange={handleUpdateObjectTransform}
                    isModelLoading={isModelLoading}
                    onCreateGroup={handleCreateGroup}
                    onDeleteGroup={handleDeleteGroup}
                    onSetModelGroup={handleSetModelGroup}
                    onUpdateGroup={(id, updates) => {
                        setGroups(prev => ({
                            ...prev,
                            [id]: { ...prev[id], ...updates }
                        }));
                    }}
                />}
                {win.id === 'material' && <MaterialPanel selectedMeshName={selectedMeshName} currentMeshConfig={selectedMeshName ? meshConfigs[selectedMeshName] : undefined} onUpdateMaterial={handleUpdateMaterial} onInteractStart={onInteractStart} />}
                {win.id === 'renderer' && <RendererPanel config={renderConfig} setConfig={setRenderConfig} onReset={handleResetRenderConfig} onInteractStart={onInteractStart} />}
                {win.id === 'camera' && <CameraPanel cameraConfig={cameraConfig} setCameraConfig={setCameraConfig} onInteractStart={onInteractStart} />}
                {win.id === 'lighting' && <LightingPanel lighting={lighting} setLighting={handleLightingChange} onHdrUpload={handleHdrUpload} onInteractStart={onInteractStart} />}
                {win.id === 'aipanel' && <AIPanel onGenerate={handleGenerate} isRendering={isAIRendering} error={aiError} />}
                {win.id === 'airesult' && <AIResultPanel history={aiHistory} activeId={activeResultId} onSelect={handleSelectResult} onDelete={handleDeleteResult} />}
            </FloatingWindow>
          );
      })}
    </div>
  );
}

export default App;
