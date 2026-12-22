import{pipeline}from"https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2";
let g;onmessage=async({data})=>{try{
g=g||await pipeline("text-generation",data.model,{dtype:data.dtype,device:"wasm",progress_callback:p=>{if(p.status==="progress"&&p.file.endsWith(".onnx"))postMessage({p:Math.round(p.progress)})}});
if(!data.messages)return postMessage({r:"ok"});
const o=await g(data.messages,{max_new_tokens:90,do_sample:true,temperature:0.7,repetition_penalty:1.15});
postMessage({r:o[0].generated_text.at(-1).content.trim()})}catch(e){postMessage({e:String(e.message||e)})}};
