// Configuración exclusiva de la rama aureo/pruebas.
// No completar con datos de producción. Copiar la configuración de la app web
// creada dentro del proyecto Firebase aureo-staging-52143.
const STAGING_CONFIG = Object.freeze({
  apiKey: "PENDIENTE_CONFIGURAR_EN_FIREBASE",
  authDomain: "PENDIENTE_CONFIGURAR_EN_FIREBASE",
  projectId: "aureo-staging-52143",
  storageBucket: "PENDIENTE_CONFIGURAR_EN_FIREBASE",
  messagingSenderId: "PENDIENTE_CONFIGURAR_EN_FIREBASE",
  appId: "PENDIENTE_CONFIGURAR_EN_FIREBASE"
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
  return { ...STAGING_CONFIG };
}
