# Progreso del desarrollo · 23 de diciembre de 2026

Vista previa de Windows 0.10.1 en dist\modernizacion. Se conserva la distribución anterior y no se instaló sobre ella. El historial anterior continúa en PROGRESO.md. Las decisiones y los límites se detallan en ARCHITECTURE.md, MIGRATION.md y PERFORMANCE.md.

|Fase|Cambio y beneficio|Comprobación|Pendiente y siguiente paso|
|---|---|---|---|
|0 · Protección y auditoría|Copia privada y Git antes de las modificaciones. Revisión recogida en AUDIT.md y banco aislado para disponer de referencia.|214 hashes, quick_check de las dos copias y mediciones de referencia.|Ampliar la muestra a sesiones largas, equipos distintos y datos multimedia de prueba.|
|1 · Seguimiento|Se sustituye PowerShell residente por ProcessWatch.cs, se migra la lógica a TS, se evitan consultas repetidas y se comprueba la cuota con la nueva foto incluida. Electron actualizado y dos dependencias de assets redundantes retiradas.|22 pruebas iniciales, proceso real por ruta, inicio de interfaz y banco SQLite. La lectura de vínculos baja de 8,24 a 0,74 ms.|Validar lanzadores, juegos protegidos y suspensión. El detector omite procesos cuya ruta no se puede consultar.|
|2 · Gráficos y energía|Three.js diferido, pausa al ocultar y liberación del visor. Evita renderizar el inicio oculto y conserva el modo ligero.|Museo, movimiento y aventuras. Una prueba observaba el formulario antes del repintado. Se corrigió la espera y se mantuvo la comprobación de estilo. Dos ciclos de reanudación correctos.|Medir tras alternar vitrinas durante una sesión larga.|
|3 · Seguridad y datos|Filtro IPC tipado y validación de emisor. Exportación manual asíncrona con destino exclusivo. Se mantienen claves de Steam solo en memoria.|25 pruebas correctas, sin omisiones, incluidos exportación, selección de aventura y rechazo de solicitudes inválidas. Typecheck correcto.|Extender los contratos al contenido anidado y separar más repositorios. No se usaron claves reales.|
|4 · Entrega|Paquete Windows x64 e instalador NSIS separados y documentación actualizada.|Pruebas de catálogo, música, vitrinas, movimiento y aventuras con salida 0. Muestra de música de 29,99 s y sonido de clic. El ejecutable empaquetado completó --prueba --museo con capturas nuevas, incluidas neon.png y light.png. Hash de ambas bases originales sin cambios.|Instalador sin firma y sin ejecutar. Faltan pruebas de FPS en juego y revisión de dependencias del empaquetador.|

## Seguridad y distribución

npm audit pasó de 11 alertas a 10 (5 altas y 5 moderadas, ninguna crítica). Persisten dependencias de electron-builder, incluidas tar, plist, minimatch y semver. npm audit fix sin forzar no las resolvió. La solución forzada propuesta incluye bajar electron-builder a 25.1.0 con cambios incompatibles. Revisar versiones compatibles y volver a probar NSIS en un entorno limpio antes de distribuir públicamente. El árbol de herramientas también requiere protección aunque no se ejecute al jugar.

Instalador local Savepoint-0.10.1-Windows.exe, SHA-256 DE1E49C79874FCDD6D288C971504E705DC0FEE901C16D811E033CC575331FA7D. No se ha certificado compatibilidad con sistemas antitrampas ni se ha probado el instalador sobre una instalación existente.
