import { readFile } from "node:fs/promises";
import { before, after, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds
} from "@firebase/rules-unit-testing";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  setDoc,
  updateDoc,
  writeBatch
} from "firebase/firestore";

const projectId = "demo-aureo";
const token = "a".repeat(64);
let env;

const order = (overrides = {}) => ({
  nombre: "CLIENTE PRUEBA",
  direccion: "CALLE FALSA 123",
  telefono: "5491122334455",
  items: { Burger: 2 },
  total: 30000,
  estado: "nuevo",
  medioPago: "mercadopago",
  estadoPago: "pendiente_pago",
  trackingToken: token,
  timestamp: new Date(),
  timestampMs: 1700000000000,
  ...overrides
});

async function assertRejectedOrderBatch(db, data, trackingToken) {
  const pedidoRef = doc(collection(db, "pedidos"));
  const batch = writeBatch(db);
  batch.set(pedidoRef, data);
  batch.set(doc(db, "seguimientos", trackingToken), {
    pedidoId: pedidoRef.id,
    estado: "nuevo",
    timestampMs: data.timestampMs
  });
  await assertFails(batch.commit());
}

before(async () => {
  env = await initializeTestEnvironment({
    projectId,
    firestore: { rules: await readFile(new URL("../firestore.rules", import.meta.url), "utf8") }
  });
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, "admins/admin-1"), { role: "admin", activo: true });
    await setDoc(doc(db, "admins/admin-wrong-role"), { role: "usuario", activo: true });
    await setDoc(doc(db, "admins/admin-inactive"), { role: "admin", activo: false });
    await setDoc(doc(db, "repartidores/driver-1"), { activo: true });
    await setDoc(doc(db, "repartidores/driver-2"), { activo: true });
    await setDoc(doc(db, "repartidores/driver-inactive"), { activo: false });
    await setDoc(doc(db, "franquicias/f1"), { nombre: "Franquicia de prueba" });
    await setDoc(doc(db, "pedidos/assigned"), order({ repartidorUid: "driver-1", estado: "preparando" }));
    await setDoc(doc(db, "pedidos/unassigned"), order({ trackingToken: "b".repeat(64) }));
    await setDoc(doc(db, "seguimientos", token), {
      pedidoId: "assigned", estado: "preparando", timestampMs: 1700000000000
    });
    await setDoc(doc(db, "seguimientos", "b".repeat(64)), {
      pedidoId: "unassigned", estado: "nuevo", timestampMs: 1700000000000
    });
  });
});

after(async () => {
  await env.cleanup();
});

test("public users cannot read or list private orders", async () => {
  const db = env.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(db, "pedidos/assigned")));
  await assertFails(getDocs(collection(db, "pedidos")));
  await assertFails(getDoc(doc(db, "franquicias/f1")));
  await assertFails(getDoc(doc(db, "repartidores/driver-1")));
  await assertFails(getDoc(doc(db, "deliverySecrets/assigned")));
});

test("public users can read one unguessable tracking document but cannot list tracking", async () => {
  const db = env.unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(doc(db, "seguimientos", token)));
  await assertFails(getDocs(collection(db, "seguimientos")));
});

test("customer can atomically create a valid private order and matching tracking document", async () => {
  const db = env.unauthenticatedContext().firestore();
  const pedidoRef = doc(collection(db, "pedidos"));
  const newToken = "c".repeat(64);
  const trackingRef = doc(db, "seguimientos", newToken);
  const batch = writeBatch(db);
  batch.set(pedidoRef, order({ trackingToken: newToken }));
  batch.set(trackingRef, { pedidoId: pedidoRef.id, estado: "nuevo", timestampMs: 1700000000000 });
  await assertSucceeds(batch.commit());
  await assertSucceeds(getDoc(trackingRef));
  await assertFails(getDoc(pedidoRef));
});

test("customer cannot create invalid totals, coordinates, quantities, products or orphan orders", async () => {
  const db = env.unauthenticatedContext().firestore();
  const badTotalToken = "0".repeat(64);
  await assertRejectedOrderBatch(db, order({ total: 1, trackingToken: badTotalToken }), badTotalToken);

  const invalidPhoneToken = '8'.repeat(64);
  await assertRejectedOrderBatch(db, order({ telefono: '123', trackingToken: invalidPhoneToken }), invalidPhoneToken);

  const invalidPaymentToken = '6'.repeat(64);
  await assertRejectedOrderBatch(db, order({ medioPago: 'bitcoin', trackingToken: invalidPaymentToken }), invalidPaymentToken);
  const inconsistentPaymentToken = '7'.repeat(64);
  await assertRejectedOrderBatch(db, order({ medioPago: 'efectivo_contraentrega', estadoPago: 'pagado', trackingToken: inconsistentPaymentToken }), inconsistentPaymentToken);

  const excessiveTotalToken = "2".repeat(64);
  await assertRejectedOrderBatch(db, order({ total: 30001, trackingToken: excessiveTotalToken }), excessiveTotalToken);

  const badLocationToken = "d".repeat(64);
  await assertRejectedOrderBatch(db, order({
    clienteLat: 999, clienteLng: 20, trackingToken: badLocationToken
  }), badLocationToken);

  const badLongitudeToken = "3".repeat(64);
  await assertRejectedOrderBatch(db, order({
    clienteLat: -34.6, clienteLng: 999, trackingToken: badLongitudeToken
  }), badLongitudeToken);

  const fractionalToken = "f".repeat(64);
  await assertRejectedOrderBatch(db, order({
    items: { Burger: 1.5 }, total: 22500, trackingToken: fractionalToken
  }), fractionalToken);

  const excessiveQuantityToken = "4".repeat(64);
  await assertRejectedOrderBatch(db, order({
    items: { Burger: 21 }, total: 315000, trackingToken: excessiveQuantityToken
  }), excessiveQuantityToken);

  const emptyCartToken = "5".repeat(64);
  await assertRejectedOrderBatch(db, order({
    items: {}, total: 0, trackingToken: emptyCartToken
  }), emptyCartToken);

  const unknownProductToken = "1".repeat(64);
  await assertRejectedOrderBatch(db, order({
    items: { ProductoDesconocido: 1 }, total: 15000, trackingToken: unknownProductToken
  }), unknownProductToken);

  await assertFails(setDoc(doc(db, "pedidos/orphan"), order({
    trackingToken: "e".repeat(64)
  })));
});

test("only active users with role admin can list orders and access admin-only documents", async () => {
  const db = env.authenticatedContext("admin-1").firestore();
  const result = await assertSucceeds(getDocs(collection(db, "pedidos")));
  assert.equal(result.size, 2);
  await assertSucceeds(getDoc(doc(db, "repartidores/driver-1")));
  await assertSucceeds(getDoc(doc(db, "franquicias/f1")));
  await assertSucceeds(getDoc(doc(db, "admins/admin-1")));
  for (const uid of ["admin-wrong-role", "admin-inactive"]) {
    const restrictedDb = env.authenticatedContext(uid).firestore();
    await assertFails(getDocs(collection(restrictedDb, "pedidos")));
    await assertFails(getDoc(doc(restrictedDb, "franquicias/f1")));
  }
});

test("driver can query only assigned orders and cannot list all orders", async () => {
  const db = env.authenticatedContext("driver-1").firestore();
  const assigned = await assertSucceeds(getDocs(query(
    collection(db, "pedidos"), where("repartidorUid", "==", "driver-1")
  )));
  assert.deepEqual(assigned.docs.map(d => d.id), ["assigned"]);
  await assertFails(getDocs(collection(db, "pedidos")));
  await assertFails(getDoc(doc(db, "pedidos/unassigned")));
  await assertFails(getDoc(doc(db, "franquicias/f1")));
  await assertFails(getDoc(doc(db, "admins/admin-1")));
  await assertFails(getDoc(doc(db, "deliverySecrets/assigned")));
});

test("driver can follow only valid delivery state transitions and update GPS", async () => {
  const db = env.authenticatedContext("driver-1").firestore();
  await assertFails(updateDoc(doc(db, "pedidos/assigned"), { estado: "entregado" }));
  await assertFails(updateDoc(doc(db, "seguimientos", token), { estado: "entregado" }));
  await assertSucceeds(updateDoc(doc(db, "pedidos/assigned"), {
    estado: "en_camino", deliveryLat: -34.6, deliveryLng: -58.4, deliveryTs: 1700000001000
  }));
  await assertSucceeds(updateDoc(doc(db, "seguimientos", token), {
    estado: "en_camino", deliveryLat: -34.6, deliveryLng: -58.4,
    deliveryTs: 1700000001000, actualizadoMs: 1700000001000
  }));
  await assertFails(updateDoc(doc(db, "pedidos/assigned"), { estado: "preparando" }));
  await assertFails(updateDoc(doc(db, "pedidos/assigned"), {
    estado: "entregado", entregadoMs: 1700000002000
  }));
  await assertFails(updateDoc(doc(db, "seguimientos", token), {
    estado: "entregado", actualizadoMs: 1700000002000
  }));
  await assertFails(updateDoc(doc(db, "pedidos/assigned"), { total: 1 }));
  await assertFails(updateDoc(doc(db, "pedidos/unassigned"), { estado: "en_camino" }));
  await assertFails(updateDoc(doc(db, "pedidos/assigned"), { deliveryLat: 500 }));
});

test("admin can assign a driver and synchronize tracking status", async () => {
  const db = env.authenticatedContext("admin-1").firestore();
  await assertSucceeds(updateDoc(doc(db, "pedidos/unassigned"), { repartidorUid: "driver-2" }));
  await assertSucceeds(updateDoc(doc(db, "pedidos/assigned"), { estado: "preparando" }));
  await assertFails(updateDoc(doc(db, "pedidos/assigned"), { estado: "entregado" }));
  await assertFails(updateDoc(doc(db, "seguimientos", token), { estado: "entregado" }));
  await assertSucceeds(updateDoc(doc(db, "seguimientos", token), {
    estado: "preparando", actualizadoMs: 1700000002000
  }));
});

test("tracking tokens must match the order and tracking document in the same batch", async () => {
  const db = env.unauthenticatedContext().firestore();
  const pedidoRef = doc(collection(db, "pedidos"));
  const batch = writeBatch(db);
  batch.set(pedidoRef, order({ trackingToken: "f".repeat(64) }));
  batch.set(doc(db, "seguimientos", "e".repeat(64)), {
    pedidoId: pedidoRef.id, estado: "nuevo", timestampMs: 1700000000000
  });
  await assertFails(batch.commit());
});

test("inactive or unknown drivers cannot read assigned orders", async () => {
  for (const uid of ["driver-3", "driver-inactive"]) {
    const db = env.authenticatedContext(uid).firestore();
    await assertFails(getDocs(query(collection(db, "pedidos"), where("repartidorUid", "==", uid))));
  }
});
