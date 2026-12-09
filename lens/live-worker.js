"use strict";
importScripts("./optics.js?v=18");
self.onmessage=e=>{const {id,bitmap,masks}=e.data;try{const result=SanaOptics.liveRead(bitmap,{segMaskOf:c=>masks[c]||0});self.postMessage({id,result})}catch(error){self.postMessage({id,error:String(error.message||error)})}finally{bitmap?.close?.()}};
