// Configuración exclusiva de la rama aureo/pruebas.
// Estos valores pertenecen al proyecto Firebase STAGING aureo-staging-52143.
// No reemplazar por credenciales del proyecto productivo.
const STAGING_CONFIG = Object.freeze({
  apiKey: "AIzaSyAzSpzq9gFQBKZ3vmPo5oGduZTnLjo5dIk",
  authDomain: "aureo-staging-52143.firebaseapp.com",
  projectId: "aureo-staging-52143",
  storageBucket: "aureo-staging-52143.firebasestorage.app",
  messagingSenderId: "84589951409",
  appId: "1:84589951409:web:d9671cdb32b98c5c23e590",
  measurementId: "G-42D21ZY337"
});

export function getAureoFirebaseConfig() {
  if (STAGING_CONFIG.projectId !== "aureo-staging-52143") {
    throw new Error("AUREO PRUEBAS: se bloqueó una configuración que no es de staging.");
  }
  const required = ["apiKey", "authDomain", "storageBucket", "messagingSenderId", "appId"];
  const missing = required.filter(key => !STAGING_CONFIG[key] || STAGING_CONFIG[key].startsWith("PENDIENTE_"));
  if (missing.length) {
    throw new Error("AUREO PRUEBAS: falta completar la configuración web de Firebase STAGING (" + missing.join(", ") + "). No se conectó a ninguna base de datos.");
  }
  if (!STAGING_CONFIG.authDomain.endsWith("aureo-staging-52143.firebaseapp.com") ||
      !STAGING_CONFIG.storageBucket.startsWith("aureo-staging-52143.")) {
    throw new Error("AUREO PRUEBAS: la configuración no corresponde al proyecto STAGING esperado.");
  }
  return { ...STAGING_CONFIG };
}
