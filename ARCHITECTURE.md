# Arquitectura · 0.10.1

Electron ejecuta main.cjs y presenta index.html en un renderer aislado. Preload expone llamadas y notificaciones. El proceso principal coteja ventana, marco y URL local, valida la solicitud en src/ipc.cts y despacha al servicio. Las pruebas especiales requieren --prueba y SQLite en memoria. El protocolo album sirve contenido por identificador. Se conservan CSP, sandbox, denegación de permisos y de navegación externa. Referencia de mantenimiento en la [guía de seguridad de Electron](https://www.electronjs.org/docs/latest/tutorial/security).

|Responsabilidad|Implementación actual|Límite siguiente|
|---|---|---|
|Biblioteca, configuración y persistencia|store.cjs abre SQLite, aplica migraciones, valida y ejecuta transacciones. ui.js coordina formularios y navegación. catalog.cjs busca metadatos.|Extraer repositorios por dominio y separar preferencias del estado completo.|
|Partidas y sesiones|src/tracker.cts decide sobre rutas completas y elige partida fijada, última jugada o última creada. ProcessWatch.cs entrega coincidencias cada 5 s. main.cjs gestiona pulsos, Steam y atajo.|Unificar selección de partida con la vista y medir sesiones extensas.|
|Capturas y copias|capture.cjs llama a WindowPhoto.cs con juego permitido. src/export.cts hace una instantánea asíncrona en etapas, con destino exclusivo. La cuota afecta capturas del auxiliar.|Migrar conversión JPEG fuera del hilo principal y diseñar cuota para clips antes de grabar.|
|Steam y Eclipse|steam.cjs mantiene claves efímeras en memoria, envía cabecera HTTPS y valida el catálogo. store.cjs conserva historial. trophy.js y museum.js presentan logros y vitrinas.|Separar cálculos de persistencia. Sin guardado permanente de claves.|
|Motor gráfico|eclipse.mjs y engraving.mjs, Three.js y WebGL con GLB local. encore.js carga el motor bajo demanda y combina efectos 2D con el objeto 3D.|Perfilar antes de añadir GLSL propio. Mantener alternativa ligera y respetar movimiento reducido según ajustes.|
|Música y recuerdos|music.cjs, soundtrack.js y signature.js para proveedores, reproducción y tarjetas. journey.js para aventuras, relaciones y cápsulas. console.js y resonance.js para presentación y sonido.|Separar línea temporal y reproductor en componentes con ciclo de vida explícito.|

## Elección de plataforma

|Criterio|Electron actual|Tauri 2 en Windows|
|---|---|---|
|Rendimiento y memoria|Mediciones en PERFORMANCE.md. Chromium y procesos residentes.|WebView2 y núcleo Rust. El coste real del WebView, compositor y WebGL exige medir el mismo contenido.|
|Seguridad|Sandbox, aislamiento y puente validado. Hay que actualizar Chromium y Node.|[Capacidades](https://v2.tauri.app/security/capabilities/) por ventana y comando. También requiere validar datos y servicios nativos.|
|Compatibilidad|Comportamiento Chromium empaquetado. node:sqlite, nativeImage, bandeja, protocolo multimedia y captura de página en uso.|Depende del WebView de Windows. Validar audio, rangos, WebGL, accesibilidad, atajos, captura y suspensión.|
|Instalación|Se incluye Chromium. Tamaños locales en PERFORMANCE.md.|Puede reutilizar WebView2 instalado. Medir también equipo sin runtime y paquete offline.|
|Mantenimiento y migración|Una cadena JS/TS más dos ejecutables C#. Cambios graduales.|Añade Cargo, Rust, adaptadores y pruebas de dos implementaciones durante la transición. Ver [arquitectura de Tauri](https://v2.tauri.app/concept/architecture/).|

Se mantiene Electron. Para justificar el cambio hacen falta resultados de un prototipo comparable, detallado en MIGRATION.md. El auxiliar C# reutiliza el compilador de capturas disponible y reduce memoria sin exigir Rust. Valorar Rust si el perfil muestra costes persistentes o si se comparte un núcleo con Tauri.

El DOM actual y CSS se conservan. Antes de decidir sobre React, separar lecturas y medir repintados de listas grandes. React por sí solo no resuelve la transferencia de un estado completo. Para clips evaluar un proceso FFmpeg bajo demanda, controlando versión, licencia, rutas, duración, espacio libre y cancelación. Contrastar NVENC, QSV o AMF disponibles frente a CPU con el mismo vídeo y carga. Hoy no se incluye grabador ni FFmpeg.

## Actualización 0.11.0

El registro de trofeos se separa de la persistencia general en ledger.cjs. src/medals.cts reemplaza las fases antiguas. providers.cjs gestiona fuentes y detectores, openid.cjs identifica al usuario y steam.cjs sincroniza. collection.js presenta las dos salas, prizes.js comparte vectores entre el podio y los avisos independientes de alerts.cjs. El GLB se difiere a la ceremonia. Las decisiones, referencias y límites se documentan en TROPHIES.md.

## Cuenta global · 0.11.1

La vinculación manual por juego se ha retirado del puente y la interfaz. Steam OpenID y la clave de API se usan una vez por cuenta. El proceso principal conserva las credenciales y puede restaurarlas desde steam-session.bin cifrado con safeStorage. La copia de SQLite excluye este archivo. La correspondencia y conservación de títulos se definen en src/steam-library.cts y store.cjs. El proceso de sincronización está en steam.cjs. La descarga de portadas se aplaza hasta que se solicitan y se evita durante una partida.

## 0.13.0 · Clips sorpresa

El proceso principal controla moments.cjs y WindowClip.exe. El auxiliar comprueba ejecutable, proceso y ventana en primer plano, captura esa ventana con Windows Graphics Capture y codifica H.264 sin audio. El planificador consume tiempo elegible y conserva el primer y último candidato con cuatro intermedios por muestreo de reservorio. SQLite conserva los permisos, sesiones, estados, borradores y referencias a recuerdos. Los binarios permanecen en disco. El protocolo album sirve rangos por identificador. Se comprueba cada destino antes de confirmar la transacción y limpiar temporales.
## 0.14.0 · Descubrir

discover.cjs centraliza proveedores, caché y enlaces por identificador. affinity.cjs ordena fichas con señales locales. La persistencia usa la tabla discovery inicializada desde store.cjs. La vista se comunica por el puente validado en src/ipc.cts. Ver DESCUBRIR.md.
## 0.15.0 · Jugar hoy

Jugar hoy comparte el catálogo y las señales locales de Descubrir. affinity.cjs prepara los lotes con etiquetas editoriales y vuelve a puntuar tras consultar Steam. El proceso principal limita los enlaces a Steam, SteamDB, Instant Gaming y Eneba. La entrada común visit transfiere o inicia la muestra en signature.js. Se repite en la ficha y respeta las preferencias de sonido.
## 0.16.0 · Animaciones

El renderer mantiene el DOM de Savepoint. motion-ui/index.jsx monta raíces pequeñas de React para el emblema y el nombre, las cargas, la tarjeta bajo el puntero y la luz ambiental. Web Animations controla las entradas de tarjetas, navegación, pestañas y ventanas. Se conserva el traspaso de portada entre vistas. journey.js resuelve la preferencia y la sesión de juego. El modo automático sigue prefers-reduced-motion.

npm.cmd run movement, incluido en build, agrupa React, Motion, componentes, CSS y avisos en generated con esbuild. No hace falta red en tiempo de ejecución para estos efectos. Fuentes JS con CSS del registro de [React Bits](https://reactbits.dev/get-started/installation) en motion-ui/react-bits junto a su licencia MIT con Commons Clause. [BlurText](https://reactbits.dev/r/BlurText-JS-CSS.json) presenta el nombre, [ShinyText](https://reactbits.dev/r/ShinyText-JS-CSS.json) ilumina los estados de carga y [SpotlightCard](https://reactbits.dev/r/SpotlightCard-JS-CSS.json) recibe también initialPointer para situar el reflejo al entrar.

## 0.17.0 · Órbita

motion-ui/collection.ts contiene followCover y archive. El primer efecto se asocia a la misma portada que SpotlightCard y libera el evento y el frame al desmontarse. El segundo comparte una curva entre CSS offset-path y SVG. La órbita se cancela al navegar, perder foco, desactivar movimiento o iniciar otro guardado. La persistencia precede a la confirmación. Sin dependencias nuevas. Referencias de diseño [Tilted Card](https://reactbits.dev/components/tilted-card) y [Glare Hover](https://reactbits.dev/animations/glare-hover).

## 0.18.0 · Arranque e Inicio

El proceso principal conserva las dimensiones normales y el estado maximizado en ventana.json del perfil. El preload entrega solo el modo inicial mediante bridge.intro. La URL del renderer permanece sin parámetros. El estado y las sugerencias se solicitan en paralelo. motion-ui/intro.ts adapta el lienzo de Savepoint_Intro.html a Manrope y a la densidad de pantalla. Sustituye el sello de React y el lienzo anterior. No añade dependencias. El montaje devuelve la función de cancelación.

En Inicio, highlight conserva la cabecera y cambia título, datos de las acciones e indicador en una misma tarea. changeArt decodifica fuera de la vista, comprueba la última solicitud por cabecera y mantiene la imagen anterior hasta que la entrante está lista. Si falla, prueba la portada y después la ilustración local. La transición a la ficha reutiliza la cabecera y retira la fila inerte tras el cruce con las pestañas. El regreso recupera selección, foco y desplazamiento.

## 0.19.0 · Inicio, música y gestos laterales

El módulo de movimiento comparte followCover entre Biblioteca e Inicio. El proceso de compilación extrae los trazos de ocho SVG de Lucide locales para poder animar sus partes. Los otros tres destinos conservan sus propios SVG. Ajustes y el control de tamaño del menú animan el icono completo. animateRail usa el registro de animaciones cancelables existente para responder al ratón, foco de teclado y navegación.

visit transfiere la muestra con carryPreview antes de cambiar de pantalla. Se conserva la solicitud si está en curso. Si no había empezado, se cancela la espera del hover y se solicita al entrar. La salida hacia el botón principal da 520 ms antes del fundido. La siguiente portada cancela la solicitud anterior. Ocultar la aplicación o reproducir audio manualmente interrumpe la muestra. La ficha admite reintentar si falla la consulta o reproducción. Las preferencias de silencio, modo sin conexión y muestras automáticas mantienen prioridad.

## 0.20.0 · Vuelo de portada

visit registra el rectángulo de la portada visible antes de cambiar de vista. revealMenu comparte travel entre Inicio y Biblioteca. La capa temporal conserva la proporción de la portada, separa los dos arcos de la órbita en SVG y deja pasar los clics. La navegación interrumpida elimina la portada y la fila saliente. Si la imagen no está lista o queda fuera de pantalla, se omite el vuelo. Se mantiene la preferencia de movimiento y la limitación durante una partida.

## 0.21.0 · De portada a panorámica

journey.js captura los límites de la portada y los bloques visibles antes del cambio de pantalla. La cuadrícula se copia por filas visibles. Dos capas inertes y sin identificadores de los controles originales conservan la vista saliente y el arte. Web Animations interpola 49 muestras del recorte, la escala y el fundido. La navegación elimina las capas al cancelar o terminar. El reproductor sigue en la vista real. El retorno recupera la posición de la tarjeta y reproduce la trayectoria inversa. Con movimiento reducido se omite la expansión.

## 0.22.0 · Sincronización incremental y cronología

Steam consulta GetOwnedGames cada 90 segundos y al recuperar el foco con 30 segundos de margen. Compara los AppID, nombres y minutos con la lista anterior. Reutiliza la cola existente para revisar logros sin reiniciarla. El cierre cancela el intervalo y las consultas asociadas a la cola. Las respuestas vacías no eliminan la biblioteca. Sigue existiendo la actualización manual.

La clave removedGames de trophy_meta conserva los identificadores locales excluidos. La reconciliación incluye las filas retiradas al resolver coincidencias y omite sus trabajos. Se filtran las relaciones en la instantánea, los clips en el proceso principal y los ejecutables al iniciar el monitor. Se conserva el registro completo en la copia de seguridad. No cambia el esquema. La recuperación mantiene el mismo identificador.

album://steamhero consulta el arte panorámico y, si falta, prueba capturas y fondos de la tienda antes de la cabecera. La caché diferencia formato y AppID. La inserción en fondos comprueba el AppID y conserva fondos anteriores. La selección musical automática prioriza la elección manual, la grabación identificada y los álbumes coincidentes. El buscador manual sigue admitiendo otras versiones.

La cronología presenta 60 entradas por bloque a partir de la instantánea local. En Personajes las aventuras y fichas existentes conservan sus propios editores. Los desafíos de Knox se generan localmente y la sustitución opcional del catálogo anterior se ejecuta en una transacción.

## Consulta de precios · 0.22.1

El proceso principal valida instantPrice mediante src/ipc.cts y comprueba el identificador contra Descubrir. src/instant.cts acepta solo HTTPS del dominio exacto y fichas españolas de producto. Se eliminan consultas y fragmentos, se rechazan redirecciones y se limita el cuerpo a 2,5 MB y la espera a 8,5 segundos. No se cargan scripts de la tienda. Los metadatos estructurados deben concordar en URL, nombre, plataforma, disponibilidad y moneda. No se hacen nuevas consultas con una partida activa ni en modo local. La caché por AppID dura una hora y se conserva en trophy_meta junto con la ficha validada o su desactivación explícita. No se modifica el esquema.

## 0.23.0 · Propuestas e índice de precios

src/instant-index.cts procesa en flujo el [índice público de Instant Gaming](https://www.instant-gaming.com/sitemap_ig.xml). Limita el origen, nombres de mapas, cantidad, tamaño y tiempo de descarga. No se envían títulos de la biblioteca al buscador. Se conservan localmente las rutas españolas candidatas para PC Steam durante siete días. La tabla de nombres normalizados distingue coincidencias únicas de duplicados. Se valida de nuevo la ficha concreta, dando prioridad a vínculos guardados y respetando las desactivaciones. La primera consulta puede tardar varios segundos. Si no se completa la descarga se reintenta tras 15 minutos. El cierre cancela las solicitudes de mapas.

providers.cjs mantiene una sola propuesta volátil. La interfaz envía un identificador de borrador, juego y códigos elegidos. El proceso principal verifica título, existencia del juego, catálogo oficial y vigencia. ledger.cjs reconstruye las metas a partir de la misma descripción, rechaza códigos inválidos y escribe la selección dentro de una transacción. No se acepta texto de logros desde la previsualización. Los detectores anteriores siguen activos en los catálogos existentes. No se altera el esquema.

## 0.24.0 · Inicio, seguimiento y repetición

El proceso principal valida las preferencias, los identificadores y las rutas elegidas en diálogos nativos. src/launchers.cts resuelve los protocolos de Steam y Epic, GOG Galaxy en su ruta predeterminada y el inicio local sin intérprete. La configuración de plataforma vive en los metadatos de la biblioteca. Las rutas de instalación se obtienen de manifiestos de Steam y Epic, del registro de GOG o de la carpeta elegida.

ProcessWatch recibe los nombres registrados y las carpetas por entrada estándar. Consulta las rutas con permisos limitados cada tres segundos y sale al terminar el padre. Para una carpeta nueva se exige una ventana principal, un único candidato filtrado y dos observaciones coincidentes. El filtro por nombre es heurístico. En un mismo título con varios ejecutables conviene elegir el correcto manualmente. El seguimiento por ruta exacta continúa al minimizar. Solo se admite una sesión simultánea. El registro usa la aventura fijada o la última utilizada, espera dos ausencias y respeta el cierre manual. El pulso de 15 s permite recuperar interrupciones. La suspensión guarda la sesión y la reanudación reactiva el monitor.

La tabla fotos_sesion enlaza cada captura nueva con su sesión. Se crea una copia verificada de bibliotecas previas de esquema 1 antes de añadir la tabla. El guardado de foto y vínculo es transaccional. Los atajos se registran durante una sesión autorizada y se liberan al finalizar.

El modo de repetición de moments.cjs conserva segmentos temporales de hasta diez segundos en disco. WindowClip usa Windows Graphics Capture con la ventana y el proceso autorizados, solicita aceleración al transcodificador y codifica hasta 720p a 30 FPS sin audio. El guardado reserva los segmentos, termina el actual y usa MediaComposition para recortar, unir y validar. El resultado se incorpora al álbum con su sesión y recuerdo. El modo sorpresa sigue usando el planificador previo. Los fragmentos temporales de repetición se descartan al finalizar y se limpian al recuperar una interrupción.

## 0.25.0 · Del lanzamiento al diario

Jugar consulta la instalación y solo ofrece el botón cuando detecta una carpeta válida del proveedor o un ejecutable existente. La ruta de Steam admite barras de ambos tipos y los manifiestos requieren el indicador de instalación completa. Se actualiza el índice en reposo. Durante un lanzamiento, tracker inicia una sesión automática antes de esperar el proceso. Las muestras vacías de arranque se ignoran hasta la primera confirmación. ProcessWatch también comprueba el valor Running de la aplicación concreta en el registro de Steam durante ese lanzamiento. Dos lecturas negativas después de la confirmación cierran la sesión. Sin señal en dos minutos queda una entrada de duración cero para revisar.

El cierre espera a que termine el último fragmento y activa la revisión o el diario directamente. El primer intento aleatorio se programa tras 8 a 24 segundos de tiempo elegible después de estabilizar el foco. La captura sigue restringida al ejecutable autorizado. La selección de clips precede a la valoración. Los recuerdos del diario y hasta seis fotos nuevas se asocian a la sesión en una transacción mediante fotos_sesion. No se modifican las tablas.

La vista de trofeos comprueba que el catálogo vigente esté completo y conserva las fechas históricas. Un AppID sin logros sincronizados requiere comprobar el catálogo público antes de conceder Eclipse local. La detección de grupos lee los identificadores públicos de Steam y solo asigna grupos reconocidos. Referencias de [Terraria](https://terraria.wiki.gg/wiki/Achievements), [logros de Steam de Terraria](https://steamcommunity.com/stats/105600/achievements/), [Cyberpunk 2077](https://steamcommunity.com/stats/1091500/achievements/) y [Phantom Liberty](https://www.trueachievements.com/game/Cyberpunk-2077/dlc/Phantom-Liberty).

Descubrir muestra doce fichas por tanda y consulta conjuntamente hasta doce precios de Steam ES pendientes. El índice local v2 de Instant Gaming admite varias plataformas de PC y verifica hasta cuatro candidatos por título. Comprueba nombre, activación, región declarada, divisa y disponibilidad de la ficha antes de mostrarla.

## B01 · Lectura por juego y por revisión

La navegación de Electron utiliza `db.navigation()`. Las lecturas de diagnóstico mediante `db.snapshot()` permanecen disponibles para pruebas y compatibilidad. La primera petición obtiene datos de navegación de cada ficha, el tiempo acumulado y el último registro por aventura, las sesiones que necesitan atención y una selección de recuerdos recientes, aniversarios e imágenes. Los clips pendientes siguen visibles para poder terminar una revisión. El progreso agregado de SQLite excluye códigos retirados y objetivos archivados. La ficha solicita sus medallas y su diario. La apertura visual conserva el gesto del clic aunque la respuesta siga en tránsito.

`navigation.cjs` crea disparadores y una tabla TEMP en la conexión de trabajo. Las invalidaciones se revierten junto con la escritura. Un latido que solo modifica pulso no invalida el historial. Las escrituras de progreso identifican el juego afectado. Las proyecciones auxiliares se guardan por tabla y se renuevan al cambiar sus dependencias. Se invalida la caché completa en cambios de identidad de cuenta, exclusiones o escrituras externas detectadas por `PRAGMA data_version`. Las conexiones se cierran con la base y no hay migración de esquema para B01. Al añadir tablas o nuevas claves de trophy_meta, revisar las dependencias de lectura y probar una escritura, una retirada y un rollback.

El proceso principal mantiene una revisión de referencia. Si el cliente comparte esa revisión, recibe cambios por ID y, si hace falta, el orden nuevo. Si está desfasado, recibe la proyección solicitada completa para evitar combinar revisiones incompatibles. La ficha usa páginas de 50 sesiones con cursor de fecha e ID. La colección global calcula estadísticas y mantiene el índice compacto en el proceso principal bajo demanda. La consulta de detalles tiene un máximo de 40 filas por página y aplica los mismos filtros que la vitrina.

Las consultas globales siguen teniendo un coste. Estadísticas requiere los intervalos de las sesiones, el álbum completo requiere sus recuerdos y clips y el primer acceso al archivo global construye su índice. Un filtro nuevo puede recorrer ese índice. El intercambio de diferencias reduce el tráfico de la interfaz, sin garantizar coste constante para todas las operaciones.

## Descubrir y afinidad incremental

Cada instancia de Descubrir mantiene dos clasificadores independientes en memoria para candidatos y selección editorial. Cada uno conserva solo la última consulta. Si coinciden el historial ponderado y el foco, reutiliza el índice y las puntuaciones de candidatos con los mismos atributos. Al cambiar las reglas de afinidad, revisar también la clave de candidato. Los pesos temporales se actualizan al consultar tras un minuto o un retroceso del reloj. Se revisan siempre la propiedad, los nombres duplicados, las ofertas y el orden global. Un cambio de preferencias que afecte al historial exige recalcular las afinidades.

## Clasificación automática de logros por contenido

La identidad se obtiene de productos y del catálogo sincronizado. El proceso principal llama al inspector de src/group-queue.cts cada cinco segundos y al entrar en la vitrina. Procesa una ficha por turno. Omite juegos eliminados, pausas sin conexión y partidas activas. La tabla temporal group_due guarda únicamente las fechas y la revisión del proveedor. Se reconstruye desde trophy_meta y se actualiza mediante disparadores locales. No hay migración de la biblioteca.

La revisión 3 de src/achievement-groups.cts lee los grupos públicos de Steam Community y cruza códigos exactos con el catálogo activo. Si quedan huecos, consulta GetAchievementGroups de Steam Hunters únicamente por AppID. La relación de un DLC con el juego se contrasta con fullgame.appid cuando existe ficha. Se comprueban hasta dos fichas por turno y se reutiliza el resultado durante 30 días. Las descripciones explícitas del editor pueden precisar una expansión. Se conserva la fuente y el nivel de confianza. Las dos guías históricas de src/group-evidence.cts solo aportan respaldo y las correcciones personales prevalecen.

Una consulta completa se renueva en 24 horas. Los fallos de consulta y el enriquecimiento pendiente se reintentan en una hora. Un cambio de catálogo adelanta la revisión y descarta las respuestas anteriores en curso. Los logros sin grupo explícito quedan sin clasificar. Las fichas manuales sin identificador externo conservan sus retos locales y admiten correcciones. La clasificación no concede logros ni cambia los requisitos de Eclipse.

## Cruce de grupos con PlayStation · revisión 4

El inspector lee nombres y descripciones públicos de Steam en inglés antes de consultar [PSRay](https://psray.net/docs/api?lang=en) cuando quedan huecos. src/psray.cts usa los dos recursos públicos de búsqueda y detalle de trofeos. Solo comunica el nombre de la tienda de Steam y el ID del conjunto público. Descarta los datos de jugadores y no requiere una cuenta de PSN. El límite de respuesta es de 5 MB por consulta con un plazo de 8,5 segundos. Cada inspector aplica las pausas de los proveedores por separado.

Se elige un candidato por título, cercanía de tamaño y plataforma. Se validan identidad NPWR, plataforma, idioma, grupos y total. El cruce exige una pareja única de nombre y descripción en los dos catálogos. Se normalizan signos y fórmulas explícitas de obtención de todos los logros. El mínimo es tres parejas y el 50 % del catálogo menor. Para buscar una remasterización por título sin sufijo se exige el 95 % del catálogo mayor. Un platino nunca añade filas al catálogo de Steam.

Los grupos de Steam, los de Steam Hunters y las guías locales retienen prioridad frente a PSRay. Solo el grupo default se interpreta como juego base. Si el título de un grupo adicional no identifica el tipo de contenido, la interfaz conserva el nombre bajo Sin clasificar. Las correcciones personales prevalecen siempre. Se registra el conjunto, la plataforma, el grupo y el trofeo para cada cruce aplicado.

La caché de equivalencias usa una huella de los nombres, descripciones y códigos públicos. Dura 30 días con coincidencias y 7 sin ellas y se invalida si cambia el catálogo. Las respuestas fallidas entran en la ruta de reintento y conservan la evidencia anterior. No se inicia un barrido independiente de PSRay.

## Contenido adicional de Steam

La acción gameContent resuelve el AppID desde productos en el proceso principal. Solo se consulta al abrir Más acciones → DLC y expansiones. src/dlc.cts valida el catálogo español de Steam (dlcforapp) y reutiliza sus nombres e identificadores durante 24 horas. Si el manifiesto local está disponible y hay contenido, consulta la [API pública de SteamCMD](https://www.steamcmd.net/) por AppID para relacionar depósitos y DLC durante siete días. Las respuestas están limitadas a 6 MB, sin redirecciones, con seis segundos por solicitud. El modo sin conexión conserva el catálogo local.

InstalledDepots solo aporta evidencia de archivos de un DLC si existe una relación explícita con su AppID. Se ignoran paquetes compartidos sin atribución y paquetes en preparación. DisabledDLC tiene prioridad como indicación de desactivación. Los datos se leen desde las bibliotecas de Steam detectadas, sin exponer rutas al renderizador.

El campo listed representa la aparición del AppID en la última biblioteca sincronizada. Las marcas personales se guardan aparte en trophy_meta por producto y se validan en el proceso principal. Ninguna señal modifica el progreso, los requisitos de Eclipse ni la instalación. [CheckAppOwnership](https://partner.steamgames.com/doc/webapi/ISteamUser?l=english#CheckAppOwnership) exige credenciales de editor, por lo que la integración no acredita licencias permanentes ni detecta todas las compras.

## Afinidad y diario de sesiones

Descubrir y Jugar hoy comparten el perfil de discovery.profile. Una consulta agrupa sesiones cerradas por juego, con todos sus recorridos. Se omiten aperturas menores de dos minutos salvo valoración explícita. Los días distintos usan la fecha local. El tiempo de juego combina el diario y las horas previas sin duplicar la estimación de Steam. La impresión media de las ocho últimas sesiones puntuadas se suaviza con dos valores neutros. La consulta no lee los textos de los recuerdos. No se envían puntuaciones ni impresiones al catálogo.

La nota global inferior a cinco y el abandono explícito producen pesos negativos. Los favoritos, la finalización, la frecuencia, el tiempo y las impresiones positivas refuerzan la evidencia. La ficha y Jugar hoy explican las señales disponibles del juego más afín. Otra propuesta mantiene el primer puesto y puede adelantar una alternativa de otro estudio o saga entre las próximas cinco posiciones si su afinidad se diferencia en cinco puntos como máximo. La ordenación de Descubrir se conserva.

## Consulta de precios de Instant Gaming

El índice considera variantes de apóstrofos y del signo &. Las páginas deben coincidir en título normalizado, edición y plataforma de PC. Se valida el sufijo completo de la URL para evitar confundir un nombre con el DRM o aceptar regiones incompatibles. Un error de descarga sin índice local se comunica como indisponibilidad. Una ficha automática caducada o agotada permite consultar alternativas con un máximo de cuatro fichas distintas en total. Las elecciones manuales se mantienen hasta una acción explícita. Buscar automáticamente permite volver al índice desde el editor.

## Arte de biblioteca de Steam

El catálogo resuelve portadas y fondos por AppID. Prioriza la portada de doble resolución y el panorama de biblioteca. Valida el origen, la ruta, la identidad de la ficha y las dimensiones tras decodificar con Electron. Si falla el arte principal, prueba otra distribución de Steam y los recursos de la ficha. Las peticiones concurrentes del mismo formato y producto comparten trabajo. El resultado en memoria caduca en una hora y los fallos en un minuto.

El protocolo de álbum prefiere la copia local. Las descargas de la biblioteca y la cola comparten cuatro plazas. La cola consulta cada 15 segundos un candidato pendiente, caducado o importado sin fondo. Se pausa en modo sin conexión y durante las partidas. Los fondos fallidos se reintentan pasada una hora. En cada renovación se comprueba también la portada del mismo producto. Una portada ausente puede descargarse al mostrar su tarjeta.

Las portadas automáticas usan juegos.portada y una marca autoCover por juego en trophy_meta. La edición manual retira la marca en la misma transacción. Las cuotas de 96 MiB de portadas y 128 MiB de fondos cuentan los datos codificados y solo afectan a imágenes automáticas. Al retirar un fondo por cuota se conserva la referencia con fecha renovada para evitar volver a descargarlo inmediatamente en segundo plano. La ficha puede recuperarlo bajo demanda. Sin migración de esquema.

## Sesiones abiertas desde Steam y reintentos de clips

ProcessWatch recibe los AppID instalados de la biblioteca visible, excluye asociaciones ambiguas y omite los productos con detección desactivada. Limita la observación de procesos a la sesión de Windows del proceso principal. Solo consulta las marcas Running de Steam si encuentra el cliente en esa sesión. La lectura del registro es local y no requiere credenciales. Si faltan esas marcas sigue disponible la detección por ruta.

El seguimiento distingue las aperturas desde Jugar, la detección del ejecutable y la señal externa de Steam. Jugar inicia el registro tras aceptar el lanzamiento. Una ruta conocida identifica la sesión en una lectura. Si solo se dispone de Steam se esperan dos lecturas consecutivas con el mismo juego sin ambigüedad. La señal y la ruta se deduplican por juego local. Se cierra tras dos ausencias consecutivas. El registro de tiempo no concede permisos de vídeo. Una suspensión cierra la sesión y aplaza el diario hasta la reanudación con el escritorio desbloqueado.

Los clips sorpresa exigen autorización para el ejecutable y foco estable. Un fragmento interrumpido vuelve a sortear la espera inicial de 8 a 24 segundos de tiempo elegible. Los fallos del grabador mantienen además la pausa progresiva. Una tarea cancelada de la sesión anterior no debe imponer esa pausa a la nueva.

## Clasificación de logros · revisión 5

La cola vuelve a evaluar las entradas antiguas. Solo se confirma la ausencia de logros si la tienda identifica un juego publicado sin indicios de logros y la Comunidad Steam devuelve un esquema vacío del mismo producto con versión y hash cero. El catálogo sincronizado y la guía verificada impiden deducir ausencia. Si falla la renovación se conserva la procedencia anterior para mantener un Eclipse local ya obtenido. Una primera consulta fallida no permite concederlo. La aparición de un catálogo oficial sustituye el criterio local.

La comprobación de contenido atiende dos productos por turno. Se consultan antes los que no han tenido oportunidad y se rotan los fallidos. Un producto padre incompatible invalida también la etiqueta anterior en caché. Los filtros de la vitrina se aplican al catálogo de la ficha y las cifras de cada grupo mantienen el total completo aunque se busque un logro. Véase [informe de cobertura](docs/LOGROS_REVISION_5.md).
