"use client";
/* eslint-disable react-hooks/immutability -- Three owns the mutable canvas; lifecycle effects update only DOM status metadata. */
import {useEffect,useState} from "react";
import {useThree} from "@react-three/fiber";
import {Html} from "@react-three/drei";

/** Three restores its resources on context restoration; preserve the workspace and explain the pause. */
export function RendererLifecycle(){
 const {gl,invalidate}=useThree();const [lost,setLost]=useState(false);
 useEffect(()=>{
  const canvas=gl.domElement;
  const onLost=(event:Event)=>{event.preventDefault();canvas.dataset.renderStatus="reconnecting";setLost(true);};
  const onRestored=()=>{canvas.dataset.renderStatus="ready";setLost(false);invalidate();};
  canvas.dataset.renderStatus="ready";
  canvas.addEventListener("webglcontextlost",onLost);canvas.addEventListener("webglcontextrestored",onRestored);
  return()=>{
   canvas.removeEventListener("webglcontextlost",onLost);
   canvas.removeEventListener("webglcontextrestored",onRestored);
   gl.renderLists.dispose();
  };
 },[gl,invalidate]);
 return lost?<Html center><div role="status" className="rounded-2xl bg-porcelain p-5 text-sm text-ink-primary shadow-lg w-64">Reconnecting the 3D view… Your workspace remains available.</div></Html>:null;
}
