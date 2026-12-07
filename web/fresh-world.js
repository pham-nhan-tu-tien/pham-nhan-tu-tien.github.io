(()=> {
  const prefixes=['tu-tien:run','tu-tien:meta','tu-tien-legacy'];
  let clean=false,claimed=false;
  try {
    clean=!Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)??'')
      .some(k=>prefixes.some(p=>k===p||k.startsWith(p+':')||(p==='tu-tien-legacy'&&k.startsWith(p))));
  } catch { /* Unknown storage state is never considered new. */ }
  globalThis.__pnttFreshWorld=Object.freeze({
    choose(state){
      if(state?.saveLock||!Number.isInteger(state?.meta?.kiep))return null;
      if(state.meta.kiep>0){
        const previous=state.meta.flags?.pntt_nui_may_v1===true;
        const nuiMay=crypto.getRandomValues(new Uint8Array(1))[0]<128;
        return {first:false,nuiMay,reload:nuiMay!==previous};
      }
      if(!clean||claimed||state.run||state.meta.kiep!==0)return null;
      claimed=true;
      return {first:true,nuiMay:true,reload:false};
    },
    started(run,choice,verified){
      if(choice.reload&&run?.kiep>1){
        // Both native saves were written by newRun before this call. Verify the
        // current run on disk so a storage failure can never trigger a reload.
        try{
          if(verified?.()){
              // Keep the old canvas covered while the new document opens.
              globalThis.__pnttMapHandoff?.begin();
              queueMicrotask(()=>location.reload());
            }
        }catch{}
      }
    }
  });
})();
