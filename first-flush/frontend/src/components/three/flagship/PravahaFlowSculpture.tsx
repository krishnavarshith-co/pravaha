"use client";
/* Three owns mutable GPU uniforms and camera state. */
/* eslint-disable react-hooks/immutability */
import React, { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { AdaptiveDpr, ContactShadows, MeshTransmissionMaterial, OrbitControls, Environment, useEnvironment } from "@react-three/drei";
import { useUIPreferences } from "@/lib/ui-preferences";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { RendererLifecycle } from "./RendererLifecycle";

/** Closed, variable-section ribbon: a single curling sheet with real optical thickness.
 * Original procedural artwork, not a hydraulic or fluid simulation. */
function createFlowShell() {
  const spine = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-5.8, .12, .3), new THREE.Vector3(-3.3, .95, .25),
    new THREE.Vector3(-.7, .66, .1), new THREE.Vector3(1.8, 1.08, 0),
    new THREE.Vector3(3.3, 2.85, 0), new THREE.Vector3(3.1, 5.05, 0),
    new THREE.Vector3(1.25, 6.45, 0), new THREE.Vector3(-.7, 6.1, .1),
    new THREE.Vector3(-1.8, 4.95, .2),
  ]);
  const rows = 180, columns = 64, positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const u = i / rows, c = spine.getPoint(u), t = spine.getTangent(u);
    const normal = new THREE.Vector3(-t.y, t.x, 0).normalize();
    const taper = .008 + Math.pow(Math.sin(Math.PI * u), .72);
    const width = (.8 + .40 * Math.sin(u * Math.PI)) * taper;
    const thickness = (.46 + .22 * Math.sin(u * Math.PI * 2) ** 2) * taper;
    for (let j = 0; j <= columns; j++) {
      const v = j / columns * Math.PI * 2;
      // Lobed cross-section and a gradual twist create polished, volumetric folds.
      const flute = 1 + .20 * Math.cos(v * 3 + u * 5) + .075 * Math.sin(v * 5 - u * 8);
      const cross = Math.sin(v) * thickness * flute;
      const depth = Math.cos(v) * width * flute;
      const twist = .35 * Math.sin(u * Math.PI * 2 - .4);
      const radial = cross * Math.cos(twist) - depth * Math.sin(twist);
      positions.push(c.x + normal.x * radial, c.y + normal.y * radial, c.z + cross * Math.sin(twist) + depth * Math.cos(twist));
      uvs.push(u, j / columns);
      if (i < rows && j < columns) {
        const a = i * (columns + 1) + j, b = a + columns + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  // Cap both tapered ends so transmission traverses a closed volume.
  for (const end of [0, 1]) {
    const c = spine.getPoint(end), center = positions.length / 3;
    positions.push(c.x,c.y,c.z); uvs.push(end,.5);
    const offset = end === 0 ? 0 : rows*(columns+1);
    for (let j=0;j<columns;j++) {
      if (end === 0) indices.push(center,offset+j,offset+j+1);
      else indices.push(center,offset+j+1,offset+j);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  return geometry;
}

export function PravahaFlowSculpture({ paused = false, lowPower = false }: { paused?: boolean; rainfall?: number; lowPower?: boolean }) {
  const { gl } = useThree();
  const sourceStudio = useEnvironment({files:"/assets/flagship/studio_small_07_1k.hdr"});
  // Raise the studio's black sweep to warm porcelain while retaining HDR softbox highlights.
  const studio = useMemo(()=>{
    const texture=sourceStudio.clone();
    const image=sourceStudio.image as {data:Uint16Array;width:number;height:number};
    const source=image.data;
    const data=new Uint16Array(source.length);
    for(let i=0;i<source.length;i++) {
      const value=THREE.DataUtils.fromHalfFloat(source[i]);
      data[i]=THREE.DataUtils.toHalfFloat(i%4===3?value:.12+value*.88);
    }
    texture.source=new THREE.Source({...image,data});texture.needsUpdate=true;
    return texture;
  },[sourceStudio]);
  useEffect(()=>()=>studio.dispose(),[studio]);
  const { preferences } = useUIPreferences();
  const time = useRef({ value: 0 });
  const droplets = useRef<THREE.Group>(null);
  const shell = useMemo(() => createFlowShell(), []);
  const glass = useMemo(() => {
    const material = new THREE.MeshPhysicalMaterial({
      color: "#DBF6EC", transmission: .88, thickness: .2, ior: 1.48,
      roughness: .055, metalness: 0, clearcoat: 1, clearcoatRoughness: .045,
      attenuationColor: new THREE.Color("#6AAB99"), attenuationDistance: 5,
      envMapIntensity: 1.15, side: THREE.FrontSide,
    });
    material.onBeforeCompile = shader => {
      shader.uniforms.uFlowTime = time.current;
      shader.vertexShader = 'uniform float uFlowTime;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
        vec3 transformed = vec3(position);
        transformed += normal * sin(uv.x * 24.0 - uFlowTime * 0.65) * sin(uv.x * 3.14159) * 0.018;
      `);
    };
    material.customProgramCacheKey = () => "coastal-atelier-flow-shell-v1";
    return material;
  }, []);
  useEffect(() => { gl.domElement.dataset.environmentStatus = "ready"; gl.domElement.dataset.sculptureReady = "true"; gl.domElement.dataset.facadeReady = "true"; }, [gl]);
  useEffect(() => () => { shell.dispose(); glass.dispose(); }, [shell, glass]);
  useFrame((_, dt) => {
    if (paused) return;
    time.current.value += Math.min(dt, .05);
    droplets.current?.children.forEach((drop, i) => {
      drop.position.y = drop.userData.baseY + Math.sin(time.current.value * .5 + i) * .065;
    });
  });
  return <>
    <RendererLifecycle/>

    <ambientLight intensity={.65}/>
    <directionalLight position={[-6, 12, 8]} intensity={3} color="#FFF3DC"/>
    <Environment map={sourceStudio} environmentIntensity={1.5}/>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.54,0]}>
      <planeGeometry args={[40,35]}/>
      <meshStandardMaterial color="#F6F3ED" transparent opacity={.15} roughness={.24} depthWrite={false}/>
    </mesh>
    <ArtisticCaustics/>

    <ContactShadows position={[0,-.53,0]} opacity={.25} scale={18} blur={2.8} far={8} resolution={lowPower ? 128 : 256} frames={1} color="#304C49"/>
    <group position={[0, -.4, 0]} scale={[1.15,1,1]}>
      <mesh geometry={shell}>
        <MeshTransmissionMaterial
          background={studio}
          backside={!lowPower}
          samples={lowPower || preferences.renderingQuality === "performance" ? 2 : 6}
          resolution={lowPower ? 256 : preferences.renderingQuality === "cinematic" ? 768 : 512}
          backsideResolution={128}
          thickness={.9}
          backsideThickness={.4}
          roughness={.025}
          transmission={1}
          ior={1.48}
          color="#F7FFFC"
          attenuationColor="#8BC1AE"
          attenuationDistance={20}
          chromaticAberration={lowPower ? 0.015 : .035}
          anisotropicBlur={lowPower ? 0 : .015}
          clearcoat={1}
          envMapIntensity={3}
        />
      </mesh>
      <group ref={droplets}>
        {Array.from({length: 9}, (_, i) => {
          const x = -2.4 - Math.sin(i * 1.6) * .8, y = 2.4 + i * .45, z = Math.sin(i * 2.1) * .8;
          return <mesh key={i} position={[x, y, z]} scale={.065 + (i % 3) * .022} material={glass} userData={{baseY: y}}>
            <icosahedronGeometry args={[1, 3]}/>
          </mesh>;
        })}
      </group>
    </group>
    <AdaptiveDpr pixelated />
  </>;
}

function ArtisticCaustics() {
  const geometry = useMemo(() => new THREE.PlaneGeometry(17,11), []);
  const material = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 vUv; void main(){vec2 p=(vUv-.5)*2.;float a=0.;for(int i=0;i<5;i++){float f=float(i);float arc=length(vec2(p.x*.72+sin(f*2.)*.16,p.y*1.7+cos(f)*.18));float line=exp(-pow((arc-(.42+f*.035))*(65.+f*9.),2.));a+=line;}float fade=exp(-dot(p,p)*2.5);gl_FragColor=vec4(1.,.91,.70,clamp(a*.3*fade,0.,.45));}`,
  }), []);
  useEffect(()=>()=>{geometry.dispose();material.dispose();},[geometry,material]);
  return <mesh geometry={geometry} material={material} rotation={[-Math.PI/2,0,0]} position={[0,-.51,.3]}/>;
}

export function SculptureCamera({ paused, reset = 0, onManual }: { paused: boolean; reset?: number; onManual?: () => void }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const manual = useRef(false), elapsed = useRef(0);
  const goal = useRef(new THREE.Vector3());
  const { size, camera, gl, invalidate } = useThree();
  useEffect(() => {
    const k = Math.max(.85, .92 / (size.width / Math.max(1, size.height)));
    goal.current.set(2.6 * k, 5.1 * k, 15.6 * k);
    camera.position.copy(goal.current);
    controls.current?.target.set(-.6, 2.6, 0);
    controls.current?.update(); manual.current = false; invalidate();
  }, [size.width, size.height, reset, camera, invalidate]);
  useFrame((state, dt) => {
    if (!paused && !manual.current && controls.current) {
      elapsed.current += dt;
      camera.position.x = goal.current.x + Math.sin(elapsed.current * .12) * .5 + state.pointer.x * .15;
      controls.current.update();
    }
    gl.domElement.dataset.camera = camera.position.toArray().map(n => n.toFixed(2)).join(",");
  });
  return <OrbitControls ref={controls} enableDamping={!paused} dampingFactor={.07} minDistance={8} maxDistance={26} minPolarAngle={.35} maxPolarAngle={Math.PI*.48} enablePan rotateSpeed={.5} zoomSpeed={.55} onStart={() => { manual.current = true; onManual?.(); }}/ >;
}
