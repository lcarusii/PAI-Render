import React from 'react';
import { EffectComposer, N8AO, Bloom, Vignette, Noise, ChromaticAberration, BrightnessContrast, HueSaturation } from '@react-three/postprocessing';
import { RenderConfig } from '../types';
import { BlendFunction } from 'postprocessing';
import * as THREE from 'three';

interface RenderEffectsProps {
  config: RenderConfig;
}

const RenderEffects = React.forwardRef<any, RenderEffectsProps>(({ config }, ref) => {
  if (!config.enablePostProcessing) return null;

  return (
    <EffectComposer ref={ref} multisampling={4} frameBufferType={THREE.HalfFloatType}>
      {config.ao ? (
        <N8AO 
            aoRadius={config.aoRadius} 
            intensity={config.aoIntensity} 
            color="black" 
        />
      ) : <></>}

      <BrightnessContrast
        brightness={config.brightness}
        contrast={config.contrast}
      />
      <HueSaturation
        saturation={config.saturation}
        hue={0}
      />

      {config.bloom ? (
        <Bloom 
            luminanceThreshold={config.bloomThreshold} 
            mipmapBlur 
            intensity={config.bloomIntensity} 
            radius={config.bloomRadius}
        />
      ) : <></>}

      {config.chromaticAberration ? (
          <ChromaticAberration 
            offset={new THREE.Vector2(config.chromaticAberrationOffset, config.chromaticAberrationOffset)} 
            radialModulation={false}
            modulationOffset={0}
          />
      ) : <></>}

      {config.noise ? (
        <Noise opacity={config.noiseOpacity} blendFunction={BlendFunction.OVERLAY} />
      ) : <></>}

      {config.vignette ? (
        <Vignette eskil={false} offset={config.vignetteOffset} darkness={config.vignetteDarkness} />
      ) : <></>}
    </EffectComposer>
  );
});

export default RenderEffects;