import { importPKCS8, SignJWT, jwtVerify, createRemoteJWKSet } from "jose";

const FIREBASE_KEYS = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));
const enc = (v) => ({ stringValue: String(v) });
const num = (v) => ({ integerValue: String(v) });
function fromValue(v) {
  if (!v) return null;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return v.booleanValue;
  if ("mapValue" in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k,x])=>[k,fromValue(x)]));
  return null;
}
function fromDoc(doc) { return Object.fromEntries(Object.entries(doc.fields || {}).map(([k,v])=>[k,fromValue(v)])); }
function fsFields(obj) {
  const out={};
  for (const [k,v] of Object.entries(obj)) {
    if (typeof v==="string") out[k]=enc(v);
    else if (typeof v==="number") out[k]=num(v);
    else if (typeof v==="boolean") out[k]={booleanValue:v};
    else if (v===null) out[k]={nullValue:null};
  }
  return out;
}
async function firebaseAccessToken(env) {
  const sa=JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
  const key=await importPKCS8(sa.private_key,"RS256");
  const now=Math.floor(Date.now()/1000);
  const assertion=await new SignJWT({scope:"https://www.googleapis.com/auth/datastore"})
    .setProtectedHeader({alg:"RS256",typ:"JWT"}).setIssuer(sa.client_email)
    .setSubject(sa.client_email).setAudience("https://oauth2.googleapis.com/token")
    .setIssuedAt(now).setExpirationTime(now+3500).sign(key);
  const r=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion})});
  if(!r.ok) throw new Error("No se pudo autorizar Firebase.");
  return (await r.json()).access_token;
}
async function getDoc(base,path,token) {
  const r=await fetch(base+"/"+path,{headers:{authorization:"Bearer "+token}});
  if(r.status===404) return null;
  if(!r.ok) throw new Error("Error consultando Firestore.");
  return r.json();
}
async function commitDocs(base,token,updates) {
  const writes=updates.map(({path,fields,updateTime})=>({
    update:{name:base+"/"+path,fields:fsFields(fields)},
    updateMask:{fieldPaths:Object.keys(fields)},
    currentDocument:{updateTime}
  }));
  const r=await fetch(base+":commit",{method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify({writes})});
  if(r.status===409 || r.status===412) return false;
  if(!r.ok) throw new Error("No se pudo confirmar la entrega en Firestore.");
  return true;
}
async function patchDoc(base,path,token,fields,updateTime) {
  const url=base+"/"+path+"?"+Object.keys(fields).map(k=>"updateMask.fieldPaths="+encodeURIComponent(k)).join("&");
  const r=await fetch(url,{method:"PATCH",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify({fields:fsFields(fields),currentDocument:{updateTime}})});
  if(r.status===409 || r.status===412) return false;
  if(!r.ok) throw new Error("No se pudo actualizar Firestore.");
  return true;
}
export default {
 async fetch(request,env) {
  const cors={"access-control-allow-origin":env.ALLOWED_ORIGIN||"https://villarruel449-eng.github.io","access-control-allow-methods":"POST, OPTIONS","access-control-allow-headers":"authorization, content-type","content-type":"application/json"};
  if(request.method==="OPTIONS") return new Response(null,{headers:cors});
  const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers:cors});
  if(request.method!=="POST") return reply(405,{error:"Método no permitido."});
  try {
   const auth=request.headers.get("authorization")||"";
   const idToken=auth.startsWith("Bearer ")?auth.slice(7):"";
   if(!idToken) return reply(401,{error:"Iniciá sesión."});
   const {payload}=await jwtVerify(idToken,FIREBASE_KEYS,{issuer:"https://securetoken.google.com/"+env.FIREBASE_PROJECT_ID,audience:env.FIREBASE_PROJECT_ID});
   const body=await request.json();
   const pedidoId=String(body.pedidoId||""),codigo=String(body.codigo||"");
   if(!/^[A-Za-z0-9_-]{10,100}$/.test(pedidoId)||!/^[0-9]{6}$/.test(codigo)) return reply(400,{error:"Datos inválidos."});
   const token=await firebaseAccessToken(env);
   const base="https://firestore.googleapis.com/v1/projects/"+env.FIREBASE_PROJECT_ID+"/databases/(default)/documents";
   const uid=payload.sub;
   const driver=await getDoc(base+"/repartidores/"+uid,token);
   if(!driver || fromDoc(driver).activo!==true) return reply(403,{error:"Repartidor inactivo."});
   for(let attempt=0;attempt<4;attempt++){
    const doc=await getDoc(base+"/pedidos/"+pedidoId,token);
    if(!doc) return reply(404,{error:"Pedido inexistente."});
    const d=fromDoc(doc);
    if(d.repartidorUid!==uid) return reply(403,{error:"Pedido no asignado a tu usuario."});
    if(d.estado==="entregado") return reply(409,{error:"El pedido ya fue entregado."});
    const tries=Number(codeData.intentos||0);
    if(tries>=5) return reply(429,{error:"Se alcanzó el máximo de intentos. Contactá a administración."});
    const codeDoc=await getDoc(base+"/codigosEntrega/"+pedidoId,token);
    if(!codeDoc) return reply(409,{error:"No existe el código privado de este pedido."});
    const codeData=fromDoc(codeDoc);
    if(codeData.confirmado===true) return reply(409,{error:"El código ya fue utilizado."});
    const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(codigo));
    const actual=[...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,"0")).join("");
    if(actual!==String(d.codigoEntregaHash||"")){
      const ok=await patchDoc(base+"/pedidos/"+pedidoId,token,{intentosCodigoEntrega:tries+1},doc.updateTime);
      if(!ok) continue;
      return reply(403,{error:"Código incorrecto."});
    }
    if(!/^[a-f0-9]{64}$/.test(String(d.trackingToken||""))) return reply(409,{error:"Seguimiento inválido."});
    const track=await getDoc(base+"/seguimientos/"+d.trackingToken,token);
    if(!track) return reply(409,{error:"No existe el seguimiento asociado."});
    const now=Date.now();
    const ok=await commitDocs(base,token,[
      {path:"pedidos/"+pedidoId,fields:{estado:"entregado",entregadoMs:now,codigoEntregaConfirmado:true},updateTime:doc.updateTime},
      {path:"seguimientos/"+d.trackingToken,fields:{estado:"entregado",entregadoMs:now},updateTime:track.updateTime}
    ]);
    if(!ok) continue;
    return reply(200,{ok:true});
   }
   return reply(409,{error:"El pedido cambió durante la operación. Volvé a intentar."});
  } catch(e) { return reply(401,{error:"No se pudo validar la sesión o procesar la entrega."}); }
 }
};
