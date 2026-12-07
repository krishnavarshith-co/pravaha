"use client";
import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { EquirectangularReflectionMapping } from "three";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";

/** Optional lighting enhancement. A navigation-aborted fetch must not reject a
 * suspended renderer after unmount (WebKit reports that as an access error).
 * Direct scene lights remain usable if the local HDR cannot be read. */
export function LocalEnvironment({ file, intensity = 1 }: {file:string;intensity?:number}) {
  const { scene, gl, invalidate } = useThree();
  useEffect(() => {
    let mounted = true;
    const previous = scene.environment, previousIntensity = scene.environmentIntensity;
    const texture = new RGBELoader().load(file, loaded => {
      if (!mounted) { loaded.dispose(); return; }
      loaded.mapping = EquirectangularReflectionMapping;
      scene.environment = loaded;
      scene.environmentIntensity = intensity;
      gl.domElement.dataset.environmentStatus = 'ready';
      invalidate();
    }, undefined, () => {
      if (mounted) {
        gl.domElement.dataset.environmentStatus = 'direct-light-fallback';
        invalidate();
      }
    });
    return () => {
      mounted = false;
      if (scene.environment === texture) scene.environment = previous;
      scene.environmentIntensity = previousIntensity;
      texture.dispose();
    };
  }, [file, intensity, scene, gl, invalidate]);
  return null;
}
