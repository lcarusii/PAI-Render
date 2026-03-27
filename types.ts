
import { Vector3, Euler } from 'three';

export enum TransformMode {
  TRANSLATE = 'translate',
  ROTATE = 'rotate',
  SCALE = 'scale'
}

export interface ObjectTransform {
  position: [number, number, number];
  rotation: [number, number, number]; // Degrees
  scale: [number, number, number];
  mirrorX?: boolean;
  mirrorY?: boolean;
  mirrorZ?: boolean;
  visible?: boolean;
}

export interface ModelData {
  id: string;
  url: string;
  filename: string;
  type: 'obj' | 'glb';
  transform: ObjectTransform;
  groupId?: string;
}

export interface GroupData {
  id: string;
  name: string;
  transform: ObjectTransform;
}

export interface SceneMesh {
  id: string;
  name: string;
  type: string;
}

export interface TextureTransform {
  offsetX: number;
  offsetY: number;
  rotation: number;
  repeatX: number;
  repeatY: number;
  flipX: boolean;
  flipY: boolean;
  wrapS: number; // THREE.Wrapping
  wrapT: number;
}

export interface MaterialConfig {
  color: string;
  metalness: number;    // Reflectivity
  roughness: number;    // 1 - Smoothness
  transmission: number; // Transparency (Glass-like)
  opacity: number;      // Alpha transparency
  clearcoat: number;    // Extra polish
  ior: number;          // Refraction index
}

export interface MeshConfig {
    textureUrl: string | null;
    textureName: string | null;
    textureBase64?: string | null;
    transform: TextureTransform;
    objectTransform?: ObjectTransform;
    material?: MaterialConfig;
    visible: boolean;
}

export interface LightingConfig {
  ambientIntensity: number;
  gridVisible: boolean;
  envEnabled: boolean;
  environmentUrl: string | null;
  environmentPreset: string;
  environmentRotation: number;
  backgroundVisible: boolean;
  backgroundBlur: number;
  directionalIntensity: number;
  directionalPosition: [number, number, number];
  directionalColor: string;
  directionalShadowBlur: number;
  fillIntensity: number;
  fillPosition: [number, number, number];
  fillColor: string;
  groundShadowOpacity: number;
  groundShadowBlur: number;
  cameraLightIntensity: number;
  backgroundColor: string;
}

export interface CameraConfig {
  focalLength: number;
  filmOffset: number;
}

export interface RenderConfig {
    enablePostProcessing: boolean;
    ao: boolean;
    aoIntensity: number;
    aoRadius: number;
    exposure: number;
    contrast: number;
    saturation: number;
    brightness: number;
    bloom: boolean; 
    bloomIntensity: number;
    bloomThreshold: number;
    bloomRadius: number;
    chromaticAberration: boolean;
    chromaticAberrationOffset: number;
    noise: boolean;
    noiseOpacity: number;
    vignette: boolean;
    vignetteOffset: number;
    vignetteDarkness: number;
    toneMapping: boolean;
    format?: 'png' | 'jpg';
}

export interface WindowState {
  id: string;
  title: string;
  isOpen: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
}

export type CameraView = 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom';

export interface ProjectFile {
    version: string;
    models: (ModelData & { base64: string })[];
    groups: GroupData[];
    meshConfigs: Record<string, MeshConfig>;
    lighting: LightingConfig;
    camera: CameraConfig;
    renderConfig: RenderConfig;
}

export interface CameraState {
    position: [number, number, number];
    target: [number, number, number];
}

export interface AIResult {
  id: string;
  url: string;
  timestamp: number;
  prompt: string;
}

export type OutputAspectRatio = '1:1' | '16:9' | '9:16' | '4:3' | '3:4' | 'custom';

export type AIProvider = 'gemini' | 'openai' | 'volcengine';

export type AIAspectRatio = '1:1' | '16:9' | '9:16' | '4:3';

export type AIResolution = '1k' | '2k' | '4k';

export interface AIConfig {
  provider: AIProvider;
  geminiApiKey?: string;
  openaiBaseUrl?: string;
  openaiApiKey?: string;
  openaiModel?: string;
  volcApiKey?: string;
  volcEndpointId?: string;
  volcBaseUrl?: string;
}
