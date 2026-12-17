import { useCallback, useEffect, useState } from 'react';
import api, { parseError } from '../services/api';
export default function useResource(url) {
  const [version,setVersion]=useState(0);
  const [state,setState]=useState({data:null,error:'',loading:true});
  const reload=useCallback(()=>setVersion(v=>v+1),[]);
  useEffect(()=>{
    if (!url) return;
    const controller=new AbortController();
    setState(s=>({...s,loading:true,error:''}));
    api.get(url,{signal:controller.signal})
      .then(r=>{if(!controller.signal.aborted)setState({data:r.data,error:'',loading:false});})
      .catch(e=>{if(!controller.signal.aborted)setState({data:null,error:parseError(e).message,loading:false});});
    return ()=>controller.abort();
  },[url,version]);
  return {...state,reload};
}
