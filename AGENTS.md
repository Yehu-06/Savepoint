# Trabajo en Savepoint

Aplicación de escritorio personal para Windows x64. Conservar diseño, historias, música, progreso y datos del usuario. Leer ARCHITECTURE.md, PROGRESS.md y el apartado relevante de ROADMAP.md. El contexto histórico recoge propuestas, algunas ya sustituidas.

## Ciclo local

- Node 24, npm, .NET Framework x64. Instalar con npm.cmd ci. Si falta el runtime de Electron ejecutar node node_modules/electron/install.js tras verificar la versión bloqueada.
- npm.cmd run build compila TypeScript y los dos auxiliares. npm.cmd run typecheck comprueba los contratos. npm.cmd start compila y abre la biblioteca real, por lo que las pruebas usan npm.cmd test y perfiles aislados.
- npm.cmd run model regenera assets/exhibit.js tras modificar eclipse.mjs o engraving.mjs. No editar el paquete minificado a mano.
- Ejecutar test:museum, test:motion, test:journey, test:catalog y test:music mediante npm.cmd run según el área. En serie porque comparten perfil de prueba. Catálogo, música y algunos recorridos usan red. Medir aparte con npm.cmd run bench.
- Empaquetar en un destino separado de la distribución anterior. Verificar el ejecutable con --prueba y comprobar la salida del proceso. No instalar sobre la versión del usuario sin su indicación.

## Convenciones

TypeScript estricto en src, salida CommonJS en generated. Preferir unknown con validación en los límites. Usar Prettier con --single-quote --no-semi. Mantener el puente sin eventos Electron expuestos y comprobar acciones y datos en el proceso principal. Usar SQL parametrizado y transacciones para operaciones compuestas.

Crear copia verificada antes de migrar datos reales y conservar puntos Git. Nunca incluir bases, claves, perfiles, rutas privadas ni registros personales en Git. No pedir privilegios de administrador para detectar juegos. Sin inyección, lectura de memoria, controladores ni modificación del juego. Comprobar que temporizadores, recursos WebGL, procesos y escuchas tienen cierre. Registrar resultados y limitaciones medidos en los documentos del proyecto.
