"use client";
import React, { Component, Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Canvas } from "@react-three/fiber";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Box, Layers, ChartNoAxesCombined, Pause, Play, RotateCcw, Expand, Minimize2, ArrowRight, Clock, ShieldCheck } from "lucide-react";
import { CoastalDistrict, DistrictCamera, type DistrictLayer } from "@/components/three/flagship/CoastalDistrict";
import { LowPowerFrameDriver } from "@/components/three/CatchmentSceneObjects";
import { type ComputedStationRisk, type RiskCategory } from "@/lib/catchment-twin-data";
import { useUIPreferences, useRenderingProfile } from "@/lib/ui-preferences";
import { getWebGLCapability } from "@/lib/webgl-capability";
import { riskPalette } from "@/lib/palette";
import { RiskStatusBadge } from "@/components/ui/LiquidGlass";
import type { AnalyticsSummary, ForecastPoint, MonitoringLocation, RiskAssessment } from "@/lib/types";

class TwinBoundary extends Component<{children: React.ReactNode}, {failed:boolean}> {
  state = {failed:false};
  static getDerivedStateFromError() { return {failed:true}; }
  render() { return this.state.failed ? <div className="operations-fallback"><p>Interactive 3D is unavailable on this device.</p><Link href="/digital-twin" className="btn-secondary">Open accessible map & station list</Link></div> : this.props.children; }
}

export default function CoastalOperations({locations, risks, forecasts, analytics, onDetails, rainfall = 0}: {
  locations: MonitoringLocation[]; risks: Map<string,RiskAssessment>; forecasts: ForecastPoint[];
  analytics: AnalyticsSummary | null; onDetails: (location: MonitoringLocation) => void; rainfall?: number;
}) {
  const {preferences, systemReduced} = useUIPreferences();
  const rendering = useRenderingProfile();
  const [webglSupported] = useState(() => getWebGLCapability().supported);
  const [layer, setLayer] = useState<DistrictLayer>("environment");
  const [selected, setSelected] = useState<string | null>(null);
  const [paused, setPaused] = useState(false), [active, setActive] = useState(true), [reset, setReset] = useState(0), [fullscreen, setFullscreen] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let inView = true;
    const sync = () => setActive(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {inView = entry.isIntersecting; sync();});
    if(stage.current) observer.observe(stage.current);
    const fs = () => setFullscreen(document.fullscreenElement === stage.current);
    document.addEventListener('visibilitychange', sync); document.addEventListener('fullscreenchange',fs);
    return () => {observer.disconnect();document.removeEventListener('visibilitychange',sync);document.removeEventListener('fullscreenchange',fs);};
  }, []);
  const stopped = paused || !active || preferences.reduceMotion || systemReduced;
  const sceneRisks = useMemo(() => {
    const map = new Map<string,ComputedStationRisk>();
    risks.forEach((r,id) => {
      if(r.risk_category && r.total_risk_score != null) map.set(id,{totalScore:r.total_risk_score, category:r.risk_category as RiskCategory, factors:[],missingWarnings:r.missing_data_warnings,primaryDrivers:[],recommendedAction:'Review latest field evidence before planning.',safetyLockout:false});
    });return map;
  }, [risks]);
  const ranked = [...locations].sort((a,b)=>(risks.get(b.id)?.total_risk_score ?? -1)-(risks.get(a.id)?.total_risk_score ?? -1));
  const station = locations.find(l=>l.id===selected) ?? ranked[0];
  const risk = station ? risks.get(station.id) : undefined;
  const chart = forecasts.filter(f=>f.data_kind !== 'observed').map(f=>({time:new Date(f.forecast_time).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'}), rain:f.precipitation_mm}));
  const categories = ['low','moderate','high','critical','unassessed'];
  const counts = categories.map(category => locations.filter(l=>(risks.get(l.id)?.risk_category || 'unassessed')===category).length);
  const total = locations.length;
  let end = 0;
  const ring = categories.map((c,i) => {const start = end;end += total ? counts[i]/total*100 : 0; return `${riskPalette[c]} ${start}% ${end}%`;}).join(',');
  const facts = [
    ['Rainfall intensity',risk?.rainfall_intensity_mm_hr == null ? null : Math.min(1,risk.rainfall_intensity_mm_hr/50)],
    ['Antecedent dry days',risk?.antecedent_dry_days == null ? null : Math.min(1,risk.antecedent_dry_days/30)],
    ['Plastic accumulation',risk?.historical_plastic_score],
    ['Drainage condition',risk?.drainage_condition_score],
  ] as const;
  return <>
    <section className="operations-overview" aria-label="Interactive catchment overview">
      <div className="operations-stage" ref={stage}>
        <TwinBoundary>{webglSupported ? <Suspense fallback={<div className="operations-fallback" role="status">Preparing the coastal district…</div>}>
          <Canvas shadows={rendering.shadows} dpr={rendering.dpr} frameloop={stopped || rendering.lowPower ? "demand" : "always"} camera={{position:[64,74,99],fov:42,near:.2,far:700}} gl={{antialias:true,powerPreference:'high-performance'}}>
            <LowPowerFrameDriver active={Boolean(rendering.lowPower && !stopped)}/>
            <CoastalDistrict paused={stopped} rainfall={rainfall} layer={layer} markers selected={station?.id} risks={sceneRisks} lowPower={rendering.lowPower} onSelect={id=>{if(locations.some(l=>l.id===id))setSelected(id);}}/>
            <DistrictCamera paused={stopped} reset={reset}/>
          </Canvas>
        </Suspense> : <div className="operations-fallback"><p>Interactive 3D is unavailable on this device.</p><Link href="/digital-twin" className="btn-secondary">Open accessible map & station list</Link></div>}</TwinBoundary>
        <div className="operations-stage-toolbar">
          <div className="operations-layers" role="group" aria-label="Command Center 3D layers">
            {([['environment','Environmental View',Box],['infrastructure','Infrastructure View',Layers],['risk','Risk Intelligence',ChartNoAxesCombined]] as const).map(([id,label,Icon])=><button key={id} aria-pressed={layer===id} onClick={()=>setLayer(id)}><Icon size={16}/><span>{label}</span></button>)}
          </div>
          <div className="operations-camera">
            <button aria-label={paused?'Play overview':'Pause overview'} disabled={preferences.reduceMotion||systemReduced} onClick={()=>setPaused(!paused)}>{paused?<Play size={16}/>:<Pause size={16}/>}</button>
            <button aria-label="Reset overview camera" onClick={()=>setReset(reset+1)}><RotateCcw size={16}/></button>
            <button aria-label={fullscreen?'Exit overview fullscreen':'Fullscreen overview'} onClick={async()=>{if(document.fullscreenElement)await document.exitFullscreen();else await stage.current?.requestFullscreen?.();}}>{fullscreen?<Minimize2 size={16}/>:<Expand size={16}/>}</button>
          </div>
        </div>
        <div className="operations-station-picker" aria-label="Select monitored station">{locations.map(l=><button key={l.id} aria-pressed={station?.id===l.id} onClick={()=>setSelected(l.id)}>{l.location_id.replace('MUM-','')}</button>)}</div>
        <div className="operations-scene-caption"><Layers size={15}/> {layer==='infrastructure'?'Stormwater drainage network':'Mumbai-inspired coastal district'} · Conceptual</div>
      </div>
      <aside className="operations-inspector">
        <div className="operations-inspector-heading"><p className="eyebrow">Station intelligence</p><h2>{station?.location_id.replace('MUM-','') || 'No stations'}</h2><p>{station?.name || 'Connect monitoring data to begin.'}</p></div>
        <RiskStatusBadge category={risk?.risk_category} score={risk?.total_risk_score}/>
        <p className="operations-risk-note">Persisted weighted heuristic · Not a prediction probability</p>
        <h3>Risk factors <span>Normalized inputs</span></h3>
        <div className="operations-factors">{facts.map(([label,value])=><div key={label}><div><span>{label}</span><strong>{value==null?'Missing':value.toFixed(2)}</strong></div><div className="operations-factor-track"><span style={{width:value==null?'0%':`${Math.max(0,Math.min(1,value))*100}%`,background:riskPalette[risk?.risk_category||'unassessed']}}/></div></div>)}</div>
        {risk?.missing_data_warnings?.length ? <p className="operations-risk-note">{risk.missing_data_warnings.length} missing-data warning(s). Open details to review.</p>:null}
        <button className="btn-primary" disabled={!station} onClick={()=>station&&onDetails(station)}>View details & intervention <ArrowRight size={16}/></button>
        <Link href="/digital-twin" className="operations-full-twin">Open full Digital Twin <ArrowRight size={14}/></Link>
      </aside>
    </section>
    <section className="operations-insights" aria-label="Forecast and catchment insights">
      <div className="operations-planner glass-panel"><p className="eyebrow"><Clock size={15}/> RainClock · Intervention planner</p><h2>Act within<br/><em>the safe window.</em></h2><p>Compare crew capacity, travel and clearing time before approving a field response.</p><Link href="/rainclock" className="btn-secondary">Open operational planner <ArrowRight size={15}/></Link><span><ShieldCheck size={14}/> Human approval required before dispatch</span></div>
      <div className="operations-forecast glass-panel"><p className="eyebrow">Precipitation forecast <span>mm / hour</span></p><p className="operations-risk-note">{forecasts.length ? `${forecasts[0].source} · ${forecasts.some(f=>f.is_demo_data)?'Demonstration scenario':'Forecast data'}`:'Forecast unavailable'}</p><div className="operations-chart">{chart.length?<ResponsiveContainer width="100%" height="100%"><BarChart data={chart} margin={{top:10,right:8,bottom:0,left:-22}}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="time" minTickGap={32} tick={{fontSize:11,fill:'#65736D'}} axisLine={false} tickLine={false}/><YAxis tick={{fontSize:11,fill:'#65736D'}} axisLine={false} tickLine={false}/><Tooltip contentStyle={{background:'#FDFCF9',border:'1px solid #DDDCD3',borderRadius:10}} formatter={value=>[`${value} mm/hour`,'Precipitation']}/><Bar dataKey="rain" fill="#83A894" radius={[3,3,0,0]}/></BarChart></ResponsiveContainer>:<p>No forecast observations available.</p>}</div></div>
      <div className="operations-status glass-panel"><p className="eyebrow">Catchment status</p><div className="operations-status-body"><div className="operations-donut" style={{background:total?`conic-gradient(${ring})`:'#E5E1D7'}} role="img" aria-label={categories.map((c,i)=>`${counts[i]} ${c}`).join(', ')}><div><strong>{total}</strong><span>Locations</span></div></div><ul>{categories.map((c,i)=><li key={c}><span style={{background:riskPalette[c]}}/><span>{c==='unassessed'?'Unassessed':`${c} risk`}</span><strong>{counts[i]}</strong></li>)}</ul></div><p className="operations-risk-note">{analytics?.sites_with_missing_data ?? 0} site(s) have incomplete inputs.</p></div>
    </section>
  </>;
}
