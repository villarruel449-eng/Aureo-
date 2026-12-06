const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const crypto = require("node:crypto");

admin.initializeApp();
const db = admin.firestore();
const FieldValue = admin.firestore.FieldValue;
const MAX_PIN_ATTEMPTS = 5;
const PIN_TTL_MS = 2 * 60 * 60 * 1000;

function requireAuth(request) {
  if (!request.auth) throw new HttpsError("unauthenticated", "Iniciá sesión para continuar.");
  return request.auth.uid;
}

async function requireAdmin(uid) {
  const snap = await db.doc("admins/" + uid).get();
  if (!snap.exists) throw new HttpsError("permission-denied", "Se requiere autorización de administrador.");
}

async function requireActiveDriver(uid) {
  const snap = await db.doc("repartidores/" + uid).get();
  if (!snap.exists || snap.data().activo !== true) {
    throw new HttpsError("permission-denied", "La cuenta no está habilitada como repartidor.");
  }
}

function hashPin(pin, salt) {
  return crypto.createHash("sha256").update(salt + ":" + pin).digest("hex");
}

function requireOrderId(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]{10,80}$/.test(value)) {
    throw new HttpsError("invalid-argument", "Identificador de pedido inválido.");
  }
  return value;
}

// Confirmación manual y auditada mientras todavía no se conectan las pasarelas.
// El cliente nunca puede declarar que un pago está aprobado.
exports.adminConfirmPayment = onCall(async (request) => {
  const uid = requireAuth(request);
  await requireAdmin(uid);
  const orderId = requireOrderId(request.data?.orderId);
  const reference = String(request.data?.reference || "").trim().slice(0, 160);
  const provider = String(request.data?.provider || "").trim().slice(0, 60);
  if (!reference || !provider) {
    throw new HttpsError("invalid-argument", "Indicá proveedor y referencia comprobable.");
  }
  const ref = db.doc("pedidos/" + orderId);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpsError("not-found", "No existe el pedido.");
    const order = snap.data();
    if (order.medioPago === "efectivo_contraentrega") {
      throw new HttpsError("failed-precondition", "El efectivo se registra al recibir el pedido.");
    }
    if (order.estadoPago !== "pendiente_pago" && order.estadoPago !== "pago_en_revision") {
      throw new HttpsError("failed-precondition", "El pedido no está pendiente de verificación.");
    }
    tx.update(ref, {
      estadoPago: "pagado",
      pagoProveedor: provider,
      pagoReferencia: reference,
      pagoVerificadoPor: uid,
      pagoVerificadoAt: FieldValue.serverTimestamp()
    });
  });
  return { ok: true, estadoPago: "pagado" };
});

// El repartidor registra que recibió el efectivo. No puede marcar el pedido como entregado.
exports.registerCashCollection = onCall(async (request) => {
  const uid = requireAuth(request);
  await requireActiveDriver(uid);
  const orderId = requireOrderId(request.data?.orderId);
  const ref = db.doc("pedidos/" + orderId);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpsError("not-found", "No existe el pedido.");
    const order = snap.data();
    if (order.repartidorUid !== uid) throw new HttpsError("permission-denied", "El pedido no está asignado a este repartidor.");
    if (order.estado !== "en_camino") throw new HttpsError("failed-precondition", "El pedido no está en reparto.");
    if (order.medioPago !== "efectivo_contraentrega" || order.estadoPago !== "pendiente_cobro_contraentrega") {
      throw new HttpsError("failed-precondition", "Este pedido no tiene efectivo pendiente de cobro.");
    }
    tx.update(ref, {
      estadoPago: "cobrado",
      efectivoCobradoPor: uid,
      efectivoCobradoAt: FieldValue.serverTimestamp()
    });
  });
  return { ok: true, estadoPago: "cobrado" };
});

// El PIN se genera en servidor y se entrega solo al administrador para que lo comunique al cliente.
// Nunca se guarda en el documento público de seguimiento ni se devuelve al repartidor.
exports.adminIssueDeliveryPin = onCall(async (request) => {
  const uid = requireAuth(request);
  await requireAdmin(uid);
  const orderId = requireOrderId(request.data?.orderId);
  const pin = String(crypto.randomInt(100000, 1000000));
  const salt = crypto.randomBytes(16).toString("hex");
  const expiresAt = Date.now() + PIN_TTL_MS;
  const orderRef = db.doc("pedidos/" + orderId);
  const secretRef = db.doc("deliverySecrets/" + orderId);

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists) throw new HttpsError("not-found", "No existe el pedido.");
    const order = snap.data();
    if (order.estado !== "en_camino") throw new HttpsError("failed-precondition", "El pedido debe estar en camino.");
    if (!["pagado", "cobrado"].includes(order.estadoPago)) {
      throw new HttpsError("failed-precondition", "El pago debe estar confirmado antes de emitir el PIN.");
    }
    tx.set(secretRef, {
      pinHash: hashPin(pin, salt),
      salt,
      attempts: 0,
      maxAttempts: MAX_PIN_ATTEMPTS,
      expiresAt,
      usedAt: null,
      issuedBy: uid,
      issuedAt: FieldValue.serverTimestamp()
    });
  });
  return { ok: true, pin, expiresAt };
});

// Verifica el PIN, limita intentos y cierra pedido + seguimiento en una única transacción.
exports.confirmDeliveryPin = onCall(async (request) => {
  const uid = requireAuth(request);
  await requireActiveDriver(uid);
  const orderId = requireOrderId(request.data?.orderId);
  const pin = String(request.data?.pin || "").trim();
  if (!/^\d{6}$/.test(pin)) throw new HttpsError("invalid-argument", "Ingresá el código de seis dígitos.");
  const orderRef = db.doc("pedidos/" + orderId);
  const secretRef = db.doc("deliverySecrets/" + orderId);
  let outcome = "ok";

  await db.runTransaction(async (tx) => {
    const orderSnap = await tx.get(orderRef);
    const secretSnap = await tx.get(secretRef);
    if (!orderSnap.exists || !secretSnap.exists) throw new HttpsError("not-found", "No hay un código de entrega activo.");
    const order = orderSnap.data();
    const secret = secretSnap.data();
    if (order.repartidorUid !== uid) throw new HttpsError("permission-denied", "El pedido no está asignado a este repartidor.");
    if (order.estado !== "en_camino") throw new HttpsError("failed-precondition", "El pedido no está en camino.");
    if (!["pagado", "cobrado"].includes(order.estadoPago)) throw new HttpsError("failed-precondition", "El pago todavía no está confirmado.");
    if (secret.usedAt) throw new HttpsError("failed-precondition", "El código ya fue utilizado.");
    if (Date.now() > secret.expiresAt) throw new HttpsError("deadline-exceeded", "El código venció. Solicitá uno nuevo al administrador.");
    if (secret.attempts >= MAX_PIN_ATTEMPTS) throw new HttpsError("resource-exhausted", "Se agotaron los intentos permitidos.");
    const expected = Buffer.from(secret.pinHash, "hex");
    const actual = Buffer.from(hashPin(pin, secret.salt), "hex");
    const valid = expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
    if (!valid) {
      const attempts = secret.attempts + 1;
      tx.update(secretRef, { attempts, lockedAt: attempts >= MAX_PIN_ATTEMPTS ? FieldValue.serverTimestamp() : null });
      outcome = attempts >= MAX_PIN_ATTEMPTS ? "locked" : "incorrect";
      return;
    }
    const trackingRef = db.doc("seguimientos/" + order.trackingToken);
    tx.update(orderRef, { estado: "entregado", entregadoMs: Date.now(), entregadoPor: uid });
    tx.update(trackingRef, { estado: "entregado", actualizadoMs: Date.now() });
    tx.update(secretRef, { usedAt: FieldValue.serverTimestamp(), usedBy: uid });
  });

  if (outcome === "locked") throw new HttpsError("resource-exhausted", "Se agotaron los intentos. Solicitá asistencia al administrador.");
  if (outcome === "incorrect") throw new HttpsError("permission-denied", "El código no coincide.");
  return { ok: true, estado: "entregado" };
});
