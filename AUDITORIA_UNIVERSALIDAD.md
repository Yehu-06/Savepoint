# Auditoría de universalidad de Savepoint

24 de diciembre de 2026 · Versión 0.25.0 · Referencia Git `16647a4` · Windows x64

## Decisión para la revisión

**Savepoint puede incorporar 1.000 fichas desconocidas. Aún no puede ofrecerles garantías equivalentes sobre identidad, clasificación y progreso.** La primera prioridad es conservar la relación entre juego, edición, cuenta y catálogo de logros. Cambiar una portada puede cambiar el identificador que se usa para consultar logros y elegir lanzador. Resolver primero la presentación dejaría ese riesgo intacto.

**50 hallazgos** agrupados por causa, con 14 de gravedad alta, 35 media y 1 baja. Tres resultados orientan la decisión.

- Una respuesta de tienda sin metadatos de logros produjo un recuento de cero. Ese resultado habilita la vía local de Eclipse. Hay que distinguir desconocido, ausencia confirmada y catálogo verificado.
- Terraria y Cyberpunk 2077 tienen listas que impiden consultar grupos nuevos. Para los demás juegos, cambiar el orden de dos propiedades de una respuesta equivalente hizo desaparecer la clasificación en la prueba.
- Con 1.000 juegos, una sesión y veinte logros por juego, reconstruir el estado de SQLite costó una mediana de 69,6 ms y generó 7.728.254 bytes de JSON. El coste real del transporte y el dibujo queda por medir.

**Alcance del encargo**. Solo diagnóstico y propuestas. No se ha refactorizado, migrado ni abierto la biblioteca personal. Las recomendaciones se pueden aprobar por separado.

## Método y lectura

Se inventariaron 211 archivos bajo seguimiento. El barrido de código cubrió 86 archivos y 29.195 líneas de JavaScript, TypeScript, JSX, C#, CSS, HTML y scripts de comandos, incluidos auxiliares y pruebas. Se excluyeron del recuento la vista histórica `Vista-previa-0.10.0/` y el paquete minificado `assets/exhibit.js`. Se revisaron sus responsabilidades mediante las fuentes actuales y la configuración de distribución. Las nueve fuentes de `src/*.cts` coincidieron con los CommonJS generados al emitir en memoria y normalizar saltos de línea.

Se buscaron títulos, identificadores, listas, expresiones regulares, límites, cachés, bloques repetidos y rutas de actualización. Se siguieron las lecturas y escrituras entre interfaz, puente IPC, proceso principal, servicios, auxiliares y esquema SQLite. Se contrastaron las rutas sensibles con pruebas aisladas al final. Las referencias corresponden a líneas de la versión indicada. No se han consultado servicios externos ni validado sus catálogos actuales.

| Gravedad | Criterio |
|---|---|
| Alta | Puede asociar datos al juego equivocado, otorgar o impedir una distinción incorrectamente, dejar progreso sin sincronizar o bloquear una función central. |
| Media | Cobertura desigual, recuperación incompleta, degradación con volumen o dependencia de mantenimiento por título. |
| Baja | Duplicación o acoplamiento con consecuencias acotadas. |

Las filas describen mecanismos presentes en el código. Los efectos expresados como posibilidades son riesgos deducidos. Los identificadores P remiten a pruebas ejecutadas. Una excepción es aceptable si está aislada, se puede sustituir y existe una ruta común para juegos desconocidos.

## 1. Identidad, biblioteca y sincronización con Steam

| ID | Gravedad | Archivos y líneas | Causa y consecuencia | Solución propuesta |
|---|---|---|---|---|
| I01 | Alta | `store.cjs:60-79,687-740` · `src/steam-library.cts:46-89` | El título es único con NOCASE. Dos productos con el mismo nombre pueden colisionar incluso si tienen identificadores distintos. P4. | Mantener el ID local estable, separar obra, edición e instalación y exigir unicidad por proveedor e ID externo. Conservar los vínculos del diario durante la migración. |
| I02 | Alta | `src/steam-library.cts:28-89` · `store.cjs:687-740` | Tras buscar por ID se acepta una coincidencia única por nombre normalizado. Una ficha manual de otra tienda puede absorber una edición Steam. Los candidatos ambiguos se omiten sin una cola de resolución. | Exigir evidencia adicional para vincular automáticamente y presentar coincidencias dudosas con opción de separar, confirmar o ignorar. |
| I03 | Alta | `console.js:446-466` · `main.cjs:201-205,769-779` · `store.cjs:269-284` · `ledger.cjs:123-126` | La selección de arte escribe ref, appid y source. La vitrina prioriza el enlace Steam, mientras la inspección, el permiso local y el lanzador consultan info.appid. Pueden referirse a productos distintos. | Separar proveedor gráfico de identidad jugable. Resolver el producto en un único servicio. Probar cambios de arte entre proveedores sin variar vínculo, objetivos ni lanzamiento. |
| I04 | Media | `store.cjs:90-142,687-740` · `ledger.cjs:15-35` · `steam.cjs:193-218` | Una vinculación por ficha y medallas identificadas por juego, origen y código. La protección contra otra cuenta evita sobrescrituras, pero impide representar dos progresos en la misma ficha. | Documentar el límite de perfil único. Si se admiten varias cuentas, separar catálogo compartido y progreso por cuenta con claves compuestas. |
| I05 | Media | `steam.cjs:41-97,102-160` · `main.cjs:160-205` | La conciliación inicial puede generar un trabajo por juego. Se procesan en serie y el refresco incremental depende de señales como minutos o nombre. Una modificación de catálogo sin actividad puede pasar inadvertida. P6. | Conservar el límite de solicitudes, priorizar el juego activo, persistir pendientes y revisar por antigüedad con espera progresiva y dispersión temporal. |
| I06 | Alta | `steam.cjs:247-280` | Si desaparece un código anterior o difieren esquema y lista del jugador se rechaza el lote. Protege contra respuestas parciales, pero un cambio legítimo persistente puede bloquear también los desbloqueos nuevos. | Guardar la última versión válida, contrastar varias lecturas completas, archivar retirados y mostrar discrepancias pendientes sin borrar logros ganados. |
| I07 | Media | `steam.cjs:222-246` · `main.cjs:769-792` · `ledger.cjs:123-126` | Una respuesta vacía en segundo plano y la inspección de la tienda siguen vías distintas. La primera no consolida una ausencia de logros reutilizable. Se puede repetir trabajo o quedar a la espera de la vitrina. | Registrar estado, motivo, fecha y próxima comprobación por producto. Separar ausencia confirmada, restricciones de acceso, error y datos pendientes. |

## 2. Logros, DLC, expansiones y procedencia

| ID | Gravedad | Archivos y líneas | Causa y consecuencia | Solución propuesta |
|---|---|---|---|---|
| L01 | Alta | `src/achievement-groups.cts:1-220,246-249` | Se incrustan 137 códigos de Terraria y 57 de Cyberpunk 2077. Ambos retornos anticipados omiten la consulta dinámica incluso al caducar la caché. Los códigos nuevos quedan fuera y el tamaño fijo se toma como total. P1. | Transformar las listas en evidencia versionada opcional. Consultar el catálogo vigente para todos los juegos y combinar por código, conservando discrepancias. |
| L02 | Alta | `src/achievement-groups.cts:221-244,279-287` | El analizador depende del idioma inglés, del orden exacto de claves y de separadores del HTML. Descarta resultados con menos de dos etiquetas. Una página válida puede quedar sin grupos. P2. | Extraer datos estructurados sin ejecutar scripts, validar por propiedades, conservar grupos únicos explícitos y distinguir formato desconocido de ausencia. Limitar también los bytes leídos si falta Content-Length. |
| L03 | Alta | `src/achievement-groups.cts:254-278` · `main.cjs:784-789` · `ledger.cjs:123-148` | Un total ausente se convierte en 1 si existe la categoría 22 y en 0 en otro caso. El cero puede activar retos locales y la evaluación de Eclipse. P3. | Separar existencia y recuento exacto. Exigir ausencia fiable para pasar automáticamente a objetivos locales en un producto enlazado. Mantener el progreso previo mientras se verifica. |
| L04 | Media | `src/achievement-groups.cts:215-244` · `store.cjs:269-284` · `collection.js:119-152` | Una cadena mezcla tipo y nombre. Un grupo sin dlcappid ni nombre se presenta como base. No hay tipos distinguibles para expansiones o eventos ni una categoría residual consistente. | Modelar juego base, DLC, expansión, actualización, evento y sin clasificar. Guardar nombre, ID de contenido y versión aparte. Permitir varias evidencias por código sin duplicar el progreso. |
| L05 | Media | `main.cjs:769-792` · `ledger.cjs:15-35,240-260` · `store.cjs:269-284` | La caché release por AppID guarda fecha, total y pares código-etiqueta. No conserva fuente, confianza, revisión del analizador ni corrección manual independiente. | Persistir evidencia por logro, origen y fecha. Mantener correcciones reversibles prioritarias sobre inferencias sin modificar el desbloqueo oficial. |
| L06 | Media | `ui.js:1302` · `main.cjs:769-792,860` · `store.cjs:687-755` | La vitrina dispara la inspección con caducidad de 24 horas. Se omite durante una sesión, sin red o en prueba. Añadir y sincronizar códigos carece de un disparador equivalente garantizado. | Encolar tras alta, enlace y cambio de huella del catálogo. Reanudar al cerrar sesión o recuperar red, deduplicar por producto y permitir reintentos sin abrir la vista. |
| L07 | Media | `src/achievement-groups.cts:246-287` · `main.cjs:782-787` | La única ruta dinámica combina tienda y comunidad Steam. Si la página falla, se puede guardar el recuento con grupos vacíos y perder clasificación previa útil. | Separar caducidad de recuento y grupos. Conservar la última evidencia válida. Incorporar metadatos autorizados del editor o plataforma y corrección manual si falta correspondencia explícita. |
| L08 | Media | `collection.js:119-152` | La vista agrupada se activa si ya hay alguna etiqueta y evita el recorte habitual de la lista. Los títulos sin etiquetas carecen de la misma presentación residual y un catálogo grande multiplica nodos. | Aplicar un mismo modelo de agrupación con sección sin clasificar, contadores y paginación por grupo. Separar premios internos. |

## 3. Generador de retos, trofeos y revelaciones

| ID | Gravedad | Archivos y líneas | Causa y consecuencia | Solución propuesta |
|---|---|---|---|---|
| G01 | Media | `src/medals.cts:39-423` · `providers.cjs:26-61,77-89,205-230` | Hay ramas para Project Zomboid, Minecraft, Cyberpunk 2077, Silksong, Diablo IV, GTA V, Persona 3 Reload, Portal y Terraria. El título puede resolver el borrador antes de investigar. Un alias o traducción cambia la cobertura. P1. | Separar guías opcionales en paquetes declarativos por producto, edición y versión, con procedencia comprobable. Compartir la misma selección de objetivos y validación. |
| G02 | Media | `src/medals.cts:424-717` · `providers.cjs:26-89` · `ledger.cjs:194-209` | Las reglas comunes extraen señales léxicas de descripciones, sobre todo en español e inglés. Con texto insuficiente se obtienen menos de los tres retos exigidos. P1. | Buscar mecánicas documentadas en fuentes autorizadas, registrar fragmentos justificativos y ofrecer creación manual cuando falten pruebas. No inventar objetivos para cumplir el mínimo. |
| G03 | Alta | `ledger.cjs:194-225` · `collection.js:255-257,503,568` · `src/medals.cts:719-727` | La actualización depende del prefijo knox- y de códigos condicionales concretos. Al sustituir se eliminan retos pendientes no favoritos cuya referencia no coincide con un literal de edición manual. Otros paquetes carecen de la misma vía. | Versionar colecciones y condiciones. Calcular diferencias por ID estable, marcar ediciones con un campo propio y archivar pendientes solo tras una vista previa reversible. |
| G04 | Media | `providers.cjs:3-18,114-148` · `src/medals.cts:728-740` · `ledger.cjs:183,319-329` · `main.cjs:1243-1245` · `collection.js:568` | La lectura de avances de Minecraft Java es una excepción legítima, pero su espacio de nombres, selector de archivo, detección y mensajes están repartidos entre capas. | Encapsular el lector en un adaptador con formatos, edición, permisos, validación y eventos declarados. La interfaz debe consultar capacidades. Mantener el modo manual. |
| E01 | Alta | `ledger.cjs:121-149` · `store.cjs:747-755` · `steam.cjs:247-280` | Basta una medalla oficial para elegir Steam y se calcula el 100 % sobre filas guardadas. No se contrasta su cobertura con una versión verificada del catálogo al evaluar el premio. P4 reproduce la debilidad en persistencia. El servicio sí valida el esquema al refrescarlo. | Exigir coincidencia entre códigos requeridos y completados de la misma versión. Para juegos manuales distinguir catálogo local elegido y producto pendiente de verificación. |
| E02 | Alta | `ledger.cjs:54-90` · `steam.cjs:291-305` · `store.cjs:747-755` | El progreso importado conserva positivos anteriores. El JSON de Steam y las filas normalizadas pueden diferir ante un reinicio o corrección. P4. | Separar último estado confirmado e historial de primera obtención. Marcar retrocesos como discrepancia hasta verificar y documentar cuál cuenta para el premio actual. |
| E03 | Media | `ledger.cjs:39-58,94-119,350-367` · `store.cjs:285-297,336-347` · `museum.js:80-86,221` | Eclipse, Plus y revelaciones históricas conviven con la comprobación actual. Hay orígenes heredados y la ceremonia se recuerda por juego y origen, sin versión del conjunto. P4 confirma ocultación del premio activo con historial intacto. | Diferenciar distinción histórica, elegibilidad vigente y ceremonia vista. Definir explícitamente cuándo se repite al ampliar el catálogo. Preservar fechas, Plus personal y compatibilidad antigua. |

**Decisión de producto pendiente.** Clasificar DLC y actualizaciones no cambia por sí mismo la regla de obtención. Mantener el requisito actual de todos los logros oficiales o, cuando corresponda, todos los locales. Cualquier exclusión por propiedad de DLC y cualquier cambio en Eclipse Plus requieren una decisión expresa.

## 4. Vitrinas, animación y componentes compartidos

| ID | Gravedad | Archivos y líneas | Causa y consecuencia | Solución propuesta |
|---|---|---|---|---|
| V01 | Media | `museum.js:18-49` · `signature.js:2-40` | La vitrina elige entre seis familias con listas de títulos o franquicias antes de usar género. La firma vuelve a clasificar. Forza, Terraria, Elden Ring o Persona obtienen decisiones por nombre que un juego nuevo no comparte. | Centralizar la firma visual a partir de arte disponible, etiquetas y preferencias. Guardar una semilla por ID estable y preservar el resultado previo si ya estaba personalizado. |
| V02 | Media | `signature.js:24-40` · `encore.js:54-70` · `engraving.mjs:25-126` | Seda y calle se seleccionan por Silksong y GTA. Las parejas de color están fijadas también para Cyberpunk. El catálogo de efectos y grabados se consume desde varias rutas. | Declarar motivos, colores y efectos compatibles en un registro compartido. Elegirlos por atributos verificables, con combinaciones deterministas, alternativa neutra y movimiento reducido. |
| V03 | Media | `collection.js:219-257` · `motion-ui/index.jsx:325,373` · `journey.js:657-710` | La estantería construye elementos para toda la colección, el observador busca nodos animables y la cronología prepara eventos antes de recortar. El trabajo puede crecer con el historial aunque se vea una sola pantalla. | Renderizar por ventanas, observar solo inserciones relevantes y consultar eventos por cursor. Medir nodos, fotogramas y recursos al navegar repetidamente. |
| V04 | Baja | `constellation.css:147-155,670-679` | Dos reglas de búsqueda repiten dimensiones, fondo, borde, radio y relleno. Pueden divergir con cambios de tema. | Reutilizar una regla base y conservar las diferencias de contexto. Comparar capturas antes y después. |

El modelo común de `eclipse.mjs`, sus materiales y el giro horizontal responden al diseño compartido de Eclipse. Se recomienda conservarlos. La búsqueda de bloques repetidos de seis líneas normalizadas con al menos 105 caracteres señaló también el esquema de `biblioteca.cjs:5` y `store.cjs:59`. El primero se emplea como referencia histórica en `test.cjs:97`. Mantener una muestra independiente para probar migraciones evita que la prueba copie automáticamente un error del esquema nuevo.

## 5. Catálogo, portadas, descubrimiento, precios y música

| ID | Gravedad | Archivos y líneas | Causa y consecuencia | Solución propuesta |
|---|---|---|---|---|
| C01 | Media | `catalog.cjs:10-23,105-172,197-242` | Ocho fichas Steam preseleccionadas y dos referencias Xbox, Minecraft y Genshin Impact. La búsqueda dinámica de Steam y Wikipedia no proporciona un catálogo Xbox equivalente. | Separar destacados editoriales de proveedores consultables. Permitir referencia autorizada o entrada manual por plataforma, con cobertura visible. |
| C02 | Alta | `catalog.cjs:24-29,153-190` | La normalización descarta alfabetos como el cirílico. La deduplicación por nombre resultante puede fundir títulos distintos, incluso en una clave vacía. El corte en 16 y la penalización textual de DLC o bandas sonoras dificultan recuperar alternativas. | Conservar letras y números Unicode, deduplicar por identidad externa, agrupar variantes visibles y ofrecer paginación y filtros por tipo real. |
| C03 | Media | `main.cjs:509-530` · `catalog.cjs:239-311` · `console.js:103-108,178,455-466` | La recuperación remota del protocolo local requiere steamOwner, conexión y ausencia de sesión. El alta manual y la sincronizada tienen rutas distintas. Cambiar referencia sin banner nuevo puede dejar fondo nulo. | Compartir un resolvedor de arte por producto y formato. Conservar el fondo válido hasta obtener otro y encolar fallos recuperables. Mostrar alternativa local temporal. |
| C04 | Media | `store.cjs:660-667` · `main.cjs:513-525` | El fondo automático se inserta una vez por juego. No queda una política de actualización por origen, resolución o antigüedad en la fila. El vencimiento HTTP no renueva ese BLOB. | Diferenciar imagen elegida y caché regenerable. Guardar procedencia, versión, dimensiones y fecha. Limitar tamaño agregado y respetar las elecciones manuales. |
| C05 | Media | `discover.cjs:4-13,215-325` · `affinity.cjs:1-181` | La selección arranca de IDs fijos y rasgos asignados a mano. Los destacados y búsquedas dinámicas amplían el conjunto, pero títulos nuevos parten con menos señales. | Separar selección editorial, extraer rasgos con el mismo proceso para todos y reservar candidatos para novedades sin historial. Medir cobertura por antigüedad y proveedor. |
| C06 | Media | `discover.cjs:16-39,238-272` · `store.cjs:300-330,668-685` | El perfil de recomendaciones agrega todos los juegos por SQL mientras la biblioteca filtra los retirados después. Un juego oculto puede influir en gustos y exclusiones. | Distinguir exclusión de reimportación y participación en el perfil. Reutilizar una consulta de juegos activos y probar ocultación y restauración. |
| C07 | Media | `affinity.cjs:189-389` · `discover.cjs:232-272` · `discover.js:212-237` | El parentesco por palabras iniciales puede confundir sagas. Clasificar candidatos contra el perfil antes de recortar la pantalla mantiene trabajo aunque se muestren pocas tarjetas. | Usar ID de serie si existe, ponderar similitud textual como señal débil y precalcular un perfil agregado e índices de candidatos. |
| C08 | Media | `discover.cjs:84-145,348-365` · `catalog.cjs:105-109` | Región ES fija. La actualización de precio solo considera IDs conocidos y trata el fallo del lote como respuesta vacía. Un precio anterior puede quedar sin contexto de vigencia. | Clave por tienda, región, moneda, producto y edición. Distinguir gratuito, sin oferta, consulta fallida y valor caducado. Mostrar última verificación. |
| C09 | Media | `src/instant-index.cts:1-40,78-128` · `src/instant.cts:1-90` · `main.cjs:800-839` | La resolución de Instant Gaming depende del índice, URL y nombre, con candidatos limitados. Si hay URL previa se prueba solo esa, aunque el producto se haya movido. | Separar enlaces confirmados y automáticos, reintentar búsqueda de los automáticos inválidos y validar edición, plataforma y territorio antes de mostrar oferta. |
| C10 | Media | `music.cjs:67-113,153-270` · `main.cjs:995-1003` · `signature.js:138-178` · `soundtrack.js:85,308` | Hay 25 entradas de título a ID de pista, incluidos alias. El resto depende de coincidencias de texto y disponibilidad. Álbum elegido, tema automático y selección personal tienen caminos distintos. | Unificar la prioridad de las preferencias del usuario y los metadatos de biblioteca autorizada por edición. Registrar la causa de falta de coincidencia. Mantener silencio cuando no haya pista autorizada y fiable. |

## 6. Instalación, detección, sesiones y capturas

| ID | Gravedad | Archivos y líneas | Causa y consecuencia | Solución propuesta |
|---|---|---|---|---|
| D01 | Media | `src/launchers.cts:6-21,50-71,109-183` · `main.cjs:201-205` · `ui.js:1550` | Cuatro modos integrados. Se infiere Steam por AppID aunque solo sea la fuente de metadatos. GOG depende de rutas y registro concretos. Los nuevos proveedores exigen editar varias capas. | Declarar adaptadores de instalación y lanzamiento con capacidades. Dar prioridad a la plataforma confirmada y mantener la opción local explícita. |
| D02 | Alta | `main.cjs:245-271,942-954` | En lanzadores externos basta con que exista carpeta o ejecutable. Al cambiar modo o código se conserva la carpeta anterior. Puede aparecer Jugar tras una desinstalación o apuntar a otra instalación. | Volver a validar directorio y ejecutable contra la nueva identidad. Separar confirmado, probable, pendiente y ausente. Revisar los permisos de captura al cambiar el destino. |
| D03 | Media | `src/launchers.cts:22-41` · `main.cjs:303-364` | Las exclusiones por subcadena descartan nombres plausibles y admiten ejecutables genéricos. P5. Una ruta admitida por sí sola no identifica un juego. | Conservar filtros de seguridad. Combinar manifiesto, ruta, relación de procesos y confirmación de usuario ante ambigüedad. No habilitar intérpretes arbitrarios. |
| D04 | Alta | `ProcessWatch.cs` · `main.cjs:296-405,890-924` · `src/tracker.cts:26-79` | La atribución depende de ruta, coincidencia única bajo carpeta y muestras de actividad. Una sola ruta aprendida y las ausencias consecutivas pueden fallar con lanzador intermedio, binarios alternativos o reinicios. | Admitir varias rutas verificadas por instalación, correlacionar el intento de lanzamiento y tolerar traspasos breves. Probar cierre, cancelación y dos juegos abiertos sin sumar dos veces. |
| D05 | Media | `main.cjs:239-273,385-405,890-907` · `src/launchers.cts:109-183` | Se reevalúan instalaciones en recorridos periódicos y al lanzar. Las comprobaciones de archivos y algunas consultas GOG se esperan dentro del bucle. | Indexar manifiestos por biblioteca, invalidar por cambios y priorizar el juego solicitado. Medir arranque y lanzamiento con unidades lentas o desconectadas. |
| D06 | Media | `WindowClip.cs` · `WindowPhoto.cs` · `moments.cjs:15-40,113-126,745-822` | La asociación de ventana y proceso excluye configuraciones con ventana secundaria. Los clips necesitan estabilidad, espera aleatoria de 8–24 s y al menos 15 s aceptados. Una sesión breve puede acabar sin material. | Explicar elegibilidad y motivo de descarte. Validar ventanas del juego autorizado, probar pérdida de foco y sesiones cortas. Nunca ampliar la captura al escritorio por defecto. |
| D07 | Media | `moments.js:428-461` · `ui.js:1038-1092` | El aviso de revisión se coordina mediante un único queuedReview. Dos cierres antes de atender el aviso pueden competir por el turno. No se ha demostrado pérdida de archivos. | Obtener los pendientes persistentes por ID de sesión y reanudar en orden tras reiniciar. Probar cierres consecutivos con diálogo abierto. |

## 7. Base de datos, estadísticas y rendimiento

| ID | Gravedad | Archivos y líneas | Causa y consecuencia | Solución propuesta |
|---|---|---|---|---|
| B01 | Alta | `store.cjs:232-330` · `main.cjs:1271-1290` · `ui.js:139-161` | La petición de estado reconstruye biblioteca, historial, medallas, entradas Steam y otros datos antes de agregar clips y estado de instalación. Se filtran retirados tarde. El mismo progreso viaja en dos representaciones. P6. | Enviar resúmenes para navegación, solicitar detalle por juego y paginar historial. Emitir cambios por entidad y revisión. Medir bytes y latencia de cada acción. |
| B02 | Media | `store.cjs:269-297` · `ledger.cjs:121-138` | Cada juego identificado consulta su clave release y cada candidato a Eclipse vuelve a comprobar medallas. El número de accesos depende de las fichas y premios. | Cargar metadatos por lotes y calcular elegibilidad agrupada por juego y versión, verificando equivalencia con los casos locales. |
| B03 | Media | `ui.js:59-72,555-606` · `console.js:184-193,256` | gameTime filtra sesiones y busca aventuras linealmente por sesión. La ordenación recalcula ambos lados de cada comparación. | Indexar aventura a juego y acumular duración una vez por revisión de sesiones. Ordenar por valor ya calculado. |
| B04 | Media | `ui.js:68-72,555-607` · `constellation.js:175-179` · `console.js:184-193,256` · `affinity.cjs:225-228` | Estadísticas suma horas manuales y sesiones cerradas. Otras vistas presentan minutos Steam como alternativa y afinidad toma el máximo. El mismo juego puede parecer sin tiempo en una pantalla y jugado en otra. | Definir métricas compartidas con etiquetas de origen y cobertura. Separar diario, tiempo importado y estimación total sin sumar intervalos solapados. |
| B05 | Media | `store.cjs:24-105,659-687,747-755` · `ledger.cjs:15-35` | info, datos y trophy_meta contienen información de identidad, preferencias y cachés como JSON o claves derivadas. El esquema tiene versión inicial, pero estas estructuras evolucionan fuera de restricciones relacionales equivalentes. | Versionar cargas JSON, normalizar vínculos y relaciones consultadas y crear índices según planes medidos. Usar migraciones transaccionales con copia verificada y comprobación de integridad. |
| B06 | Media | `store.cjs:494-512,550-590` · `ui.js:1043-1092` · `moments.js:428-461` | La valoración se incorpora al texto. El diario usa fotos_sesion incluso para notas y otra relación para clips. La reasignación debe recordar ambas vías. | Introducir una entrada de sesión con valoración opcional y adjuntos relacionados. Mantener el texto original y comprobar movimientos de aventura sin perder enlaces. |
| B07 | Media | `src/export.cts:6-21` · `moments.cjs:221-255` · `ledger.cjs:15-22` | La copia SQLite preserva filas y referencias. Los archivos externos de vídeo y miniaturas quedan fuera de esa operación. El alcance importa al trasladar bibliotecas grandes. | Etiquetar claramente la copia de base de datos. Ofrecer por separado exportación portátil con manifiesto, espacio necesario, verificación de archivos y prueba de restauración. |

## 8. Evidencia y límites de las pruebas

Node 24.19.0, módulos locales y SQLite en memoria. Entradas artificiales de proceso, respuestas simuladas solo durante la prueba y ninguna escritura de perfiles. Los resultados describen esta revisión local.

### P1. Matriz de cobertura

Se llamó a `releaseGroups` por identificador sin página y a `generate` con título y campos de descripción, edición y referencia vacíos. Las cifras indican códigos con grupo incorporado y retos devueltos en esas condiciones. Un cero no demuestra ausencia de logros reales ni imposibilidad de obtenerlos con una fuente válida.

| Entrada | Códigos con grupo | Retos | Alcance |
|---|---:|---:|---|
| Terraria | 137 | 5 | Cinco versiones con 88, 1, 15, 11 y 22 códigos. |
| Cyberpunk 2077 | 57 | 5 | 44 base y 13 de Phantom Liberty en la lista incluida. |
| Elden Ring | 0 | 0 | Ruta sin datos adicionales. |
| Hollow Knight | 0 | 0 | Se usó el título original, distinto de Silksong. |
| Persona 5 Royal | 0 | 0 | La guía especial corresponde a Persona 3 Reload. |
| Sin DLC, sintético | 0 | 0 | Complementado con la prueba de grupo único P2. |
| Sin logros, sintético | 0 | 0 | Falta comprobar ausencia oficial confirmada en vivo. |
| Manual | 0 | 0 | También se probó el alta en SQLite en P4. |
| Futura Ñ, inédito | 0 | 0 | Sin registro previo. |
| Minecraft | — | 6 | Control adicional del generador. |
| Project Zomboid | — | 14 | Control adicional del generador. |

### P2 a P5. Casos de borde

| Prueba | Preparación | Resultado observado |
|---|---|---|
| P2 · Grupos | AppID artificial 99, inglés, dos grupos públicos con códigos A0 y A1. Repetir con el primero solo y después con name antes de id en ambos grupos. | Juego base y DLC · Expansion en el formato esperado. Cero entradas con un único grupo y cero al reordenar campos. |
| P3 · Tienda | Sustituir fetch en el proceso de prueba por una respuesta correcta con tipo game e ID coincidente, sin categorías ni total. | inspect devolvió count igual a 0 y grupos vacíos. |
| P4 · Persistencia | Alta Manual, AppID 99, caché de tres logros. Guardar directamente A obtenido. Después guardar A y B pendientes. Intentar alta manual en minúsculas. | complete devolvió verdadero con una fila. Tras la segunda escritura A seguía obtenido, B pendiente, un Eclipse histórico y ningún premio activo visible. La segunda alta falló por unicidad. |
| P5 · Procesos | Pasar nombres sintéticos con extensión exe bajo una carpeta de juego válida a validGame. | Rechazó SpaceService, LauncherQuest y Game_BE. Admitió javaw, Game y Overwatch. No se lanzó ningún proceso de juego. |

**Límite de P4.** La escritura directa a saveSteam omitió la comprobación de esquema de steam.cjs para probar la garantía de la capa inferior. No demuestra que una respuesta parcial atraviese una sincronización normal ni que se haya concedido indebidamente un premio al usuario.

### P6. Prueba de 1.000 juegos desconocidos

En dos bases nuevas se llamó a reconcileSteam con nombres Juego-i, IDs consecutivos a partir de 9.000.000 y 20 minutos declarados. Devolvió 100 y 1.000 trabajos, respectivamente. Se midió snapshot, primero sin sesiones ni logros y después con una sesión cerrada y veinte entradas Steam breves por juego, cinco obtenidas. Se descartó la primera lectura y se tomó la mediana de las cinco siguientes con performance.now. El tamaño corresponde a Buffer.byteLength de la última serialización JSON.

| Juegos | Sesiones | Logros totales | Mediana de snapshot | Bytes JSON |
|---:|---:|---:|---:|---:|
| 100 | 0 | 0 | 1,3 ms | 31.021 |
| 1.000 | 0 | 0 | 9,2 ms | 311.824 |
| 100 | 100 | 2.000 | 6,7 ms | 768.427 |
| 1.000 | 1.000 | 20.000 | 69,6 ms | 7.728.254 |

Los tiempos excluyen serialización, IPC, pintura, consultas de red y decodificación de imágenes. El tamaño JSON es un indicador de volumen y no mide directamente el transporte de Electron. No se extrapola a equipos distintos ni a bibliotecas con años de sesiones.

### Controles y alcance pendiente

- Se conservan como controles positivos las comprobaciones de cuenta y códigos de Steam, las transacciones de guardado, el índice de una única sesión activa, la exclusión de juegos retirados durante conciliación y las autorizaciones de captura. Una sesión activa y los límites de clips son decisiones de producto.
- Las muestras de `demo.cjs`, `scripts/`, `test*.cjs` y la simulación de 57 logros de `main.cjs:1010-1029` pertenecen a desarrollo o pruebas. Revisar el aislamiento al empaquetar según `package.json:47-99`. El número simulado por sí solo no implica una excepción de producción.
- Queda pendiente repetir la matriz completa en perfiles aislados con catálogos reales, un juego verificado sin DLC, otro sin logros, un alta manual y una novedad desconocida. Cubrir perfiles privados, cambio de cuenta, fallo de red, códigos retirados y ampliaciones sin minutos nuevos.
- Queda pendiente probar en Electron la navegación, movimiento reducido, consumo de WebGL, sustitución de portadas y continuidad de preferencias. En Windows, comprobar instalaciones externas, cambios de ejecutable, avisos consecutivos, ventana secundaria, restauración de clips y cierres inesperados.
- No se ejecutaron compilación, empaquetado, suites integradas ni pruebas en la biblioteca personal. La auditoría estática y las pruebas en memoria no certifican ausencia de regresiones ni disponibilidad de proveedores.

## 9. Orden de refactorización propuesto para aprobación

| Orden | Cambio | Condición para avanzar |
|---|---|---|
| 1 | Identidad, arte y lanzadores | Dos ediciones homónimas conviven. Cambiar una imagen no modifica cuenta, ejecutable, logros ni sesiones. Los retirados siguen excluidos tras sincronizar. |
| 2 | Catálogo de logros y elegibilidad | Un total desconocido permanece pendiente. Una ampliación conserva el historial sin declarar completo un conjunto parcial. Un juego local puede progresar sin Steam. |
| 3 | Clasificación y generador | Los seis tipos se manejan también al añadir y sincronizar. Las correcciones sobreviven a la actualización. Un título inédito recibe solo objetivos justificables. |
| 4 | Estado incremental, métricas y medios | Repetir P6 con desglose por operación. Abrir una ficha no transfiere el detalle de las demás. Restaurar una copia de ensayo conserva vínculos y fechas. |
| 5 | Cobertura y experiencia visual | Los adaptadores nuevos reutilizan las mismas vistas. Verificar identidad visual, preferencias y alternativas sin datos para todos los casos de P1. |

**¿Seguirá funcionando automáticamente si mañana se añaden 1.000 videojuegos desconocidos?** La conciliación local aceptó los 1.000. La clasificación, la detección, las recomendaciones y el detalle visual todavía dependen en parte de reglas particulares. Incluso después de generalizarlas, la disponibilidad de metadatos, las restricciones de acceso y la evidencia publicada por cada proveedor limitan la precisión. La garantía alcanzable es incorporar cada juego sin tocar el código, conservar su historia, explicar qué falta y permitir corregirlo sin perder progreso.

