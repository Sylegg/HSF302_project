import { useEffect } from 'react';

// Keep the current result mounted while refreshing so open forms retain their inputs.
export function useCoachSync(refresh:()=>void, enabled=true) {
  useEffect(()=>{
    if(!enabled) return;
    const update=()=>{ if(!document.hidden) refresh(); };
    const timer=window.setInterval(update,30000);
    window.addEventListener('focus',update);
    return ()=>{
      window.clearInterval(timer);
      window.removeEventListener('focus',update);
    };
  },[enabled,refresh]);
}
