import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Shield, Radio, Crosshair, AlertTriangle, Cpu, Wind, Navigation, Zap, Globe, Maximize2, Activity, LogIn, LogOut, History, Database } from 'lucide-react';
import { DroneTarget, ThreatLevel } from './types';
import { auth, db, loginWithGoogle } from './firebase';
import { doc, onSnapshot, setDoc, collection, query, orderBy, limit, addDoc, Timestamp } from 'firebase/firestore';
import { onAuthStateChanged, User, signOut } from 'firebase/auth';

// Amharic Translations Logic
const i18n = {
  title: { en: "SKYGUARD V6.0", am: "ስካይ-ጋርድ V6.0" },
  subtitle: { en: "LIVE TACTICAL RADAR", am: "ቀጥታ የታክቲካል ራዳር" },
  jammer: { en: "HOME PROTECT", am: "መከላከያ" },
  status: { en: "SYSTEM STATUS", am: "የሲስተም ሁኔታ" },
  range: { en: "SCAN RANGE", am: "የፍተሻ ርቀት" },
  targets: { en: "LIVE AIRSPACE", am: "የአየር ክልል ሁኔታ" },
  protect: { en: "ACTIVATE JAMMER", am: "ማፈኛውን አስጀምር" },
  alert: { en: "THREAT ALERT", am: "የአደጋ ማስጠንቀቂያ" },
  antenna: { en: "USB ANTENNA", am: "ዩኤስቢ አንቴና" },
  source: { en: "DATA SOURCE", am: "የመረጃ ምንጭ" },
  protected: { en: "PROTECTED RADIUS", am: "የተጠበቀ ክልል" },
  sigint: { en: "SIGNAL INTEL", am: "የሲግናል መረጃ" },
  telemetry: { en: "ENVIRONMENTAL", am: "አካባቢያዊ መረጃ" }
};

// Components
const SignalLog = () => {
  const [logs, setLogs] = useState<string[]>([]);
  
  useEffect(() => {
    const interval = setInterval(() => {
      const hex = Math.random().toString(16).slice(2, 10).toUpperCase();
      const packet = `PKT_${hex}: [${(Math.random()*100).toFixed(0)}dBm] > FRQ:${(Math.random()*5).toFixed(2)}GHz`;
      setLogs(prev => [packet, ...prev].slice(0, 15));
    }, 800);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex flex-col h-full bg-black/40 border border-[#00ff41]/20 p-4 font-mono text-[9px] overflow-hidden">
      <div className="flex items-center gap-2 mb-4 border-b border-[#00ff41]/40 pb-2">
        <Activity className="w-3 h-3 animate-pulse" />
        <span className="font-black uppercase tracking-widest">{i18n.sigint.en}</span>
      </div>
      
      {/* Spectrum Visualizer */}
      <div className="h-12 flex items-end gap-[1px] mb-4 bg-[#00ff41]/5 p-1 border border-[#00ff41]/10">
        {Array.from({ length: 40 }).map((_, i) => (
          <motion.div 
            key={i}
            animate={{ height: `${Math.random() * 100}%` }}
            transition={{ duration: 0.1, repeat: Infinity, repeatType: "reverse" }}
            className="flex-1 bg-[#00ff41]/30"
          />
        ))}
      </div>

      <div className="space-y-2 opacity-60">
        {logs.map((log, idx) => (
          <div key={idx} className="flex gap-2">
            <span className="text-[#00ff41]/40">[{new Date().toLocaleTimeString()}]</span>
            <span className={idx === 0 ? "text-[#00ff41]" : ""}>{log}</span>
          </div>
        ))}
        <div className="animate-pulse">_ DATA_STREAMING...</div>
      </div>
    </div>
  );
};

const RadarDisplay = ({ targets, range, isJamming, dataSource }: { targets: DroneTarget[], range: number, isJamming: boolean, dataSource: 'SIM' | 'HARDWARE' }) => {
  const [sweepAngle, setSweepAngle] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setSweepAngle(prev => (prev + 3) % 360);
    }, 16);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="relative w-full aspect-square max-w-[600px] border-2 border-[#00ff41]/40 rounded-full flex items-center justify-center overflow-hidden radar-gradient shadow-[0_0_80px_rgba(0,255,65,0.15)]" id="radar-display">
      
      {/* Jammer Protective Field */}
      <AnimatePresence>
        {isJamming && (
          <motion.div 
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: [0, 1.2], opacity: [0.5, 0] }}
            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
            className="absolute bg-red-500/10 rounded-full border border-red-500/30 z-10 w-full h-full"
          />
        )}
      </AnimatePresence>

      {/* Target Points */}
      <div className="absolute inset-0">
        {targets.map(target => {
          const angleRad = (target.bearing - 90) * (Math.PI / 180);
          const normalizedDist = Math.max(2, (target.distance / range) * 48); 
          const x = 50 + normalizedDist * Math.cos(angleRad);
          const y = 50 + normalizedDist * Math.sin(angleRad);
          
          // Tactical Prediction Vector
          const predDist = Math.max(2, ((target.distance - 2) / range) * 48);
          const px = 50 + predDist * Math.cos(angleRad);
          const py = 50 + predDist * Math.sin(angleRad);
          const signalStrength = Math.max(10, 100 - (target.distance / range) * 100);

          return (
            <React.Fragment key={target.id}>
              <svg className="absolute inset-0 w-full h-full pointer-events-none">
                 <line x1={`${x}%`} y1={`${y}%`} x2={`${px}%`} y2={`${py}%`} stroke={target.threatLevel === ThreatLevel.CRITICAL ? '#ef4444' : '#00ff41'} strokeWidth="1" strokeDasharray="3,3" opacity="0.3" />
              </svg>
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                style={{ left: `${x}%`, top: `${y}%` }}
                className="absolute z-20"
              >
              <div className={`w-3 h-3 -ml-1.5 -mt-1.5 rounded-full ${
                target.threatLevel === ThreatLevel.CRITICAL ? 'bg-red-500 shadow-[0_0_15px_red]' : 
                target.threatLevel === ThreatLevel.HIGH ? 'bg-orange-500 shadow-[0_0_10px_orange]' :
                'bg-[#00ff41] shadow-[0_0_10px_#00ff41]'
              } relative`}>
                <div className="absolute inset-0 animate-ping opacity-20 bg-inherit rounded-full" />
              </div>

              <div className="absolute top-4 left-4 text-[9px] whitespace-nowrap bg-black/95 p-2 border border-[#00ff41]/40 backdrop-blur-md z-50 rounded-sm border-l-4">
                <div className="font-bold flex items-center justify-between gap-4 mb-1">
                  <div className="flex items-center gap-1">
                    <div className={`w-1.5 h-1.5 rounded-full ${target.threatLevel === ThreatLevel.CRITICAL ? 'bg-red-500 animate-pulse' : 'bg-[#00ff41]'}`} />
                    {target.type} 
                  </div>
                  <span className="text-[10px]">{target.countryCode}</span>
                </div>
                <div className="grid grid-cols-2 gap-x-3 opacity-80 font-mono text-[8px]">
                  <span>DIST: {target.distance.toFixed(1)}km</span>
                  <span>ALT: {target.altitude}ft</span>
                  <span>SIG: {signalStrength.toFixed(0)}%</span>
                  <span className={target.threatLevel === ThreatLevel.CRITICAL ? 'text-red-400' : 'text-[#00ff41]'}>LVL: {target.threatLevel}</span>
                </div>
              </div>

              <div 
                className="absolute w-[1px] h-10 bg-gradient-to-b from-[#00ff41] to-transparent origin-top top-1/2 left-1/2 opacity-30"
                style={{ transform: `rotate(${target.bearing}deg)` }}
              />
              </motion.div>
            </React.Fragment>
          );
        })}
      </div>

      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="w-[98%] h-[1px] bg-[#00ff41]/20" />
        <div className="h-[98%] w-[1px] bg-[#00ff41]/20" />
      </div>

      <div className="absolute w-[98%] h-[98%] border shadow-[inset_0_0_20px_rgba(0,255,65,0.05)] border-[#00ff41]/20 rounded-full pointer-events-none" />

      <div className="absolute top-[5%] left-[50%] -translate-x-1/2 text-[8px] text-[#00ff41]/40 font-bold uppercase tracking-widest">{range}KM RANGE</div>

      <div
        style={{ transform: `rotate(${sweepAngle}deg)` }}
        className="absolute w-1/2 h-1/2 origin-bottom-right bottom-1/2 right-1/2 bg-gradient-to-tr from-transparent via-[#00ff41]/0 to-[#00ff41]/50 rounded-tl-full pointer-events-none z-0 border-t-2 border-l-2 border-[#00ff41]/40"
      />
      
      <div className="w-10 h-10 rounded-full z-30 flex items-center justify-center bg-black border-2 border-[#00ff41] shadow-[0_0_30_rgba(0,255,65,0.4)]">
        <Shield className="w-4 h-4 text-[#00ff41]" />
        <div className="absolute inset-0 w-full h-full border-4 border-[#00ff41]/20 rounded-full animate-ping" />
      </div>
    </div>
  );
};

export default function App() {
  const [targets, setTargets] = useState<DroneTarget[]>([]);
  const [isJamming, setIsJamming] = useState(false);
  const [currentRange, setCurrentRange] = useState(100);
  const [lang, setLang] = useState<'en' | 'am'>('en');
  const [usbConnected, setUsbConnected] = useState(false);
  const [dataSource, setDataSource] = useState<'SIM' | 'HARDWARE'>('SIM');
  const [user, setUser] = useState<User | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  const lt = (key: keyof typeof i18n) => i18n[key][lang];

  // Auth Listener
  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
    });
  }, []);

  // System State Sync (Real-time)
  useEffect(() => {
    if (!user) return;
    
    const statusRef = doc(db, 'system', 'status');
    return onSnapshot(statusRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        setIsJamming(data.isJamming);
      }
    });
  }, [user]);

  // Sync isJamming to Firestore
  const toggleJammer = async () => {
    if (!user) return;
    const newState = !isJamming;
    setIsJamming(newState); // Optimistic UI
    try {
      await setDoc(doc(db, 'system', 'status'), {
        isJamming: newState,
        lastUpdated: Date.now(),
        operatorId: user.uid
      });
    } catch (err) {
      console.error("Failed to sync jammer state:", err);
    }
  };

  // Fetch History (Real-time)
  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'detections'), orderBy('timestamp', 'desc'), limit(10));
    return onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setHistory(docs);
    });
  }, [user]);

  // Log Detections (Debounced to avoid flood)
  const lastLogged = useRef<Record<string, number>>({});
  useEffect(() => {
    if (!user || targets.length === 0) return;

    targets.forEach(async (t) => {
      if (t.threatLevel === ThreatLevel.CRITICAL) {
        const now = Date.now();
        if (!lastLogged.current[t.id] || now - lastLogged.current[t.id] > 30000) {
          lastLogged.current[t.id] = now;
          try {
            await addDoc(collection(db, 'detections'), {
              ...t,
              timestamp: now
            });
          } catch (err) {
            console.error("Log error:", err);
          }
        }
      }
    });
  }, [targets, user]);

  const requestUsbAccess = async () => {
    try {
      if (!('usb' in navigator)) {
        alert('WebUSB is not supported. Use Chrome or Edge.');
        return;
      }
      // @ts-ignore
      await navigator.usb.requestDevice({ filters: [] });
      setUsbConnected(true);
      setDataSource('HARDWARE');
    } catch (err) { console.error(err); }
  };

  // Simulation logic
  useEffect(() => {
    const droneSignatures = [
      { type: 'RQ-4 GLOBAL HAWK', speed: 310, altRange: [50000, 60000], country: 'USA', cc: '🇺🇸' },
      { type: 'MQ-9 REAPER', speed: 260, altRange: [5000, 45000], country: 'USA', cc: '🇺🇸' },
      { type: 'BAYRAKTAR TB2', speed: 120, altRange: [2000, 18000], country: 'TURKEY', cc: '🇹🇷' },
      { type: 'S-70 OKHOTNIK', speed: 950, altRange: [5000, 40000], country: 'RUSSIA', cc: '🇷🇺' },
      { type: 'DJI MATRICE 350', speed: 82, altRange: [100, 3000], country: 'CHINA', cc: '🇨🇳' },
      { type: 'SHAHED-136', speed: 185, altRange: [100, 4000], country: 'IRAN', cc: '🇮🇷' }
    ];

    const hubs = ['AIRBASE A', 'BORDER RADAR', 'NAVAL PORT', 'SATELLITE HUB'];

    const interval = setInterval(() => {
      setTargets(prev => {
        // Clear targets inside jamming radius (8km)
        const active = prev.filter(t => !(isJamming && t.distance < 8));

        const next = active.map(t => {
          const movePerSec = (t.speed / 3600); 
          const direction = t.distance < 15 ? 1 : (Math.random() > 0.1 ? 1 : -0.2);
          const newDist = Math.max(0.1, t.distance - (movePerSec * direction));
          
          return {
            ...t,
            distance: newDist,
            bearing: (t.bearing + (Math.random() * 0.4 - 0.2) + 360) % 360,
            altitude: Math.max(50, t.altitude + Math.floor(Math.random() * 40 - 20)),
            threatLevel: newDist < 8 ? ThreatLevel.CRITICAL : newDist < 30 ? ThreatLevel.HIGH : ThreatLevel.MEDIUM
          };
        }).filter(t => t.distance < 115);

        if (Math.random() > 0.9 && next.length < 15) {
          const sig = droneSignatures[Math.floor(Math.random() * droneSignatures.length)];
          return [...next, {
            id: `NX-${Math.floor(Math.random() * 900 + 100)}`,
            distance: 95 + Math.random() * 15,
            bearing: Math.random() * 360,
            altitude: Math.floor(Math.random() * (sig.altRange[1] - sig.altRange[0]) + sig.altRange[0]),
            speed: sig.speed,
            type: sig.type,
            threatLevel: ThreatLevel.LOW,
            lastUpdated: Date.now(),
            origin: hubs[Math.floor(Math.random() * hubs.length)],
            destination: 'INTERNAL GRID',
            countryCode: sig.cc
          }];
        }
        return next;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isJamming, dataSource]);

  return (
    <div className="min-h-screen bg-[#050608] flex flex-col font-mono text-[#00ff41] selection:bg-[#00ff41] selection:text-black tracking-tighter" id="app">
      <header className="flex flex-wrap items-center justify-between p-4 border-b border-[#00ff41]/20 bg-black z-50 sticky top-0 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <div className="p-2 border border-[#00ff41] rounded bg-[#00ff41]/5 shadow-[0_0_15px_rgba(0,255,65,0.2)]">
            <Shield className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h1 className="text-xl font-black glow-text uppercase leading-none">{lt('title')}</h1>
            <p className="text-[10px] opacity-40 font-bold tracking-[0.2em]">{lt('subtitle')}</p>
          </div>
        </div>
        
        <div className="flex gap-4 items-center">
          <button onClick={() => setLang(l => l === 'en' ? 'am' : 'en')} className="px-3 py-1.5 border border-[#00ff41]/20 text-[10px] font-bold hover:bg-[#00ff41]/10 uppercase">
            {lang === 'en' ? 'አማርኛ' : 'ENGLISH'}
          </button>
          
          {user ? (
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 border border-[#00ff41]/40 px-2 py-1 bg-[#00ff41]/10 rounded">
                <img src={user.photoURL || ''} alt="" className="w-4 h-4 rounded-full border border-[#00ff41]" />
                <span className="text-[10px] font-black uppercase text-white/80">{user.displayName?.split(' ')[0]}</span>
              </div>
              <button onClick={() => signOut(auth)} className="p-2 border border-red-500/40 text-red-500 hover:bg-red-500/10 rounded transition-colors">
                 <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button onClick={loginWithGoogle} className="flex items-center gap-2 px-4 py-1.5 bg-[#00ff41] text-black font-black text-xs hover:bg-[#00ff41]/90 transition-all">
              <LogIn className="w-4 h-4" /> AUTH LOGIN
            </button>
          )}

          <button onClick={requestUsbAccess} className={`px-3 py-1.5 border text-[10px] font-black transition-all ${usbConnected ? 'bg-[#00ff41] text-black' : 'border-[#00ff41]/50 hover:bg-[#00ff41]/10'}`}>
            <Radio className={`w-3 h-3 inline mr-2 ${usbConnected ? 'animate-ping' : ''}`} />
            {usbConnected ? 'HARDWARE SYNCED' : lt('antenna')}
          </button>
        </div>
      </header>

      <main className="flex-1 p-4 lg:p-6 flex flex-col lg:flex-row gap-6 max-w-[1600px] mx-auto w-full overflow-hidden">
        
        {/* LEFT: SIGNAL INTEL & HISTORY */}
        <aside className="hidden xl:flex w-72 flex-col gap-4">
          <SignalLog />
          
          <div className="bg-black/60 border border-[#00ff41]/20 p-4">
            <h3 className="text-[10px] font-black mb-4 flex items-center justify-between border-b border-[#00ff41]/20 pb-2">
              <div className="flex items-center gap-2"><Database className="w-3 h-3" /> INTEL_STORAGE</div>
              <span className="text-[8px] bg-[#00ff41]/20 px-1">DB_CONNECTED</span>
            </h3>
            
            <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
              {history.map((h, i) => (
                <div key={i} className="text-[9px] border-b border-white/5 pb-2 last:border-0">
                  <div className="flex justify-between font-bold mb-1">
                    <span className="text-red-400">{h.type}</span>
                    <span className="opacity-40">{new Date(h.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <div className="flex justify-between opacity-60 italic">
                    <span>{h.countryCode} {h.origin}</span>
                    <span>{h.distance.toFixed(1)} KM</span>
                  </div>
                </div>
              ))}
              {history.length === 0 && <div className="text-[9px] opacity-30 text-center py-4">NO_LOGS_YET</div>}
            </div>
          </div>
        </aside>

        {/* CENTER: RADAR */}
        <div className="flex-1 flex flex-col items-center justify-between py-4">
          <RadarDisplay targets={targets} range={currentRange} isJamming={isJamming} dataSource={dataSource} />
          
          <div className="w-full max-w-[600px] grid grid-cols-4 gap-4 mt-8">
            <div className="p-3 bg-black/40 border border-white/5 rounded">
              <div className="text-[8px] opacity-40 uppercase font-black mb-1">Wind Speed</div>
              <div className="text-sm font-black flex items-center gap-2"><Wind className="w-4 h-4 text-[#00ff41]" /> 12.4 KT</div>
            </div>
            <div className="p-3 bg-black/40 border border-white/5 rounded">
              <div className="text-[8px] opacity-40 uppercase font-black mb-1">Visibility</div>
              <div className="text-sm font-black flex items-center gap-2"><Globe className="w-4 h-4 text-[#00ff41]" /> 40.0 KM</div>
            </div>
            <div className="p-3 bg-black/40 border border-white/5 rounded">
              <div className="text-[8px] opacity-40 uppercase font-black mb-1">Floor Noise</div>
              <div className="text-sm font-black flex items-center gap-2 text-red-400">-104 DBM</div>
            </div>
            <div className="p-3 bg-black/40 border border-white/5 rounded">
              <div className="text-[8px] opacity-40 uppercase font-black mb-1">Latitude</div>
              <div className="text-sm font-black">09.0234°N</div>
            </div>
          </div>
        </div>

        {/* RIGHT: TACTICAL INFO */}
        <div className="w-full lg:w-[420px] flex flex-col gap-6">
          <section className="bg-black/60 border-2 border-[#00ff41]/40 p-6 rounded-none relative shadow-[0_0_40px_rgba(0,255,65,0.1)]">
            <div className={`absolute top-0 right-0 px-4 py-1 text-[10px] font-black ${isJamming ? 'bg-red-600 text-white animate-pulse' : 'bg-[#00ff41] text-black'}`}>
               {isJamming ? 'HOME PROTECTOR ON' : 'STEALTH SCAN'}
            </div>
            
            <h2 className="text-xs font-black mb-6 uppercase tracking-widest flex items-center gap-3">
              <Zap className="w-4 h-4" /> {lt('jammer')}
            </h2>
            
            {!user ? (
               <div className="text-center py-8 border-2 border-dashed border-[#00ff41]/20">
                 <p className="text-[10px] font-bold opacity-60 mb-4 px-4 uppercase">Authentication required for command execution</p>
                 <button onClick={loginWithGoogle} className="px-6 py-2 bg-[#00ff41] text-black font-black text-xs hover:scale-105 transition-transform">LOGIN AS OPERATOR</button>
               </div>
            ) : (
              <button onClick={toggleJammer} className={`w-full py-8 text-lg font-black uppercase border-2 flex flex-col items-center justify-center gap-3 transition-transform active:scale-95 ${isJamming ? 'bg-red-600/20 border-red-600 text-red-500 shadow-[0_0_30px_rgba(239,68,68,0.2)]' : 'bg-[#00ff41]/5 border-[#00ff41] hover:bg-[#00ff41]/10'}`}>
                <Shield className={`w-10 h-10 ${isJamming ? 'animate-bounce' : ''}`} />
                <div className="text-center">
                  <div className="leading-none">{lt('protect')}</div>
                  <div className="text-[10px] opacity-60 mt-2 font-bold tracking-widest uppercase">Signal suppression mesh</div>
                </div>
              </button>
            )}
          </section>

          <section className="flex-1 bg-black/40 border border-white/10 p-6 flex flex-col">
            <div className="flex justify-between items-end mb-6 border-b border-white/10 pb-4">
              <h2 className="text-xs font-black uppercase tracking-widest">{lt('targets')}</h2>
              <span className="text-[40px] font-black leading-none">{targets.length}</span>
            </div>
            
            <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
              {targets.sort((a,b) => a.distance - b.distance).map(drone => (
                <div key={drone.id} className={`p-4 border-l-4 bg-white/5 transition-all hover:bg-white/10 ${drone.threatLevel === ThreatLevel.CRITICAL ? 'border-red-600' : drone.threatLevel === ThreatLevel.HIGH ? 'border-orange-500' : 'border-[#00ff41]'}`}>
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <div className="text-xs font-black text-white">{drone.type}</div>
                      <div className="text-[9px] opacity-40">SIGNAL ID: #{drone.id}</div>
                    </div>
                    <span className={`text-[9px] px-2 py-1 leading-none font-black ${drone.threatLevel === ThreatLevel.CRITICAL ? 'bg-red-600 text-white' : 'bg-[#00ff41] text-black'}`}>{drone.threatLevel}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-[10px] mb-3">
                    <div className="opacity-60 flex flex-col"><span>Origin</span><span className="text-white font-bold">{drone.countryCode} {drone.origin}</span></div>
                    <div className="opacity-60 flex flex-col text-right"><span>Destination</span><span className="text-white font-bold">{drone.destination || 'GRID TARGET'}</span></div>
                  </div>
                  <div className="flex justify-between items-center bg-black/40 p-2 border border-white/5 text-[10px] font-black">
                    <span className="text-[#00ff41]">RANGE: {drone.distance.toFixed(2)} KM</span>
                    <span>ALT: {drone.altitude} FT</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>

      <footer className="p-3 bg-black border-t border-white/10 text-[9px] flex justify-between px-10 font-bold opacity-30 uppercase tracking-[0.5em]">
        <div>COORDINATES: 09.02 N / 38.75 E</div>
        <div className="flex gap-8">
          <span>Uptime: 104:12:45</span>
          <span>SDR Link: {usbConnected ? '100% HARDWARE SYNC' : (dataSource === 'HARDWARE' ? 'WAITING FOR PACKETS' : 'SIMULATED')}</span>
        </div>
      </footer>
    </div>
  );
}
