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

## Entrega 0.11.0 · 23 de diciembre de 2026

|Fase|Resultado y validación|Límite siguiente|
|---|---|---|
|1. Registro|Tablas nuevas y migración ensayada en copia de las 16 tablas previas. Originales verificados por hash.|Probar bibliotecas grandes.|
|2. Steam|OpenID, perfil, biblioteca, importación por juego, sondeo, caché y recuperación. Consulta pública real de porcentajes y ficha de Cyberpunk 2077. Respuestas controladas para los métodos privados.|Probar con una cuenta autorizada y permisos reales.|
|3. Rareza|Umbrales comprobados en los bordes. Los trofeos guardan su clasificación.|Sin porcentaje oficial se deja la rareza pendiente.|
|4. Vitrinas|Cinco piezas SVG y filtros. Capturas revisadas a 1340 y 920 px de ancho.|Validar más escalas de Windows.|
|5. Generador|Seis guías locales, fichas públicas y metas de diario. Persistencia y modo local probados.|La cobertura de contenidos específicos varía según el título.|
|6. Confirmación|Partida, fecha, comentario, dificultad, foto y vínculo de clip. Se comprobó edición, favorito y separación de juegos.|El clip depende de la ruta original y códecs disponibles.|
|7. Detección|Diario y JSON de Minecraft Java. Un archivo temporal cambió durante la sesión, dio un aviso y dejó de observarse al finalizar.|Falta validar en un mundo real. OCR y Overwolf siguen en evaluación.|
|8. Avisos|Se verificó la ventana de aviso sin foco en un perfil aislado. Ceremonias, salto, repetición y postal probados.|Comprobar visibilidad en pantalla completa y captura durante un juego real.|
|9. Sala global|Estadísticas, favoritos, colecciones y cronología en Recuerdos. Se conserva la selección de partidas.|Las horas históricas solo reflejan las registradas por Savepoint.|
|10. Entrega|35 pruebas Node correctas, TypeScript estricto y recorridos de interfaz, museo, música, catálogo, aventuras y movimiento. Paquete Windows ejecutado con --prueba --museo y salida 0.|Sin firma, sin instalar y sin medición de FPS en partida.|

Paquete separado en dist\trofeos. SHA-256 del instalador 0.11.0 DE2C0ECFD1E739C13C10CFA9FE27DB222140C6DA07C68C1CCBABA3C306E37109. Ver TROPHIES.md y PERFORMANCE.md.

## Cuenta global · 0.11.1

La barra superior y Ajustes ofrecen una sola conexión a Steam. La biblioteca y los logros se sincronizan automáticamente. Una ficha ambigua no se modifica. Los juegos que abres pasan al principio de la cola. Las portadas remotas se piden a demanda. La opción de recordar cuenta usa safeStorage y el cierre borra la credencial local sin retirar las partidas ni los logros.

Pasaron 38 pruebas Node, el recorrido de interfaz, el museo y el catálogo en vivo. Se comprobó el cifrado en Windows con un secreto de prueba y la eliminación al cerrar sesión. El paquete dist\cuenta-steam ejecutó --prueba --museo con salida 0. El instalador local sigue sin firmar. SHA-256 F4D3FE29B57CE50C736BC42554E61B234F7B02D7B7ACEC8A5F2ABBEC32BF5DDD.

Prueba adicional con node_modules\.bin\electron.cmd scripts/steam-flow.cjs después de compilar. El recorrido usa un perfil temporal y respuestas controladas de identidad y API, comprueba los controles reales, la importación de dos juegos, el buscador, la vitrina, los logros obtenidos y pendientes y el cierre de sesión. El primer intento dejó la ventana oculta, lo que pospone las actualizaciones de interfaz. Con la ventana activa sin foco el flujo se completó. Queda validar la autorización externa y los permisos de una cuenta real.

## Música y navegación · 0.11.2

La tarjeta de Inicio y su ficha comparten el mismo reproductor y la misma solicitud. La muestra depende de la disponibilidad de Deezer y termina al finalizar el fragmento. Los cambios de sección, el silencio y las sesiones activas cancelan la reproducción.

Pasaron 38 pruebas Node y los recorridos de interfaz, música, movimiento, catálogo, aventuras y museo. La prueba musical verificó una muestra de 29,99 s, continuidad sin pausa ni recarga al abrir y redibujar la ficha, clic rápido, parada manual y silencio en vitrina. Se revisó la animación de entrada con renderizado fuera de pantalla. El ejecutable de dist\armonia terminó --prueba --musica con salida 0. Instalador x64 sin firma, SHA-256 7953901CDDF566A79FEAF812C27B9361CE8DBAB7391BC549379DFE804CFA01A9.

## Constelación · 0.12.0 · 23 de diciembre de 2026

Rama constelacion sobre preview-0.11.2. Se preserva el perfil y no cambia el esquema de datos. constellation.js y constellation.css implementan navegación, biblioteca, diario, menús y arte generado. ui.js y console.js conectan las vistas. journey.js controla la transición y el retorno. collection.js, steam.cjs, soundtrack.js y signature.js contienen los cambios de recuento y sonido.

Pruebas correctas de typecheck, npm test (38 pruebas y recorrido Electron), test:motion, test:music, test:catalog, test:journey y test:museum. El primer recorrido de movimiento buscaba las partículas retiradas y se actualizó para comprobar la portada en vuelo y el foco. Una captura de música esperaba una animación pausada. Se restringió la pausa a los efectos continuos y se excluyeron las animaciones pausadas de la espera de captura. El recorrido Steam con respuestas controladas terminó con salida 0 y dos avisos del proceso gráfico al cerrar. No se inició sesión en una cuenta real.

El instalador x64 sin firma está en dist/constelacion. SHA-256 65F96A06D9101C0A3E860959C4C4D5695990D4CE35721144512EBD2348F19028. Ejecutable empaquetado con --prueba --museo verificado con salida 0.

La revisión local está en dist/Revision-0.12.0/index.html. scripts/visual.cjs usa un perfil temporal y datos ficticios. Con SP_RECORD=1 usa scripts/record.cjs para grabar solo la aplicación. La primera ejecución consulta ilustraciones del catálogo y guarda la selección en .prueba. Se comprobaron las dos resoluciones, la escala emulada de Chromium al 125 % y 150 %, el retorno al elemento 401 con 500 juegos y búsqueda activa, Escape, cinco cambios rápidos, nombre largo, modo local, 0 y 7 juegos, modo reducido, sesión simulada y la suma 67 + 3 con 57 logros sin clasificar. Las tres grabaciones WebM se decodificaron y se revisó el menú. El capturador registró 79–80 imágenes en unos 4,65 s por recorrido. No mide suavidad a frecuencia de monitor.

Pendiente de otra entrega. Afinar los estados vacíos de Personajes y Estadísticas, agrupación por aventura dentro del mes, opciones secundarias de la vitrina, control del tamaño de lectura y la coreografía de Eclipse. Falta contraste en monitores físicos a distintas escalas.

## 0.13.0 · Clips sorpresa

Vista previa en dist/momentos, ejecutable probado en perfil aislado. Pasaron 43 pruebas. Pendiente completar la captura automática en primer plano y medir el impacto en juegos reales. Ver CLIPS.md.
## 0.14.0 · Descubrir

47 pruebas correctas y verificación del ejecutable en dos recorridos con perfil aislado. Steam en vivo, proveedores opcionales con respuestas controladas. Ver DESCUBRIR.md.
## 0.15.0 · Jugar hoy

49 pruebas de Node, typecheck, Electron, movimiento, recorridos, catálogo, música y museo correctos con perfiles aislados. Verificadas entradas desde Biblioteca y Recuerdos con muestras de Deezer. El ejecutable de dist/hoy completó --prueba y --prueba --descubrir con código 0. Capturas en dist/Revision-0.15.0. Instalador sin firma SHA-256 AC90382B0A45DE813619B57E9BA714B700AC96071C8939370F2179FE1406B646. Precisión sin medir con usuarios reales. Instant Gaming y Eneba solo abren búsquedas.
## 0.16.0 · Movimiento

Se verificaron typecheck, npm.cmd test (49 pruebas y la interfaz de Electron), test:motion, test:museum, test:journey, test:catalog, test:music, --descubrir y --momentos con perfiles aislados. Windows indicó movimiento reducido. La prueba de vitrinas solicita explícitamente la ceremonia completa y test:motion comprueba también el modo reducido. No se modificaron las preferencias del equipo.

El recorrido sin audio de dist/Revision-0.16.0/movement.webm dura unos 11 segundos a 1366 × 768. Para repetirlo en PowerShell, limpia ELECTRON_RUN_AS_NODE, establece $env:SP_RECORD='movement' y ejecuta node_modules\.bin\electron.cmd scripts/visual.cjs. La captura usa datos de prueba y emula la preferencia de movimiento normal. Al estar fuera de foco no muestra la luz ambiental.

Paquete x64 independiente sin firma en dist/movimiento. Savepoint.exe terminó con código 0 en --prueba y --prueba --movimiento. No se instaló sobre la distribución anterior. SHA256 del instalador 10CDA1CA641769B8326F51100939FB704680054108F5040B5FAC7AAE5FF64E34.

## 0.17.0 · Órbita

Selección de efectos para Biblioteca, ficha y diario. Pasaron typecheck, npm.cmd test (49 pruebas e interfaz), test:journey y test:motion. Se probó la interrupción al volver a una biblioteca con búsqueda, el foco, el fallo simulado con borrador y reintento, la llegada al icono con tolerancia de 2 px y la ausencia de órbita al reducir movimiento. Las pruebas usaron perfiles temporales. No se repitió la matriz de escalado, catálogos grandes o sincronización Steam.

SP_RECORD=orbit en scripts/visual.cjs graba el recorrido con foto. La grabación muda de 1366 × 768 se decodificó con Chromium. dist/Revision-0.17.0 incluye el vídeo, una imagen del guardado y las capturas comparables de 0.16 y 0.17 con cinco juegos. Paquete independiente x64 sin firmar en dist/orbita. Salida 0 con --prueba y --prueba --movimiento. SHA256 del instalador D2460558ABD673C0CF3C1C83F6AE47295D6F1592370A3DE49A7368C719CF3409.

## 0.18.0 · Arranque e Inicio

Pasaron typecheck, npm.cmd test (49 pruebas e interfaz), test:motion, test:journey y test:music (muestra real de 29,99 s). Se comprobaron Escape, desmontaje y marca estática. El ejecutable de dist/inicio terminó con código 0 en --prueba y --prueba --movimiento. Instalador independiente x64 sin firma. SHA256 EDD72F55395C5360785F451412D6F1D586C8966AF40B865A244268FE27EB34C2.

node_modules\.bin\electron.cmd scripts/boot.cjs utiliza un perfil temporal, diez juegos y arte en caché de scripts/visual.cjs. Se verificó el arranque en frío maximizado, cinco selecciones con ratón, cinco con teclado, correspondencia entre título, acción y selección, navegación a la ficha, vuelta con foco y desplazamiento, cierre a bandeja y reapertura mediante el evento de clic del icono. Se simularon una decodificación pendiente y un fallo para comprobar el descarte de respuestas tardías y la alternativa de portada. La prueba también comprueba movimiento reducido. El escalado del 125 % se forzó en Electron sin alterar Windows. Se verificó la decodificación del vídeo en Chromium. Los archivos de revisión se encuentran en dist/Revision-0.18.0.

## 0.19.0 · Inicio, música y gestos laterales

Pasaron typecheck, npm.cmd test (49 pruebas e interfaz), test:motion, test:music y test:journey. Se verificaron los 13 controles laterales, movimiento reducido, relieve y reflejo de Inicio, entrada por portada y acción de cabecera, apertura rápida, continuidad sin pausa o recarga y reactivación al quitar silencio. Se usaron muestras reales de Deezer en el reproductor de prueba silenciado. Se midieron posición y volumen del elemento de audio, sin comprobar la salida física del equipo. La disponibilidad depende del catálogo y la conexión.

node_modules\.bin\electron.cmd scripts/boot.cjs --menu grabó el vídeo mudo de dist/Revision-0.19.0/inicio.webm. Se comprobó el paquete x64 sin firma en dist/gestos. --prueba, --prueba --movimiento y --prueba --musica terminaron con código 0. SHA256 del instalador B448FA5FC39592E178FD6A02AD5983B4CB824C12D89CC2F51EAAC312C45DB652.

## 0.20.0 · Vuelo de portada

Pasaron typecheck, npm.cmd test (49 pruebas e interfaz), test:motion, test:music y test:journey. Se probaron interrupciones con Atrás y cambio de pestaña, la recuperación del foco y la continuidad de audio de muestra. Tras ajustar el tamaño y la posición se repitió la grabación de clics desde Inicio y Biblioteca con escala del 125 % en Electron. Vídeo sin audio en dist/Revision-0.20.0/inicio.webm. Se verificaron --prueba y --prueba --movimiento en el ejecutable x64 independiente de dist/vuelo, ambos con salida 0. SHA256 del instalador sin firma 677C175A79ED6EFE365F73AF7FB34F0A0DA96462BE975CB4CC88C2BDBD0217B9.

## 0.21.0 · De portada a panorámica

Transición adaptada del HTML y vídeo de referencia. Se verificaron Inicio con Cyberpunk 2077 y Biblioteca con Elden Ring en un perfil temporal. Pasaron typecheck, 49 pruebas generales, interfaz, test:motion, test:music con muestra real de 29,99 s y test:journey. El ejecutable de dist/expansion terminó con código 0 tanto en --prueba como en --prueba --movimiento. Grabación sin audio en dist/Revision-0.21.0/inicio.webm. Instalador x64 sin firma, sin instalar. SHA-256 1CAE23E65D78ADCD6F8209ED42B192769B4E2847D124D35C5E3B706F242189BD.

## 0.22.0 · Biblioteca y cronología

Pasaron typecheck, 54 pruebas Node, Electron, test:journey, test:music, test:motion, test:museum y test:catalog. El recorrido de aventuras abre la panorámica de Project Zomboid obtenida por AppID, comprueba el guardado, 14 retos locales, la retirada y restauración de un juego, personajes, cronología y mapa. La prueba musical reprodujo una muestra de 29,99 s. Se verificaron los metadatos de Unshaken, Elden Ring y Welcome To Los Santos con Deezer. Sin coincidencia fiable para Project Zomboid. Referencias de diseño de retos en https://projectzomboid.com/blog/the-game/ y del álbum en https://www.rockstargames.com/newswire/article/25o241181789aa/The-Music-of-Red-Dead-Redemption-2-Original-Soundtrack-Out-Now.

La cuenta de Steam se simuló en las pruebas de incorporación, minutos y exclusión. No se usó una cuenta personal ni se midió el retardo del proveedor. Los juegos sin guía dependen de las mecánicas identificables en la descripción. No se midieron bibliotecas grandes en esta versión.

Capturas de prueba en dist/Revision-0.22.0. Ejecutable x64 independiente en dist/cronologia con salida 0 en --prueba y --prueba --viajes. Instalador sin firmar ni instalar. SHA-256 13C2EA061B281F1CBCE1037E5F69E6B6E472B6EC699E2DDF457DF6E9729467B0.

## 0.22.1 · Instant Gaming y estudio de logros

Typecheck, 56 pruebas de Node, Electron y --prueba --descubrir correctos con perfiles aislados. Verificación de tres fichas reales y captura de Silksong en dist/Revision-0.22.1/offers.png. El paquete x64 de dist/precios terminó --prueba y --prueba --descubrir con código 0. Instalador sin firma, sin instalar. SHA-256 7F3AB7C760A8AEEFBDE190991BDED0F9F120BE11D13D26C774502EE125240C4D.

Ensayo del generador con 12 descripciones públicas y controles sintéticos. Nueve fichas activaron solo las tres metas de reserva. Ver ESTUDIO_LOGROS.md y scripts/goal-study.cjs. Sin cambios en catálogos ni reglas de producción.

## 0.23.0 · Precios automáticos y selección de retos

Typecheck, 59 pruebas Node, Electron, test:museum, test:journey y --prueba --descubrir correctos en perfiles temporales. En la prueba del índice se conservaron 15 657 rutas candidatas, incluidas ambiguas, en 1 381 332 bytes. Celeste, Terraria y Hollow Knight devolvieron un precio. Portal 2 y Stardew Valley indicaron falta de existencias. Se descartó la ambigüedad de Planet Zoo. Datos variables. Se comprobó visualmente la ficha de Silksong y la propuesta de Minecraft Java. Capturas en dist/Revision-0.23.0.

El ensayo local de logros con doce fichas produjo al menos tres propuestas en once casos. Véanse limitaciones en ESTUDIO_LOGROS.md. No se modificó el perfil personal. El ejecutable de dist/retos terminó --prueba, --prueba --descubrir y --prueba --museo con salida 0. Instalador independiente x64 sin firma y sin instalar. SHA-256 5C53C036098DE2FF39AAFA94726ABB87787B0C02B585D1BDCB624AC5EE48BA6B.

## 0.24.0 · Juego en segundo plano

Compilación, typecheck, 62 pruebas Node, Electron, test:motion, test:journey y --prueba --momentos correctos con perfiles aislados. Pruebas de protocolos de Steam y Epic mediante validación de las URL, sin iniciar los clientes. Prueba de migración de una biblioteca temporal con copia previa y comprobación de integridad.

node scripts/automatic-live.cjs --without-focus abrió mediante el lanzador local una ventana de ensayo real, detectó el proceso por carpeta y registró una sola sesión automática de 33 145 ms. Se rechazaron foto y vídeo sin foco. El recorrido positivo de node scripts/automatic-live.cjs requiere un escritorio interactivo con la ventana de ensayo en primer plano. Se obtuvo una repetición corta de 1 866 ms en un ensayo inicial. No se consiguió mantener el foco para confirmar conjuntamente foto y repetición. WindowClip unió y validó vídeos de prueba de 29 999 y 119 999 ms. Duraciones sujetas al espacio, foco y tiempo de codificación. Quedan por validar el arranque con Windows, las teclas globales, la bandeja y los clientes de tiendas durante una partida real.

El ejecutable x64 de dist/automatico terminó --prueba y --prueba --momentos con salida 0. Instalador independiente sin firma y sin instalar. SHA-256 7B2C96E3C11E765F7C685F1D2BBB9AF5B62090D1C7699DEF40B776C6801D6228. Se conservó la distribución anterior y no se abrió la biblioteca personal.

## 0.25.0 · Inicio inmediato, diario y catálogos

Pasaron typecheck, 67 pruebas Node y la interfaz de Electron. Se probaron test:journey, test:museum, test:motion, test:catalog, test:music, --prueba --descubrir y --prueba --momentos. Se actualizó el ensayo de las ceremonias que antes concedía Plus sin completar objetivos. El ejecutable de dist/diario terminó --prueba y --prueba --momentos con salida 0. Instalador x64 sin firma, SHA-256 72D51CC80FBA8566FC6C953F89990496C6D7B66D727CE8DC54024154805424C2. La biblioteca personal y las versiones anteriores quedaron intactas.

En un perfil temporal se pulsó Jugar en Biblioteca, se lanzó una ventana WinForms y el indicador apareció en 417 ms. Se guardó una sesión de 33 180 ms, se abrió el diario y se comprobó la persistencia de valoración y nota. Un ensayo con clips no vio el inicio dentro del plazo de 4 s. Tras ampliar el margen del ensayo y añadir diagnóstico, el indicador apareció en 619 ms y la sesión duró 63 311 ms, sin vídeo. La revisión de seis candidatos con un MP4 de prueba permitió reproducir, elegir dos y verificar sus miniaturas en el diario. No se probaron clientes reales ni una partida de una cuenta personal.

Se verificaron los metadatos de seis productos de Instant Gaming para PC, incluidos GOG.com, Rockstar y dos fichas regionales distintas de Elden Ring. La consulta de Steam ES devolvió precios por lote para dos títulos. El catálogo musical puede seguir sin disponer de una coincidencia fiable. La clasificación de actualizaciones y DLC depende de los grupos de Steam o de un mapa revisado. Se comprobaron los 137 códigos de Terraria y 57 de Cyberpunk 2077.

Validación final con --prueba --sesion --captura en desarrollo. En la última ejecución se abrió la sesión en 622 ms desde el clic. El ejecutable de ensayo se cerró a los 60 segundos y quedó una única sesión de 63 369 ms. Se revisó un clip sorpresa capturado de la ventana real, se seleccionó, se guardó en el álbum y se comprobó el diario en SQLite. El MP4 guardado ocupó 2 689 376 bytes. WindowClip probe validó 20 000 ms y devolvió 0. La captura depende de que Windows mantenga el foco en la ventana autorizada.

## Cierre de B01 y prueba conjunta con C07

Se sustituyó la reconstrucción global por una lectura con resúmenes y cambios por revisión. Los detalles de logros y clips se piden por juego. El historial de cada aventura avanza en páginas de 50 sesiones y la colección global en páginas de 40 trofeos. El índice de logros se prepara bajo demanda. La carga inicial agregada de 1.000 productos con 20.000 logros pasó de 3.122.160 a 606.461 bytes en la prueba P6. El tiempo de preparación en frío fue similar.

Pasaron el análisis de tipos, la compilación, 106 pruebas Node, el arranque en modo de ensayo, la prueba de 1.000 juegos y la comparación de recomendaciones incrementales. Las pruebas de B01 cubrieron también la interfaz, movimiento, música simulada, vitrinas, recorridos, catálogo y revisión de clips. El primer intento de recompilar durante la medición encontró ProcessWatch.exe en uso. Se esperó a que terminara el ensayo y se repitió la compilación con éxito.

La medición aislada con 30 fichas y la ventana oculta registró 936 ms de arranque sin juego y 629 ms con el ejecutable de prueba vinculado. La detección coincidió en ambos casos. Fueron ejecuciones individuales, sin comparación causal entre ellas. La interfaz mantuvo cero animaciones activas en segundo plano. Ver [resultados y límites](docs/RESULTADO_UNIVERSALIDAD.md).

## Clasificación automática de logros · revisión 3

La cola procesa todos los productos Steam al agregarlos, actualizar el catálogo o caducar la consulta. También revisa cachés antiguas. Se corrigió la lectura de Steam y se añadió la agrupación de Steam Hunters y la verificación de expansiones con la tienda. La clasificación personal funciona también en retos locales. Véanse [pruebas y cobertura por juego](docs/RESULTADO_UNIVERSALIDAD.md).

Pasaron 110 pruebas Node, tipos, compilación, interfaz, universalidad, vitrinas y recorridos. El paquete separado en dist/universal-grupos contiene los módulos comprobados. El ejecutable desempaquetado terminó con código 0 en modo --prueba. Instalador sin firma, SHA-256 7D22AAB8F0F48FA3F12AF7067BD337D1DA30359235970A538C56BD37F25768D7. No se instaló sobre la copia personal.

## Grupos de PlayStation para el catálogo de Steam · revisión 4

Se integró PSRay como respaldo sin cuenta de PSN. Se comprobaron nueve títulos en memoria con catálogos públicos y progreso de ensayo. Ver [cobertura y límites](docs/RESULTADO_UNIVERSALIDAD.md). Pasaron typecheck, compilación, 112 pruebas Node, el arranque en modo de prueba y los recorridos test:universal, test:museum y test:journey.

El paquete de dist/grupos-playstation contiene los módulos de clasificación verificados en app.asar. Savepoint.exe --prueba terminó con código 0. El instalador sin firma tiene SHA-256 2D0B0F4D57C37FAF54680D80AECEBCEED901C9844C981B19737A1D3D15FB3EF3. No se instaló sobre la copia del usuario.

## Limpieza de entregas y primera mejora de búsqueda musical

Se trasladaron a la Papelera 13.578.856.501 bytes de compilaciones anteriores, revisiones visuales, paquetes de revisión de 0.11.2, la demostración antigua y cachés gráficas del perfil de pruebas. Se verificó la huella del instalador en dist/grupos-playstation. Esta entrega se conserva sin cambios. Las nuevas demostraciones se generan en dist/preview. Se validó la generación en memoria.

El buscador y el filtro de álbumes comparan títulos completos. Las secuelas, adaptaciones y versiones pierden prioridad frente a una coincidencia exacta de banda sonora. Se probaron nueve títulos con metadatos sintéticos, incluidos los cinco de la matriz, una ficha manual, otro nombre nuevo y escritura no latina. La selección no depende de DLC ni logros. Pasaron typecheck, compilación, 114 pruebas Node y test:music con reproductor simulado. No se consultó el catálogo musical real ni se evaluó audio. Los cambios de búsqueda están en el código, pendientes de la próxima distribución.

## DLC y expansiones de Steam

Desde la ficha de un juego vinculado, Más acciones → DLC y expansiones permite buscar, revisar los archivos detectados y guardar marcas personales. Se consultó el catálogo de Terraria (2 contenidos), Cyberpunk 2077 (3), Elden Ring (3), Hollow Knight (2), Persona 5 Royal (0) y Project Zomboid (0). Las cifras incluyen extras como bandas sonoras y reflejan la consulta a la tienda española, sin atribuirlos al usuario. Los siete manifiestos locales se pudieron interpretar, ninguno con dlcappid directo. SteamCMD devolvió una asociación de depósito para la consulta pública de Cyberpunk 2077. Falta contrastar una instalación real de DLC de propiedad conocida con la cuenta del usuario.

Pasaron typecheck, compilación, 117 pruebas Node, arranque de ensayo, test:universal, test:music simulado y test:journey. Se probaron depósitos sintéticos, caché caducada, fallo de red, productos cruzados, alta desconocida, juego manual sin Steam y persistencia de marcas. Se inspeccionó la captura real de la interfaz con 45 contenidos de ensayo y se corrigió el ancho del buscador. Se conservó la entrega anterior. El instalador sin firma de dist/contenido-steam incluye la mejora musical previa. SHA-256 9EADECEB1D64391151630275F64F9C918A90E6E39C46AF16F11870CDC44109FF. Módulos verificados en app.asar y ejecutable desempaquetado con --prueba y salida 0.

## Recomendaciones personales y precios de Instant Gaming

Se integraron impresiones del diario, días de juego y prioridad de las notas explícitas. Se verificaron el motivo de la recomendación y la variedad de estudios con Electron, incluido el recorrido de prueba con catálogo real. En memoria se comprobaron Terraria, Cyberpunk 2077, Elden Ring, Hollow Knight, Persona 5 Royal, ejemplos sin DLC y sin logros, un alta manual y un nombre generado. Estas pruebas de preferencias usan valoraciones sintéticas. No se consultó el diario personal.

Con 1.000 juegos y 20.000 sesiones simuladas en SQLite, mediana de 30,60 ms para obtener el perfil en siete lecturas. El ensayo separado scripts/affinity-bench.cjs midió medianas de 34,54 ms para cálculo completo y 6,29 ms para el incremental en diez lotes. Coincidieron los resultados.

Se comprobó la búsqueda de Instant Gaming con seis títulos del índice español de pruebas. Cinco precios confirmados y un producto agotado. Las pruebas de interfaz comprobaron también la desvinculación, la recuperación automática y el rechazo de un origen distinto. La edición y la disponibilidad de los productos pueden cambiar. No se hicieron compras.

Pasaron typecheck, compilación, 124 pruebas Node, arranque de ensayo, test:universal, test:catalog y el recorrido --descubrir. Paquete sin firma en dist/afinidad-precios, SHA-256 B5835196656BDD492233512E27969DEBABD5CB9ABF9E7402BC2342475F542DB1. Se comprobó el contenido de app.asar y el ejecutable extraído terminó con código 0 en modo --prueba.

## 24 de diciembre de 2026 · Portadas y panorámicas de Steam

Se corrigió la entrada en cola de los juegos importados sin fila de arte y la persistencia de portadas. Electron decodificó siete portadas de 600 × 900 y siete fondos de 1920 × 620 de Steam para Terraria, Cyberpunk 2077, Elden Ring, Hollow Knight, Persona 5 Royal, Project Zomboid y Stardew Valley. Se revisó la captura de la ficha de Project Zomboid en un perfil de ensayo y se abrió su portada local con la red desactivada en preferencias.

Pruebas aisladas con 1.000 productos desconocidos, reapertura, aplazamiento, descarga simultánea, baja, datos dañados y conservación de selecciones manuales. En otra ejecución con 132 pares de datos sintéticos de 1 MiB codificado por imagen, ambas cuotas retiraron los más antiguos sin tocar los manuales. Media de 1,10 ms por consulta de cola en 1.000 consultas en memoria. Pasaron typecheck, compilación, 126 pruebas Node, arranque de ensayo, test:universal, test:catalog, test:museum y test:journey. Se repitieron las 126 pruebas tras optimizar la consulta de tamaño con octet_length.

Paquete sin firma dist/arte-steam/Savepoint-0.25.0-Windows.exe, SHA-256 7AEFE3DB3ECDED408497E288353FE953F3BC83AEECEF8584BC62C3A464FF227C. Se verificaron los módulos de app.asar y el ejecutable extraído terminó con código 0 en modo --prueba. No se instaló ni se abrió el perfil personal. Quedan sin medir la sincronización prolongada de una cuenta real grande y la cobertura para productos retirados. La obtención de imágenes no consulta el estado de DLC ni logros. No se verificó la ausencia de esos datos en las fichas reales.

## 24 de diciembre de 2026 · Seguimiento externo y clips sorpresa

Se amplió ProcessWatch para consultar los productos de Steam instalados y se añadió confirmación de dos lecturas para iniciar sin ruta vinculada. Se aplaza la presentación del diario durante el bloqueo o suspensión. Tras un fragmento interrumpido la espera vuelve al intervalo inicial. El ensayo --sesion --captura ahora falla explícitamente si falta el vídeo guardado.

Pasaron typecheck, compilación, 129 pruebas Node, Electron, test:universal y --prueba --momentos. Se probaron 1.000 identificadores simulados, ambigüedad, exclusiones, señal intermitente, pausa manual y reintento con foco estable. La prueba de Jugar con un ejecutable de ensayo mostró la sesión en 207 ms, guardó una única sesión de 33 234 ms y verificó el diario en SQLite. El ensayo externo automatic-live.cjs --without-focus detectó una sesión de 30 120 ms y rechazó imagen y vídeo fuera de foco. El recorrido con seis copias de un MP4 de ensayo de 16,3 segundos comprobó reproducción, búsqueda, borrador, límite de selección y guardado de dos clips en el álbum y el diario.

Pendiente de validación positiva en un escritorio interactivo. Dos ejecuciones de --sesion --captura guardaron el diario sin vídeo. La segunda confirmó que la ventana de ensayo permaneció sin foco y devolvió el fallo esperado por ausencia de clip. No se verificaron la captura nueva en primer plano, la suspensión física, una cuenta real de Steam ni los juegos concretos de la matriz en ejecución. No se abrió la biblioteca personal.

Paquete sin firma dist/sesiones-steam/Savepoint-0.25.0-Windows.exe, SHA-256 27D2E609F5F3BA3C739525F5A31A2CC94615CBB5C5646BB2ADD06D63DCD6BB6E. Se contrastaron los módulos de app.asar y los binarios ProcessWatch y WindowClip. El ejecutable desempaquetado terminó --prueba con salida 0. No se instaló.

## 24 de diciembre de 2026 · Captura integrada con foco confirmado

Se completó la validación pendiente en la ventana de ensayo de Windows. La sesión apareció a los 202 ms del clic y duró 63 295 ms. Se revisó un clip nuevo de 19 segundos, se eligió, se comprobó su miniatura en el diario, se guardó una nota con valoración y se reprodujo el clip desde el álbum. WindowClip verificó por separado el archivo final de 2 615 145 bytes. Se revisó la miniatura. El ensayo normal de scripts/clip-live.cjs y la variante --interrupt terminaron con un candidato válido de 16 segundos cada uno. La variante con interrupción comprobó que desaparecieron el primer registro y su archivo y que el segundo intento se ofreció para revisión.

Pasaron las 129 pruebas Node, el formato de los scripts y git diff --check. Solo se modificaron pruebas y documentación. Se conserva el paquete de dist/sesiones-steam. Estas comprobaciones no acreditan el comportamiento dentro de juegos comerciales, con varios monitores o en pantalla completa exclusiva. Véase CLIPS.md.

## 24 de diciembre de 2026 · Logros por contenido

[Informe de la revisión 5](docs/LOGROS_REVISION_5.md). Vitrinas incorpora filtros por tipo de contenido, progreso, fuentes y criterio de Eclipse. Se verificaron 401 logros públicos con desbloqueos simulados. 245 asignaciones procedían de consultas dinámicas y 132 de guías previas. En Hollow Knight quedaron pendientes 24. Project Zomboid pasó de pendiente a ausencia confirmada. La prueba de una ficha desconocida con retos manuales alcanzó Eclipse tras confirmar la ausencia, lo conservó durante un fallo y dejó de contar los retos locales al recibir un catálogo oficial.

Pasaron typecheck, compilación, 131 pruebas Node, Electron, test:universal, test:museum y test:journey. Se revisó visualmente el panel con los seis grupos. Se repitieron los ensayos salvo test:journey tras reforzar la conservación de Eclipse durante un fallo. Se comprobó el paquete de Windows sin firma dist/logros-contenido/Savepoint-0.25.0-Windows.exe, SHA-256 B2569F601AB627208829D20AEFBEDD4B56B7494F98E654CDAEA2C1E3E4A38ED6. Módulos y auxiliares contrastados. El ejecutable desempaquetado terminó --prueba con código 0. No se instaló ni se abrió la cuenta personal.
