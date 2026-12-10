import {useEffect,useState} from 'react';
export function useLiveResource<T>(load:()=>Promise<T>,enabled=true){
 const [data,setData]=useState<T>();const [error,setError]=useState(false);const [attempt,setAttempt]=useState(0);
 useEffect(()=>{
  if(!enabled)return;let active=true;let timer:ReturnType<typeof setTimeout>;let pending=false;
  async function refresh(){if(pending)return;pending=true;clearTimeout(timer);try{const value=await load();if(active){setData(value);setError(false);}}catch{if(active)setError(true);}finally{pending=false;if(active)timer=setTimeout(refresh,15000);}}
  void refresh();window.addEventListener('trade-complete',refresh);
  return()=>{active=false;clearTimeout(timer);window.removeEventListener('trade-complete',refresh);};
 },[load,enabled,attempt]);
 return {data,error,loading:enabled&&!data&&!error,retry:()=>setAttempt(a=>a+1)};
}
