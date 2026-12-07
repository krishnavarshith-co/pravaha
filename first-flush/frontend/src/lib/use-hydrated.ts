"use client";
import {useSyncExternalStore} from "react";
const subscribe=()=>()=>{};
/** Keep server-rendered form controls inert until React can preserve their input. */
export function useHydrated(){return useSyncExternalStore(subscribe,()=>true,()=>false);}
