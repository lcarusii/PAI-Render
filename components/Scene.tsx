
import React, { Suspense, useEffect, useState, useRef } from 'react';
import { Canvas, useThree, useFrame, useLoader } from '@react-three/fiber';
import { 
  OrbitControls, 
  Stage, 
  TransformControls, 
  Environment, 
  Grid,
  ContactShadows,
  Html,
  useHelper,
  PerspectiveCamera
} from '@react-three/drei';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { GLTFLoader, GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { LightingConfig, ModelData, TransformMode, SceneMesh, MeshConfig, CameraConfig, CameraState, RenderConfig, ObjectTransform, OutputAspectRatio, GroupData, CameraView } from '../types';
import RenderEffects from './RenderEffects';
import { Camera } from 'lucide-react';

function BlobEnvironment({ url, background, blur, rotation }: { url: string, background: boolean, blur: number, rotation: number }) {
  const [texture, setTexture] = useState<THREE.Texture | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const loadTexture = async () => {
      try {
        const loader = new RGBELoader();
        const tex = await loader.loadAsync(url);
        tex.mapping = THREE.EquirectangularReflectionMapping;
        setTexture(tex);
      } catch (e) {
        console.warn('RGBELoader failed, trying TextureLoader', e);
        try {
          const loader = new THREE.TextureLoader();
          const tex = await loader.loadAsync(url);
          tex.mapping = THREE.EquirectangularReflectionMapping;
          setTexture(tex);
        } catch (e2) {
          console.error('All loaders failed', e2);
          setError(true);
        }
      }
    };
    loadTexture();
  }, [url]);

  if (error) return null;
  if (!texture) return null;
  return <Environment key={url} map={texture} background={background} blur={blur} />;
}

interface SceneProps {
  models: ModelData[];
  groups: GroupData[];
  transformMode: TransformMode;
  lighting: LightingConfig;
  cameraConfig: CameraConfig;
  renderConfig: RenderConfig;
  meshConfigs: Record<string, MeshConfig>;
  onMeshSelect: (meshName: string | null) => void;
  selectedMeshName: string | null;
  selectedObjectId: string | null;
  onSelectObject: (id: string | null) => void;
  setGlRef: (gl: THREE.WebGLRenderer | null, scene?: THREE.Scene, camera?: THREE.Camera, composer?: any) => void;
  onMeshesLoaded: (modelId: string, meshes: SceneMesh[]) => void;
  cameraStateRef: React.MutableRefObject<CameraState | null>;
  initialCameraState?: CameraState | null;
  onObjectTransformChange?: (id: string, transform: ObjectTransform) => void;
  onInteractStart?: () => void;
  frameKey?: number;
  cameraView?: { type: CameraView, timestamp: number } | null;
  viewportSize?: { width: number, height: number };
}

const CameraTracker: React.FC<{ stateRef: React.MutableRefObject<CameraState | null> }> = ({ stateRef }) => {
    const { camera, controls } = useThree();
    useFrame(() => {
        if (controls) {
            const orbit = controls as any;
            stateRef.current = {
                position: camera.position.toArray() as [number, number, number],
                target: orbit.target.toArray() as [number, number, number]
            };
        }
    });
    return null;
};

const CameraRig: React.FC<{ 
    config: CameraConfig, 
    lightIntensity: number,
    initialState?: CameraState | null
}> = ({ config, lightIntensity, initialState }) => {
    const { camera, controls } = useThree();
    const lightRef = useRef<THREE.PointLight>(null);
    const initialized = useRef(false);

    // 初始相机状态恢复
    useEffect(() => {
        if (initialState && !initialized.current && controls) {
            camera.position.set(...initialState.position);
            (controls as any).target.set(...initialState.target);
            camera.updateProjectionMatrix();
            (controls as any).update();
            initialized.current = true;
        }
    }, [initialState, camera, controls]);

    // 焦距与移轴实时更新逻辑
    // 使用 useFrame 确保每一帧都检查相机参数，这是解决 R3F 中相机属性被其他组件覆盖的最强力方式
    useFrame(() => {
        if (camera instanceof THREE.PerspectiveCamera) {
            // 计算垂直 FOV (vFOV)
            // 物理公式: vFOV = 2 * atan( filmHeight / (2 * focalLength) )
            // 标准 35mm 电影胶片高度约为 24mm
            const filmHeight = 24;
            const targetFov = 2 * THREE.MathUtils.radToDeg(Math.atan(filmHeight / (2 * config.focalLength)));
            
            let needsUpdate = false;
            
            // 检查焦距(FOV)变化
            if (Math.abs(camera.fov - targetFov) > 0.01) {
                camera.fov = targetFov;
                needsUpdate = true;
            }
            
            // 检查移轴(Film Offset)变化
            if (camera.filmOffset !== config.filmOffset) {
                camera.filmOffset = config.filmOffset;
                needsUpdate = true;
            }

            if (needsUpdate) {
                camera.updateProjectionMatrix();
            }
        }
        
        // 让相机灯光跟随相机移动
        if (lightRef.current) {
            lightRef.current.position.copy(camera.position);
        }
    });

    return <pointLight ref={lightRef} intensity={lightIntensity} decay={0} distance={0} color="#ffffff" />;
};

const Model: React.FC<{ 
  modelData: ModelData; 
  meshConfigs: Record<string, MeshConfig>;
  onMeshSelect: (name: string | null) => void; 
  onMeshesLoaded: (modelId: string, meshes: SceneMesh[]) => void;
  onSelectObject: (id: string | null) => void;
  transformRef?: React.MutableRefObject<any>;
}> = ({ modelData, meshConfigs, onMeshSelect, onMeshesLoaded, onSelectObject, transformRef }) => {
  const [obj, setObj] = useState<THREE.Group | null>(null);

  useEffect(() => {
    let active = true;
    setObj(null);

    const onError = (error: any) => {
        if (!active) return;
        console.error("Error loading model:", error);
        const isGltf = modelData.type === 'glb';
        const msg = isGltf 
            ? `模型加载失败: ${modelData.filename}。\n\n如果这是 .gltf 文件，请确保它是一个包含所有纹理和二进制数据的单文件，或者使用 .glb 格式。`
            : `模型加载失败: ${modelData.filename}。\n\n请检查文件格式是否正确。可能的原因：文件损坏、缺少外部资源(.mtl/贴图)或网络问题。`;
        alert(msg);
        onMeshesLoaded(modelData.id, []); 
    };

    if (modelData.type === 'glb') {
        const gltfLoader = new GLTFLoader();
        const dracoLoader = new DRACOLoader();
        // Use multiple CDN fallbacks for DRACO decoders
        dracoLoader.setDecoderPath('https://www.gstatic.com/draco/v1/decoders/');
        gltfLoader.setDRACOLoader(dracoLoader);
        
        gltfLoader.load(modelData.url, (gltf: GLTF) => {
            if (!active) {
                dracoLoader.dispose();
                return;
            }
            const group = gltf.scene;
            
            // Center the model geometry
            const box = new THREE.Box3().setFromObject(group);
            if (box.isEmpty()) {
                console.warn("Loaded model has empty bounding box:", modelData.filename);
            }
            const center = new THREE.Vector3();
            box.getCenter(center);
            group.position.sub(center);
            
            const foundMeshes: SceneMesh[] = [];
            group.traverse((child: THREE.Object3D) => {
                if ((child as THREE.Mesh).isMesh) {
                    const mesh = child as THREE.Mesh;
                    setupMesh(mesh, foundMeshes);
                }
            });
            onMeshesLoaded(modelData.id, foundMeshes);
            setObj(group);
            dracoLoader.dispose();
        }, undefined, (err: any) => {
            dracoLoader.dispose();
            onError(err);
        });
    } else {
        const objLoader = new OBJLoader();
        objLoader.load(modelData.url, (group: THREE.Group) => {
            if (!active) return;
            // Center the model geometry
            const box = new THREE.Box3().setFromObject(group);
            if (box.isEmpty()) {
                console.warn("Loaded model has empty bounding box:", modelData.filename);
            }
            const center = new THREE.Vector3();
            box.getCenter(center);
            group.position.sub(center);

            const foundMeshes: SceneMesh[] = [];
            group.traverse((child: THREE.Object3D) => {
                if ((child as THREE.Mesh).isMesh) {
                    const mesh = child as THREE.Mesh;
                    setupMesh(mesh, foundMeshes);
                }
            });
            onMeshesLoaded(modelData.id, foundMeshes);
            setObj(group);
        }, undefined, onError);
    }

    return () => {
        active = false;
    };
  }, [modelData.url, modelData.type, modelData.id]);

  const setupMesh = (mesh: THREE.Mesh, foundMeshes: SceneMesh[]) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (!mesh.name || mesh.name.trim() === '' || mesh.name.includes('?')) {
        mesh.name = `Part_${mesh.id.toString().slice(-4)}`;
    }

    // Handle material arrays - convert to single material for simplicity in this app
    if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material[0];
    }

    if (!(mesh.material instanceof THREE.MeshPhysicalMaterial)) {
       const oldMat = mesh.material as THREE.Material;
       const newMat = new THREE.MeshPhysicalMaterial({ 
           color: (oldMat as any).color || 0xffffff, 
           map: (oldMat as any).map,
           roughness: (oldMat as any).roughness ?? 0.5,
           metalness: (oldMat as any).metalness ?? 0.1,
           side: THREE.DoubleSide
      });
      if (newMat.map) {
          newMat.map.channel = newMat.map.channel ?? 0;
      }
      mesh.material = newMat;
    } else {
        const mat = mesh.material as THREE.MeshPhysicalMaterial;
        if (mat.map) {
            mat.map.channel = mat.map.channel ?? 0;
        }
    }
    foundMeshes.push({ id: mesh.uuid, name: mesh.name, type: 'Mesh' });
    mesh.userData.id = `${modelData.id}:${mesh.name}`;
  };

  useEffect(() => {
    if (!obj) return;
    obj.traverse((child) => {
       if ((child as THREE.Mesh).isMesh) {
           const mesh = child as THREE.Mesh;
           const configKey = `${modelData.id}:${mesh.name}`;
           const config = meshConfigs[configKey];
           
           // Handle material arrays
           if (Array.isArray(mesh.material)) {
               mesh.material = mesh.material[0];
           }
           
           const material = mesh.material as THREE.MeshPhysicalMaterial;
           if (config) {
               mesh.visible = config.visible;
               if (config.objectTransform) {
                   mesh.position.set(...config.objectTransform.position);
                   mesh.rotation.set(
                       THREE.MathUtils.degToRad(config.objectTransform.rotation[0]),
                       THREE.MathUtils.degToRad(config.objectTransform.rotation[1]),
                       THREE.MathUtils.degToRad(config.objectTransform.rotation[2])
                   );
                   mesh.scale.set(
                       config.objectTransform.scale[0] * (config.objectTransform.mirrorX ? -1 : 1),
                       config.objectTransform.scale[1] * (config.objectTransform.mirrorY ? -1 : 1),
                       config.objectTransform.scale[2] * (config.objectTransform.mirrorZ ? -1 : 1)
                   );
               } else {
                   mesh.position.set(0, 0, 0);
                   mesh.rotation.set(0, 0, 0);
                   mesh.scale.set(1, 1, 1);
               }
               if (config.material) {
                   material.color.set(config.material.color);
                   material.metalness = config.material.metalness;
                   material.roughness = config.material.roughness;
                   material.transmission = config.material.transmission;
                   material.opacity = config.material.opacity;
                   material.transparent = config.material.opacity < 1 || config.material.transmission > 0;
                   material.clearcoat = config.material.clearcoat;
                   material.ior = config.material.ior;
               }
               if (config.textureUrl) {
                    if (material.userData.currentTextureUrl !== config.textureUrl) {
                        new THREE.TextureLoader().load(config.textureUrl, (tex) => {
                            tex.colorSpace = THREE.SRGBColorSpace;
                            tex.channel = 0; // Fix uvundefined error
                            material.map = tex;
                            material.needsUpdate = true;
                            material.userData.currentTextureUrl = config.textureUrl;
                        });
                    }
               } else {
                   material.map = null;
                   material.userData.currentTextureUrl = null;
               }
           } else {
               mesh.visible = true; 
               material.side = THREE.DoubleSide; 
               mesh.position.set(0, 0, 0);
               mesh.rotation.set(0, 0, 0);
               mesh.scale.set(1, 1, 1);
           }
       }
    });
  }, [meshConfigs, obj, modelData.id]);

  useFrame(() => {
      if (!obj) return;
      obj.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
              const mesh = child as THREE.Mesh;
              const configKey = `${modelData.id}:${mesh.name}`;
              const config = meshConfigs[configKey];
              // Handle material arrays
              const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshPhysicalMaterial;
              
              if (mat && mat.map && config) {
                  const tex = mat.map;
                  const t = config.transform;
                  tex.offset.set(t.offsetX, t.offsetY);
                  tex.repeat.set(t.repeatX * (t.flipX ? -1 : 1), t.repeatY);
                  tex.rotation = t.rotation * (Math.PI / 180);
                  tex.center.set(0.5, 0.5);
                  if (tex.flipY !== t.flipY) { tex.flipY = t.flipY; tex.needsUpdate = true; }
                  if (tex.wrapS !== t.wrapS) { tex.wrapS = t.wrapS as THREE.Wrapping; tex.needsUpdate = true; }
                  if (tex.wrapT !== t.wrapT) { tex.wrapT = t.wrapT as THREE.Wrapping; tex.needsUpdate = true; }
              }
          }
      });
  });

  const t = modelData.transform;
  return obj ? (
    <group
      position={t.position}
      rotation={[THREE.MathUtils.degToRad(t.rotation[0]), THREE.MathUtils.degToRad(t.rotation[1]), THREE.MathUtils.degToRad(t.rotation[2])]}
      scale={[t.scale[0] * (t.mirrorX ? -1 : 1), t.scale[1] * (t.mirrorY ? -1 : 1), t.scale[2] * (t.mirrorZ ? -1 : 1)]}
      visible={t.visible}
      userData={{ id: modelData.id }}
    >
        <primitive 
            object={obj} 
            onPointerDown={(e: any) => { 
                if (transformRef?.current && (transformRef.current.dragging || transformRef.current.axis !== null)) {
                    return;
                }
                e.stopPropagation(); 
                onMeshSelect(`${modelData.id}:${e.object.name}`); 
                onSelectObject(modelData.id);
            }} 
            onPointerMissed={() => {
                if (transformRef?.current && (transformRef.current.dragging || transformRef.current.axis !== null)) {
                    return;
                }
                onMeshSelect(null);
            }} 
        />
    </group>
  ) : null;
};

const SceneContent: React.FC<SceneProps> = ({ 
  models, groups, transformMode, lighting, cameraConfig, renderConfig, meshConfigs, onMeshSelect, selectedMeshName, selectedObjectId, onSelectObject, setGlRef, onMeshesLoaded, cameraStateRef, initialCameraState, onObjectTransformChange, onInteractStart, frameKey, cameraView, viewportSize
}) => {
  const { gl, scene, camera, controls } = useThree();
  const composerRef = useRef<any>(null);

  useEffect(() => { 
    setGlRef(gl, scene, camera, composerRef.current); 
    return () => setGlRef(null); 
  }, [gl, scene, camera, setGlRef, renderConfig.enablePostProcessing]);
  
  // Handle Focus
  useFrame((state) => {
    state.scene.environmentRotation.set(0, lighting.environmentRotation * (Math.PI / 180), 0);
    state.scene.backgroundRotation.set(0, lighting.environmentRotation * (Math.PI / 180), 0);
    state.scene.backgroundBlurriness = lighting.backgroundBlur;
  });

  useEffect(() => {
      if (frameKey === undefined || !controls) return;
      
      const targetId = selectedMeshName || selectedObjectId;
      
      // Use a small timeout to ensure scene is ready if objects were just added
      const timeoutId = setTimeout(() => {
          let targetObj: THREE.Object3D | undefined;
          
          if (targetId) {
              scene.traverse(obj => {
                  if (obj.userData.id === targetId) targetObj = obj;
              });
          } else {
              // If no target selected, focus on all models in the scene
              // We create a group of all models to get their combined bounding box
              const modelsGroup = new THREE.Group();
              scene.traverse(obj => {
                  // Only include models/meshes that are part of the user content
                  if (obj.userData.id && (obj as any).isGroup || (obj as any).isMesh) {
                      // Avoid including the grid or other helper objects
                      if (!obj.name.includes('Grid') && !obj.name.includes('Helper')) {
                          modelsGroup.add(obj.clone());
                      }
                  }
              });
              if (modelsGroup.children.length > 0) {
                  targetObj = modelsGroup;
              } else {
                  // Fallback to scene if no models found
                  targetObj = scene;
              }
          }

          if (targetObj) {
              const orbit = controls as any;
              const box = new THREE.Box3().setFromObject(targetObj);
              if (box.isEmpty()) return;

              const center = new THREE.Vector3();
              box.getCenter(center);
              const size = new THREE.Vector3();
              box.getSize(size);

              const maxDim = Math.max(size.x, size.y, size.z);
              const fov = (camera as THREE.PerspectiveCamera).fov * (Math.PI / 180);
              // Calculate distance to fit 50% of the viewport (increased divisor from 0.7 to 1.0)
              const distance = Math.abs(maxDim / 2 / Math.tan(fov / 2)) / 0.5;

              const direction = new THREE.Vector3().subVectors(camera.position, orbit.target).normalize();
              const newPos = center.clone().add(direction.multiplyScalar(distance));

              camera.position.copy(newPos);
              orbit.target.copy(center);
              orbit.update();
          }
      }, 50);

      return () => clearTimeout(timeoutId);
  }, [frameKey, controls, camera, scene]);

  useEffect(() => {
      if (!cameraView || !controls) return;
      
      const orbit = controls as any;
      const distance = camera.position.distanceTo(orbit.target) || 10;
      const target = orbit.target.clone();
      let newPos = new THREE.Vector3();
      
      switch(cameraView.type) {
          case 'front': newPos.set(target.x, target.y, target.z + distance); break;
          case 'back': newPos.set(target.x, target.y, target.z - distance); break;
          case 'left': newPos.set(target.x - distance, target.y, target.z); break;
          case 'right': newPos.set(target.x + distance, target.y, target.z); break;
          case 'top': newPos.set(target.x, target.y + distance, target.z); break;
          case 'bottom': newPos.set(target.x, target.y - distance, target.z); break;
      }
      
      camera.position.copy(newPos);
      orbit.update();
  }, [cameraView, controls, camera]);

  const [selectedObject, setSelectedObject] = useState<THREE.Object3D | undefined>(undefined);
  const isDraggingRef = useRef(false);
  const transformRef = useRef<any>(null);

  // Sync selected object for TransformControls
  useEffect(() => {
    const targetId = selectedMeshName || selectedObjectId;
    if (!targetId) { setSelectedObject(undefined); return; }
    
    let found: THREE.Object3D | undefined;
    scene.traverse(obj => {
        if (obj.userData.id === targetId) found = obj;
    });
    setSelectedObject(found);
  }, [selectedObjectId, selectedMeshName, scene, models, groups, meshConfigs]);

  return (
    <>
      <color attach="background" args={[lighting.backgroundColor]} />
      <Html fullscreen style={{ pointerEvents: 'none' }}>
        <div className="absolute top-4 left-4 flex flex-col gap-1.5 select-none">
          {selectedMeshName && (
            <div className="flex items-center gap-2 bg-blue-500/20 backdrop-blur-sm px-2 py-1 rounded border border-blue-500/30">
              <span className="text-[10px] font-bold text-blue-400 uppercase tracking-wider">Mesh:</span>
              <span className="text-[10px] text-gray-200 font-mono">{selectedMeshName.split(':')[1]}</span>
            </div>
          )}
        </div>
      </Html>
      <CameraTracker stateRef={cameraStateRef} />
      <CameraRig config={cameraConfig} lightIntensity={lighting.cameraLightIntensity} initialState={initialCameraState} />
      <ambientLight intensity={lighting.ambientIntensity} />
      <directionalLight position={lighting.directionalPosition} intensity={lighting.directionalIntensity} color={lighting.directionalColor} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0001} shadow-radius={lighting.directionalShadowBlur} />
      <directionalLight position={lighting.fillPosition} intensity={lighting.fillIntensity} color={lighting.fillColor} />
      {lighting.envEnabled && (
        <Suspense fallback={null}>
          {lighting.environmentUrl?.startsWith('blob:') ? (
            <BlobEnvironment 
              url={lighting.environmentUrl} 
              background={lighting.backgroundVisible} 
              blur={lighting.backgroundBlur} 
              rotation={lighting.environmentRotation}
            />
          ) : (
            <Environment 
              {...(lighting.environmentUrl ? { files: lighting.environmentUrl } : 
                   ['rim_light', 'top_light'].includes(lighting.environmentPreset) ? 
                   { files: `https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/${lighting.environmentPreset === 'rim_light' ? 'studio_small_03_2k' : 'studio_small_03_2k'}.hdr` } : 
                   { preset: lighting.environmentPreset as any })}
              background={lighting.backgroundVisible} 
              blur={lighting.backgroundBlur} 
            />
          )}
        </Suspense>
      )}
      <RenderEffects ref={composerRef} config={renderConfig} />
      <ContactShadows opacity={lighting.groundShadowOpacity} scale={30} blur={lighting.groundShadowBlur} far={5} resolution={1024} color="#000000" />
      {lighting.gridVisible && <Grid infiniteGrid fadeDistance={50} fadeStrength={2} sectionColor="#444" sectionThickness={1} cellColor="#2a2a2a" cellThickness={0.5} position={[0, -0.01, 0]} args={[20, 20]} />}
      
      <Suspense fallback={null}>
        <group onPointerMissed={() => {
            if (transformRef?.current && (transformRef.current.dragging || transformRef.current.axis !== null)) {
                return;
            }
            onSelectObject(null);
            onMeshSelect(null);
        }}>
          <group>
            {/* Render Groups */}
            {groups.map(group => (
                <group 
                  key={group.id} 
                  userData={{ id: group.id }}
                  position={group.transform.position}
                  rotation={[THREE.MathUtils.degToRad(group.transform.rotation[0]), THREE.MathUtils.degToRad(group.transform.rotation[1]), THREE.MathUtils.degToRad(group.transform.rotation[2])]}
                  scale={[group.transform.scale[0], group.transform.scale[1], group.transform.scale[2]]}
                  visible={group.transform.visible}
                >
                    {models.filter(m => m.groupId === group.id).map(model => (
                          <Model 
                              key={model.id}
                              modelData={model} 
                              meshConfigs={meshConfigs} 
                              onMeshSelect={onMeshSelect} 
                              onMeshesLoaded={onMeshesLoaded} 
                              onSelectObject={onSelectObject}
                              transformRef={transformRef}
                          />
                    ))}
                </group>
            ))}
            {/* Render Ungrouped Models */}
            {models.filter(m => !m.groupId).map(model => (
                  <Model 
                      key={model.id}
                      modelData={model} 
                      meshConfigs={meshConfigs} 
                      onMeshSelect={onMeshSelect} 
                      onMeshesLoaded={onMeshesLoaded} 
                      onSelectObject={onSelectObject}
                      transformRef={transformRef}
                  />
            ))}
          </group>
        </group>
      </Suspense>

      {selectedObject && selectedObject.parent && (selectedObject as any).isObject3D && selectedObjectId && (
        <TransformControls 
          ref={transformRef}
          object={selectedObject} 
          mode={transformMode} 
          size={0.8}
          onMouseDown={() => { 
              isDraggingRef.current = true; 
              onInteractStart?.();
          }}
          onMouseUp={() => { isDraggingRef.current = false; }}
          onObjectChange={() => {
              const targetId = selectedMeshName || selectedObjectId;
              if (onObjectTransformChange && selectedObject && targetId) {
                  // Ensure object is still valid and has matrices
                  if (!selectedObject.parent || !selectedObject.matrixWorld) return;
                  
                  onObjectTransformChange(targetId, {
                      position: selectedObject.position.toArray() as [number, number, number],
                      rotation: [THREE.MathUtils.radToDeg(selectedObject.rotation.x), THREE.MathUtils.radToDeg(selectedObject.rotation.y), THREE.MathUtils.radToDeg(selectedObject.rotation.z)],
                      scale: [
                          Math.abs(selectedObject.scale.x), 
                          Math.abs(selectedObject.scale.y), 
                          Math.abs(selectedObject.scale.z)
                      ],
                      mirrorX: selectedObject.scale.x < 0,
                      mirrorY: selectedObject.scale.y < 0,
                      mirrorZ: selectedObject.scale.z < 0,
                      visible: selectedObject.visible
                  });
              }
          }}
        />
      )}
      <OrbitControls makeDefault enableDamping={true} />
    </>
  );
};

const Scene: React.FC<SceneProps> = (props) => {
  return (
    <Canvas shadows="soft" dpr={[1, 2]} camera={{ position: [0, 3, 6], fov: 40, far: 100000 }} gl={{ preserveDrawingBuffer: true, antialias: true, alpha: true }}>
      <SceneContent {...props} />
    </Canvas>
  );
};

export default Scene;
