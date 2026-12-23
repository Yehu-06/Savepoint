# Auditoría inicial · 23 de diciembre de 2026

Referencia local base-0.10.0, e5971d2. Se revisaron las entradas de aplicación, consultas, puentes, recursos, auxiliares, pruebas y configuración del empaquetador. Es una revisión de ingeniería con mediciones locales, sin prueba de penetración ni certificación de compatibilidad.

|Área|Diagnóstico inicial|Decisión y riesgo|
|---|---|---|
|Escritorio|Electron 44.4.5, CommonJS, DOM global y CSS. Raíz plana, assets, dist y pruebas mezclados. main.cjs coordina ciclo de vida, IPC, álbum, red y diálogos.|Conservar flujo de usuario. Extraer primero límites con más riesgo y contratos estrictos.|
|Biblioteca|SQLite síncrono, parámetros y transacciones. Tablas posteriores comparten user_version 1. snapshot materializa JSON, rutas, sesiones, fichas y logros incluso para consultar preferencias.|Separar lecturas puntuales, indexar, versionar futuros cambios incompatibles. Mantener migrador histórico y pruebas de recuperación.|
|Seguimiento|PowerShell residente enumera procesos cada 5 s. N+1 consultas por muestra, búsqueda anidada de sesiones y aventuras. Pulso cada 15 s sin sesión.|Medir auxiliar por separado. Reemplazar por consulta externa de permisos limitados, respetando rutas completas, sesiones manuales y dos ausencias.|
|Interfaz|ui.js recompone HTML completo. Estado global entre música, cápsulas, consola, logros y vitrinas. Selección de partida repetida en UI y detector.|Evitar trabajo oculto, después pruebas de paridad y selectores comunes. No cambiar el aspecto.|
|Gráficos|Three.js se carga al arrancar. La caché del modelo queda referenciada, hay temporizadores y animaciones ocultas. Ya existe cancelación por escena.|Diferir motor, liberar al ocultar. El riesgo de retención no demuestra una fuga creciente. Falta prueba de larga duración.|
|Multimedia|Fotos base64 en SQLite, conversión JPEG en proceso principal, límite previo que no suma la captura entrante. VACUUM INTO síncrono.|Corregir cuota y desacoplar exportación manual. Mantener copia de migración y traslado bloqueantes hasta garantizar exclusión.|
|Confianza|Aislamiento y sandbox, navegación restringida, CSP y validaciones por proveedor. Puente genérico con comprobación parcial del emisor. El preload reenvía el evento intro. Steam usa claves en memoria, no requiere persistencia.|Validar ventana, marco, URL y acciones. Evitar exponer eventos. Revisar secretos de formularios, excepciones y rutas.|
|Dependencias|npm audit inicial con 6 altas y 5 moderadas, incluido Electron. Las dependencias figuran como desarrollo aunque algunas se distribuyen. Fuentes e iconos ya locales.|Actualizar dentro de rama, conservar licencias y recursos. No aplicar cambios forzados.|
|Distribución|Build NSIS para Windows x64, C# compilado localmente, sin Git anterior.|Puntos de recuperación privados, pruebas aisladas y empaquetado separado.|

El inventario excluye dependencias generadas de la revisión línea a línea. No se conectaron cuentas reales. Ver PERFORMANCE.md para alcance de las mediciones y PROGRESS.md para el estado posterior.
