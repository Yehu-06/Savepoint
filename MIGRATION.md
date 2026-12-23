# Migraciones y recuperación

## Estado local

|Etiqueta Git|Alcance|
|---|---|
|base-0.10.0|Fuentes y recursos originales anteriores a la auditoría.|
|auditoria-0.10.0|Diagnóstico y medición anterior.|
|seguimiento-1|TypeScript estricto, C# de lectura limitada, consultas y actualización de dependencias.|
|reposo-1|Motor bajo demanda y suspensión.|
|puente-1|Validación del puente y copias asíncronas.|
|preview-0.10.1|Documentación y verificación de la entrega.|

El repositorio local no contiene datos ni ejecutables de distribución. La copia privada previa está en %LOCALAPPDATA%\Savepoint-Backups\pre-modernizacion-20261223-125749 con proyecto, datos y SHA256.json. Son archivos personales en claro. Nunca publicar ese directorio. Se verificaron 214 archivos, las dos bases copiadas con quick_check y la coincidencia posterior de los dos originales.

SQLite conserva user_version 1. Se añade solo el índice aventuras_por_juego mediante IF NOT EXISTS. La versión anterior puede ignorarlo. No se convierte la biblioteca de trabajo durante las pruebas. Las exportaciones usan la API asíncrona de SQLite, necesitan espacio temporal adicional y mantienen el nombre final exclusivo. Las copias previas a migración y traslado de carpeta conservan el mecanismo síncrono.

## Volver atrás

Cerrar desde la bandeja. Usar la distribución anterior conservada en dist\win-unpacked o extraer la etiqueta base-0.10.0 a otro directorio con git worktree add --detach ..\Savepoint-base base-0.10.0. No hace falta restaurar SQLite para volver a la versión anterior. Para recuperar datos, conservar primero la versión más reciente junto con sus auxiliares, verificar hash y quick_check sobre una copia y seguir README.md. Nunca sustituir una biblioteca abierta ni perder sesiones posteriores.

## Estrategia

TypeScript 5.9.3 emite .cjs desde .cts. strict, noImplicitReturns, noUncheckedIndexedAccess y noEmitOnError están activos. Se migraron el detector, el filtro IPC y el servicio de exportación. Siguen en JS los dominios y el renderer. Próxima unidad de migración propuesta, repositorio de sesiones con pruebas sobre la misma base temporal.

No se sustituyó Electron. Si persiste un problema medido, crear una rama con un adaptador Tauri que reutilice HTML, CSS, Three.js y contratos. Implementar biblioteca de prueba, una sesión real detectada, bandeja, una foto, audio por rangos y una vitrina. Comparar ambos paquetes en el mismo equipo y datos, alternando orden con varias repeticiones. Incluir arranque visible, memoria de todos los procesos, GPU, FPS, tamaño instalado incluido runtime si falta, accesibilidad y errores de reanudación. Presentar resultados y coste de mantenimiento antes de proponer sustitución. Sin prueba equivalente no se atribuyen cifras a Tauri.

## Trofeos 0.11.0

Referencia de partida preview-0.10.1. Se archivó el código junto a copias verificadas de ambas bases en %LOCALAPPDATA%\Savepoint-Backups\pre-trofeos-20261223-133117. La prueba sobre un duplicado conservó los recuentos de 16 tablas previas, con quick_check correcto y sin infracciones de claves foráneas. Las tablas nuevas son aditivas. No alternar dos versiones escribiendo la misma base, puesto que la anterior desconoce los trofeos nuevos y sus reglas. La primera apertura de la versión nueva inicializa el registro de trofeos. Véase TROPHIES.md.

## 0.11.1 · Cuenta de Steam

Se preservó preview-0.11.0 y se archivaron las fuentes y copias verificadas en %LOCALAPPDATA%\Savepoint-Backups\pre-cuenta-20261223-135610. No hay conversión de tablas al iniciar. La primera conexión crea fichas para los juegos nuevos, conserva las anteriores y guarda AppID, propietario y minutos de Steam en los metadatos de juego. Cerrar sesión no revierte la importación.
