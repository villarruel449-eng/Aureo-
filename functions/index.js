const {onCall,HttpsError}=require("firebase-functions/v2/https");
const admin=require("firebase-admin");
const crypto=require("crypto");
admin.initializeApp();
const db=admin.firestore();

exports.confirmDelivery=onCall({region:"southamerica-east1",maxInstances:10},async(request)=>{
  if(!request.auth) throw new HttpsError("unauthenticated","Iniciá sesión como repartidor.");
  const uid=request.auth.uid;
  const pedidoId=String(request.data?.pedidoId||"");
  const codigo=String(request.data?.codigo||"");
  if(!/^[A-Za-z0-9_-]{10,100}$/.test(pedidoId)) throw new HttpsError("invalid-argument","Pedido inválido.");
  if(!/^\d{6}$/.test(codigo)) throw new HttpsError("invalid-argument","El código debe tener 6 dígitos.");
  const driverRef=db.collection("repartidores").doc(uid);
  const orderRef=db.collection("pedidos").doc(pedidoId);
  const outcome=await db.runTransaction(async(tx)=>{
    const [driverSnap,orderSnap]=await Promise.all([tx.get(driverRef),tx.get(orderRef)]);
    if(!driverSnap.exists || driverSnap.get("activo")!==true) throw new HttpsError("permission-denied","Repartidor inactivo o no autorizado.");
    if(!orderSnap.exists) throw new HttpsError("not-found","Pedido inexistente.");
    const d=orderSnap.data();
    if(d.repartidorUid!==uid) throw new HttpsError("permission-denied","Este pedido no está asignado a tu usuario.");
    if(d.estado==="entregado") throw new HttpsError("failed-precondition","El pedido ya fue entregado.");
    const attempts=Number(d.intentosCodigoEntrega||0);
    if(attempts>=5) throw new HttpsError("resource-exhausted","Se alcanzó el máximo de intentos. Contactá a administración.");
    const expected=String(d.codigoEntregaHash||"");
    const actual=crypto.createHash("sha256").update(codigo,"utf8").digest("hex");
    const a=Buffer.from(expected,"hex"),b=Buffer.from(actual,"hex");
    const valid=a.length===32 && b.length===32 && crypto.timingSafeEqual(a,b);
    if(!valid){
      tx.update(orderRef,{intentosCodigoEntrega:attempts+1});
      return {valid:false};
    }
    const token=String(d.trackingToken||"");
    if(!/^[a-f0-9]{64}$/.test(token)) throw new HttpsError("failed-precondition","El pedido no tiene seguimiento válido.");
    const trackingRef=db.collection("seguimientos").doc(token);
    const trackingSnap=await tx.get(trackingRef);
    if(!trackingSnap.exists) throw new HttpsError("failed-precondition","No existe el seguimiento asociado.");
    const now=Date.now();
    tx.update(orderRef,{estado:"entregado",entregadoMs:now,codigoEntregaHash:admin.firestore.FieldValue.delete(),codigoEntregaConfirmado:true});
    tx.update(trackingRef,{estado:"entregado",entregadoMs:now});
    return {valid:true};
  });
  if(!outcome.valid) throw new HttpsError("permission-denied","Código incorrecto.");
  return {ok:true};
});
