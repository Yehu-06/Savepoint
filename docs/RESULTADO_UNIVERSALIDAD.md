# Savepoint · Resultado de la revisión de universalidad

24 de diciembre de 2026 · Windows x64 10.0.26300 · Node 24.19.0 · Electron 44.13.3 · SQLite integrado en Node · TypeScript 5.9.3.

## Alcance y balance

Inicio en Savepoint 0.25.0, Git `16647a4`. La revisión final corresponde al árbol de trabajo sobre esa base y al paquete de ensayo identificado abajo. Se mantuvo la versión de la aplicación. AGENTS.md y AUDITORIA_UNIVERSALIDAD.md tenían cambios previos y se conservaron. Se trabajó con bases aisladas y sin instalar ni publicar la aplicación.

El [seguimiento por hallazgo](SEGUIMIENTO_UNIVERSALIDAD.md) identifica la fase, los archivos, la evidencia y lo pendiente. Verificado significa que se comprobó el caso indicado, incluidas las simulaciones expresamente identificadas. No implica compatibilidad demostrada con todos los proveedores.

| Gravedad | Verificado | En curso | Total |
|---|---:|---:|---:|
| Alta | 14 | 0 | 14 |
| Media | 26 | 9 | 35 |
| Baja | 1 | 0 | 1 |
| Total | 41 | 9 | 50 |

Cero en los demás estados. Los 14 riesgos altos tienen evidencia de verificación local. Quedan nueve hallazgos de gravedad media en curso. El apartado B01 recoge el alcance, las mediciones y los costes residuales.

## Cambios y comprobación de los riesgos altos

Los síntomas originales proceden de la auditoría. Salvo las mediciones de referencia, las pruebas descritas son regresiones sobre la versión modificada. No se reprodujeron todos los fallos en el binario anterior.

| ID | Riesgo inicial | Control y evidencia |
|---|---|---|
| I03 | Elegir arte podía redirigir el producto jugable | Selección gráfica independiente. Se compararon ficha, rutas, sesiones, medallas y Steam antes y después de reiniciar. |
| I01 | Homónimos fusionados por título | Identidad local y relación de proveedor y producto. Cuatro nombres iguales importados dos veces mantienen cuatro fichas. |
| I02 | Vinculación implícita o reimportación | Resolución persistida con confirmación, separación o descarte. Se comprobó también la exclusión de retirados. |
| C02 | Nombres Unicode y resultados posteriores al primero de cada grupo desaparecían | Se probaron identificadores diferentes, alfabetos distintos, página siguiente y filtro de DLC. |
| D02 | Una carpeta residual o destino cambiado podía conservar autorización | Revisión del binario y revocación del vínculo anterior con archivos temporales. |
| D04 | Una transición entre ejecutables podía duplicar o cruzar sesiones | Muestreo de dos juegos, proceso intermedio, ausencia breve y segundo ejecutable autorizado. Una sesión en el ensayo. |
| L03 | Metadatos ausentes se interpretaban como cero | Se contrastaron datos omitidos, categoría 22 y cero explícito. El total desconocido no habilita por sí solo un Eclipse local. |
| E01 | Una lista parcial podía conceder el premio | Se contrasta el conjunto de códigos con el catálogo. A y ABX se rechazaron para ABC por servicio y almacenamiento. ABC completo habilitó el premio. |
| E02 | Una contradicción borraba fechas o dejaba estados divergentes | Revisión del retroceso, reiteración y conservación de la primera fecha en el registro histórico. |
| I06 | Una respuesta abreviada podía recortar la lista | Se conservó la versión anterior hasta confirmar la retirada y se comprobó una ampliación. |
| L01 | Las listas de dos juegos fijaban el alcance del catálogo | Información dinámica por código, con guías auxiliares. Se incorporó X en Terraria, Cyberpunk 2077 y un ID ajeno a las guías. |
| L02 | El análisis dependía del formato y podía perder grupos | Ensayos de grupo único, reordenación, idioma, datos malformados y exceso de tamaño. Se conservó la evidencia previa al fallar la comunidad. |
| G03 | Actualizar retos podía borrar trabajo personal | Validación previa, conservación de ganados, editados y favoritos, archivo y reversión. Un conjunto inválido dejó las filas intactas. |
| B01 | Cada petición repetía historial y progreso | Resumen inicial, invalidación transaccional, detalle por producto y páginas de sesiones y trofeos. La prueba IPC verifica el contenido de cada cambio. |

La cuenta sigue siendo única. Se rechaza una identidad incompatible. Las decisiones manuales de clasificación son reversibles y tienen prioridad sobre la evidencia automática. El catálogo vigente y la distinción obtenida se presentan por separado. Sin datos fiables se ofrecen objetivos manuales. Las guías y los descriptores editoriales se aislaron de las reglas generales. El arte elegido, el diario, los permisos de captura y la firma visual se mantienen ligados a la ficha.

## Ensayos realizados

- Se partió de 67 pruebas Node correctas. Se ejecutaron `npm.cmd run typecheck`, `npm.cmd run build` y `npm.cmd test`. La última ejecución de test recompiló el proyecto y superó 104 pruebas, sin fallos ni omisiones, además de la prueba de interfaz. Se comprobó `git diff --check`.
- En serie se ejecutaron con éxito `npm.cmd run test:universal`, `test:museum`, `test:motion`, `test:journey`, `test:music` y `test:catalog` mediante npm. También pasaron `Savepoint.cmd --prueba --museo --disable-webgl` y `Savepoint.cmd --prueba --descubrir`. Movimiento reducido de Windows estaba activo. En una ejecución Chromium registró un aviso de estado GPU al cerrar. Las pruebas terminaron con código 0. Falta contraste visual en otra GPU.
- El catálogo público devolvió Minecraft, Cyberpunk 2077, Baldur’s Gate 3, Warframe, Elden Ring y Hollow Knight. Las respuestas de progreso de Steam, red caída, cuenta privada, precios regionales y cambio de enlace de Instant Gaming se controlaron con pruebas locales. El recorrido Descubrir no garantiza que cada proveedor tenga disponible una oferta.
- Dos altas con ID generado en ejecución, Futura Ñ y Книга, recorrieron cambio de portada, sincronización, evidencia, corrección, nueva consulta, progreso, reapertura, copia, restauración y reversión. Se usaron datos sintéticos. Se ensayaron un grupo único, ausencia confirmada, total desconocido y alta manual. Elden Ring, Hollow Knight y Persona 5 Royal recorrieron el generador con y sin descripción. Minecraft y Project Zomboid ejercitaron guías y adaptadores. La cola de 1.000 productos se interrumpió y reanudó con prioridad y revisión sin nuevos minutos.
- Windows real con programa de prueba. `Savepoint.cmd --prueba --sesion --captura` registró una sesión de 63.604 ms con clip, revisión y diario en SQLite. `node scripts/secondary-window.cjs` comprobó la segunda ventana y el rechazo de otro ejecutable. La desconexión de disco fue simulada, con dos consultas, 4 ms hasta la prioritaria y 57 ms de barrido en una ejecución.
- `scripts/search-visual.cjs` ejecutado con Electron a escalas 1 y 1.25 comparó las dos búsquedas con el CSS de la revisión inicial. Las capturas coincidieron. El ensayo musical usó un reloj de reproducción simulado. La aplicación requiere una pista local autorizada asociada a la ficha para la selección automática. Los metadatos sirven para elegir y se mantiene el silencio cuando falta coincidencia. No se verificó la escucha real.
- La validación IPC rechaza las acciones de ensayo en producción. El perfil de prueba usa memoria, la carga masiva requiere desarrollo y la muestra histórica sigue en las pruebas. El paquete conserva smoke.js para el arranque explícito con `--prueba`.

## P6 y mediciones de interfaz previas al cierre de B01

`node scripts/universal-bench.cjs` crea en memoria 100 y 1.000 productos con 20 minutos importados, primero vacíos y después con una sesión y 20 logros por juego, cinco obtenidos. Mediana de cinco lecturas tras calentar. Tiempos en ms. La columna JSON mide serialización separada. Los tamaños son bytes UTF-8. La columna nueva usa la lectura de navegación, que devuelve menos campos.

| Juegos | Logros | Estado inicial → navegación | JSON inicial → navegación | Bytes iniciales → navegación |
|---:|---:|---:|---:|---:|
|100|0|1,7 → 0,8|0,098 → 0,086|31.021 → 32.634|
|100|2.000|7,0 → 4,0|3,315 → 1,434|768.427 → 307.732|
|1.000|0|9,2 → 5,2|1,051 → 0,887|311.824 → 327.837|
|1.000|20.000|72,4 → 33,0|32,416 → 13,524|7.728.254 → 3.122.160|

La auditoría histórica anotaba 69,6 ms. Se usó como referencia la repetición local de 72,4 ms. Hay una regresión en la lectura completa de diagnóstico con 20.000 logros, que ahora cuesta 98,9 ms y 8.722.267 bytes con datos de catálogo y procedencia. La compacta con detalles cuesta 90,3 ms y 6.702.160 bytes. El resumen agregado aislado cuesta 4,7 ms y 243.784 bytes. Esa última cifra no representa el arranque de Electron.

El ensayo independiente de Electron sin pantalla visible usó 1.000 juegos, 20.980 logros y tres recorridos. La consulta IPC sin cambios tardó 82, 67 y 68 ms con 1.366 caracteres JSON. El detalle específico de 20 logros tardó 1 ms y ocupó 5.866 bytes. El de 1.000 tardó 9 ms y ocupó 292.789 bytes. Se verificó el ID de cada fila. Hubo 60 tarjetas y 60 entradas iniciales de cronología, entre 781 y 783 nodos de documento y 24,5 MB de memoria JS aproximada. Preparar la biblioteca costó 25, 12 y 12 ms, con 35, 18 y 24 ms hasta el segundo fotograma. Esto no mide FPS sostenidos, memoria gráfica ni comportamiento con imágenes reales.

## B01 · Comprobación final del 24 de diciembre

El detalle técnico está en [Arquitectura](../ARCHITECTURE.md#b01--lectura-por-juego-y-por-revisión). El historial anterior se conserva para comparar versiones. Se probaron las mismas operaciones de usuario, aunque la nueva muestra de Electron añade 120 sesiones y 80 registros de clips repartidos entre dos juegos. Los archivos multimedia se probaron por separado con `Savepoint.cmd --prueba --momentos` en el perfil de ensayo.

| Operación en Electron con 1.000 juegos, 1.120 sesiones y 20.980 logros | Tiempo | Bytes JSON |
|---|---:|---:|
| Preparación inicial en proceso principal, sin carga de ventana | 66 ms | 683.153 |
| Apertura por IPC de un juego con 20 logros y 40 clips | 4 ms | 16.320 |
| Lectura IPC tras desbloquear un logro de ese juego | 7 ms | 2.224 |
| Cambio al segundo juego con 40 clips | 3 ms | 16.338 |
| Tres consultas IPC sin cambios | 3, 2 y 2 ms | 1.435 a 1.489 |

Con la muestra P6 independiente de 1.000 juegos y 20.000 logros, `node scripts/universal-bench.cjs` midió 33,7 ms para regenerar la proyección en frío, 1,97 ms de serialización y 606.461 bytes. La referencia previa al cierre era 33,0 ms y 3.122.160 bytes. El volumen bajó un 80,6 % y el tiempo de consulta inicial fue similar. La lectura en caliente sin escrituras quedó por debajo de la resolución de una décima del informe. Serializar el objeto completo sigue teniendo coste. La navegación normal usa diferencias entre revisiones.

Son mediciones locales, con las filas de Steam y clips simuladas. El tiempo de desbloqueo mide la lectura tras confirmar la escritura. Excluye la red, la animación y el tiempo de guardado. Se comprobó que la actualización transporta un solo logro cambiado, el resumen de su juego y cero sesiones o clips. La ficha solo recibe los clips y detalles correspondientes. Una revisión sin cambios devuelve principalmente metadatos de control. El historial mostró 121 sesiones en tres páginas y no duplicó filas aun con fechas idénticas. La vista global contó 5.001 logros conseguidos, abrió 40 filas, amplió a 80 y mantuvo la página tras actualizar. Se comprobaron también la retirada y recuperación de títulos, los códigos retirados, los favoritos, el rechazo de entradas IPC no válidas y la reversión de una escritura.

En la interfaz se detectó una regresión al esperar el detalle antes de iniciar la transición. Se mantuvo la apertura visual síncrona y se protegió la aplicación de la respuesta con una revisión de navegación. Los recorridos de movimiento y música volvieron a pasar. La reproducción musical es simulada.

Las vistas globales de estadísticas, álbum y trofeos conservan costes proporcionales al volumen consultado. El primer acceso al archivo construye un índice compacto en memoria y la clasificación de filtros puede recorrerlo. Una revisión de cliente desfasada recupera el estado de su vista para restablecer la coherencia.

## Copia, migración y recuperación

1. Terminar la sesión y dejar finalizar las escrituras. En Ajustes anotar la ubicación. Guardar SQLite en un archivo nuevo y conservar los directorios originales de medios. Si la versión de origen no ofrece exportación portátil, copiar esos directorios por separado con la aplicación cerrada. Realizar la primera actualización sobre una copia de ensayo.
2. La apertura de una base anterior con juegos crea al lado una copia mediante VACUUM INTO antes de cambiar el esquema. Su nombre contiene `.antes-automatico-` o `.antes-0.2-` y una marca temporal. Verifica integridad, claves externas y recuentos de las tablas existentes. Si falla, detener la migración, corregir espacio o permisos y mantener el original. La versión destino del esquema es 2.
3. En una carpeta de ensayo con la aplicación cerrada se puede abrir dos veces la copia mediante el comando siguiente. Usar una ruta a una copia existente comprobada. El comando realiza la migración de esa copia.

```powershell
node -e "const fs=require('node:fs'),open=require('./store.cjs'),f=process.argv[1];if(!fs.statSync(f).isFile())throw Error('Falta la copia');for(let i=0;i<2;i++){const db=open(f);try{const s=db.snapshot();console.log(s.games.length,s.sessions.length,s.medals.length)}finally{db.close()}}" "RUTA_COPIA.sqlite"
```

4. Comparar IDs, fechas, sesiones, vínculos y relaciones con el origen. Las pruebas B05 cubren esquema antiguo, primera y segunda apertura, fallo a mitad de migración, destino ocupado y recuperación. Si es necesario volver atrás, cerrar la aplicación, conservar aparte el conjunto actual, incluidos los archivos auxiliares de SQLite si existen, y recuperar una copia comprobada en una carpeta vacía con la versión compatible. Nunca superponer archivos WAL de otra base.
5. Con la versión nueva, **Exportar con clips y miniaturas** crea un directorio con SQLite, clips guardados y pendientes, miniaturas registradas y clips de medallas MP4, WebM o MOV. Fotos y notas están en SQLite. Música, ejecutables, archivos de avances externos y medios no registrados siguen dependiendo del original. Un directorio sin manifest.json no es una copia finalizada. Una interrupción puede dejar archivos parciales. Se ensayó la salida forzada de un escritor tras copiar el primer MP4 y se rechazó su restauración.
6. La restauración portátil está disponible como utilidad de desarrollo tras compilar. Emplear solo copias propias y rutas absolutas. El segundo argumento debe ser un directorio existente. Se crea una subcarpeta nueva, se contrastan tamaños y SHA-256, se revisan las referencias de medios y se reescriben sus rutas dentro de la copia. La utilidad devuelve la ruta de SQLite y deja intacta la ubicación activa.

```powershell
node -e "require('./generated/export.cjs').restorePortable(process.argv[1],process.argv[2]).then(console.log).catch(e=>{console.error(e.message);process.exitCode=1})" "DIRECTORIO_CON_MANIFIESTO" "DIRECTORIO_DE_ENSAYO"
```

7. Comprobar la copia restaurada con los originales desconectados. Validar un clip, miniatura, foto y relaciones del diario. Mantener la carpeta restaurada en su ubicación definitiva porque contiene las nuevas rutas. Cambiar carpeta en la interfaz copia la biblioteca activa a un destino vacío y no importa otra base. Queda pendiente un flujo gráfico de importación.

## Límites y siguientes verificaciones

- Con dos cuentas de ensayo autorizadas verificar rechazo de la segunda y mensajes de privacidad, respuesta vacía y pérdida de red en segundo plano y en la vitrina. Desconectar antes de añadir un título, cerrar una sesión y reconectar para observar la cola de clasificación. Los proveedores pueden omitir grupos, ediciones o fechas. El usuario puede corregir la propuesta o dejarla sin clasificar.
- En Windows probar una unidad extraíble fuera de línea y traspasos reales entre lanzadores. Los filtros de nombres siguen pudiendo descartar títulos legítimos. Comprobar pérdida de foco durante clips muy breves. No se usaron privilegios elevados ni juegos personales.
- Comparar tres recorridos largos con GPU integrada y dedicada, desplazamiento y observadores. Las coincidencias de serie son más fiables cuando existe un ID explícito. Sin fechas fiables, el máximo entre minutos importados y diario más horas previas sigue siendo una estimación.
- En precios, cambiar la región y consultar el detalle de la misma edición. Instant Gaming se valida para España y su índice puede carecer de referencias. La música necesita pistas autorizadas de la biblioteca para verificar volumen, continuidad y selección auditiva.
- La prueba de 1.000 entradas verifica las rutas de importación, sincronización y visualización ejercitadas. No asegura que existan arte, metadatos de DLC, avances, pistas o precios para cada juego futuro.

## Paquete de ensayo anterior al cambio de afinidad

Se ejecutó `node_modules\.bin\electron-builder.cmd --win nsis --x64 --publish never --config.directories.output=dist/universal-b01`. El instalador local sin firma está en `dist/universal-b01/Savepoint-0.25.0-Windows.exe`. SHA-256 del instalador de esta revisión de trabajo.

```text
7BD4E1A9A8533C984AC4BBF11E482414D2A5527833DBE8EEA7DC5896AAA87871
```

Se contrastaron los módulos principales, IPC, exportación, clasificación, datos editoriales y catálogo con app.asar. La búsqueda de bases SQLite, .env, scripts de pruebas externas y fixtures no devolvió coincidencias. En la primera compilación la terminal heredaba ELECTRON_RUN_AS_NODE=1 y el arranque devolvió 9. Al retirar esa variable solo del proceso de ensayo, igual que hace Savepoint.cmd, el ejecutable de win-unpacked con --prueba devolvió 0. Se repitió el arranque con el paquete final y devolvió 0. No se ejecutó el instalador ni se migró la biblioteca personal.

## Verificación conjunta de B01 y C07

El paquete actualizado sin firma se encuentra en `dist/revision-b01-c07/Savepoint-0.25.0-Windows.exe`. Se cotejaron 21 archivos del paquete con sus fuentes o salidas compiladas, incluidas las lecturas de navegación y el clasificador incremental. El ejecutable de win-unpacked terminó con código 0 al arrancar con --prueba. No se instaló ni se publicó.

La huella SHA-256 del instalador es `0733C8A2F25980950E1C52F50DA3F19F911D35487B0FF7B05172CED7E6DE5877`.

Pasaron 106 pruebas Node y cuatro ejecuciones de test:universal tras la integración. En las cuatro, la lectura del desbloqueo envió 2.224 bytes, un único logro y el resumen actualizado en 7–8 ms. La primera ejecución mostró variación en las consultas sin cambios, entre 5 y 76 ms. En las tres siguientes las nueve consultas tardaron entre 2 y 4 ms. No se atribuye el pico a una causa sin evidencia. La mediana de clasificación incremental de diez lotes fue de 6,81 ms frente a 39,94 ms para el cálculo completo, con resultados idénticos.

## C07 · Revisión posterior al paquete universal-b01

El paquete anterior no incluye este cambio. Con node scripts/affinity-bench.cjs se compararon 1.000 juegos del perfil y 1.000 candidatos sintéticos iniciales. Primer cálculo completo en 56,45 ms e incremental en 57,15 ms. En diez lotes adicionales de seis candidatos la mediana fue de 37,71 ms para el cálculo completo, 6,53 ms para el incremental y 8,82 ms para la lista incremental con copias en memoria. Coincidieron todas las filas en cada paso. No se incluyen SQLite, IPC, dibujo ni red.

Pasaron typecheck, compilación, 106 pruebas Node y Savepoint.cmd --prueba con perfil temporal fuera del entorno restringido tras un bloqueo de permisos de Electron. En SQLite en memoria se retiraron de las recomendaciones tras el alta manual Terraria, Cyberpunk 2077, Elden Ring, Hollow Knight, Persona 5 Royal, dos ejemplos sin datos de DLC o logros, otro manual y un nombre generado al vuelo. Son fichas de ensayo. No se verificaron sus catálogos reales.

## Clasificación por contenido · revisión 3

El recorrido real detectó dos fallos que los datos sintéticos anteriores no cubrían. La ruta antigua de Steam redirigía a otra página y el lector de texto fallaba con JSON anidado y comillas escapadas. Además, Steam agrupaba estos catálogos en un bloque anónimo. Se usa el documento JSON de la página actual, el catálogo sincronizado y la agrupación comunitaria de Steam Hunters. Solo se consulta el AppID público. Se debe revisar la disponibilidad y las condiciones del proveedor para distribución pública antes de publicar el servicio a escala.

Prueba reproducible tras compilar con `node scripts/check-achievement-groups.cjs 105600 1091500 1245620 367520 1687950 292030 413150 548430 218620 108600`. La prueba usa códigos públicos y una base en memoria por juego. Todos los desbloqueos son de ensayo. La columna dinámica excluye las guías locales que ya existían. Los resultados pueden variar con las fuentes.

| Juego | Códigos públicos | Clasificados dinámicamente | Sin clasificar tras el respaldo |
| --- | ---: | ---: | ---: |
| Terraria | 137 | 49 | 0 |
| Cyberpunk 2077 | 57 | 13 | 0 |
| Elden Ring | 42 | 0 | 42 |
| Hollow Knight | 63 | 11 | 52 |
| Persona 5 Royal | 53 | 0 | 53 |
| The Witcher 3 | 78 | 26 | 52 |
| Stardew Valley | 49 | 9 | 40 |
| Deep Rock Galactic | 69 | 6 | 63 |
| PAYDAY 2 | 1342 | 1299 | 43 |
| Project Zomboid | 0 observados | 0 | Pendiente de confirmación |

Steam no enumeró DLC en la ficha consultada de Persona 5 Royal. Eso no prueba por sí solo el origen de sus 53 logros. Project Zomboid no aportó un total confirmado. Se probaron por separado respuestas de cero explícito, ausencia de datos y un catálogo con grupos sin DLC. Se detectaron tres actualizaciones de Hollow Knight, la versión 1.6 de Stardew Valley y las expansiones Hearts of Stone, Blood and Wine y Phantom Liberty.

Pasaron typecheck, compilación, 110 pruebas Node, el arranque en modo de prueba y los recorridos test:universal, test:museum y test:journey. En SQLite aislado se probaron un juego con identificador aleatorio, alta manual sin Steam, catálogo ampliado durante la consulta, corrección reversible, fuente caída, DLC de otro producto, conflicto de grupos y 1.000 altas sin excepciones. En la prueba adicional de 1.000 juegos con 100 filas de evidencia por juego, la consulta sin pendientes pasó de 6,74 ms de media en 10 lecturas a 0,35 ms en 100 lecturas. Son mediciones locales sin red. No se enviaron mil consultas externas.

La prueba de pausa y reanudación invocó al inspector directamente con preferencias y sesión en SQLite de ensayo. Queda pendiente observar el temporizador durante una partida real con desconexión del equipo. No se abrió la biblioteca personal.

## Cruce con PlayStation · revisión 4

Se probaron los catálogos públicos con scripts/check-achievement-groups.cjs y SQLite en memoria. Las fechas y el estado del jugador son de prueba. Resultados observados durante el desarrollo, sujetos a cambios en los proveedores.

| Juego | Steam | Parejas PSRay | Resultado al combinar fuentes |
| --- | ---: | ---: | --- |
| Elden Ring | 42 | 42 | 42 del juego base |
| Persona 5 Royal | 53 | 53 | 53 del juego base |
| The Witcher 3 | 78 | 78 | 52 del juego base y dos expansiones de 13 |
| Hollow Knight | 63 | 32 | 28 del juego base, 11 de actualizaciones y 24 sin clasificar |
| Cyberpunk 2077 | 57 | 56 | 44 del juego base por guía previa y 13 de la expansión |
| Terraria | 137 | 0 | Se conservan las actualizaciones de las fuentes anteriores |
| Stardew Valley | 49 | 49 | 40 del juego base y 9 de la versión 1.6 |
| Deep Rock Galactic | 69 | 64 | 46 del juego base y 6 de actualizaciones. De los 17 sin clasificar, 13 conservan el nombre del grupo |
| Project Zomboid | Sin total confirmado | Sin consulta de PSRay | Pendiente |

Los números de parejas no son aditivos. Por ejemplo, de las 78 coincidencias de The Witcher 3 se aplicaron 52. Steam Hunters y Steam ya habían clasificado las dos expansiones. La segunda comprobación corrigió un signo de puntos suspensivos codificado con U+0085. En Deep Rock Galactic, los títulos de grupos Missions y Abyss Bar no acreditan un DLC por sí solos.

La primera ejecución conjunta detectó que un error 503 simulado dejaba a otro inspector en pausa. La espera ahora pertenece a cada inspector y proveedor. Se probaron en aislamiento los duplicados, los cambios de descripción, la caché tras reapertura, los homónimos, versiones incompatibles, respuestas parciales y el respeto al progreso y las correcciones. La prueba de 1.000 altas es local, sin peticiones masivas. Queda sin probar la biblioteca personal, una sesión real con desconexión y la cobertura completa de títulos futuros. La API puede cambiar o tardar en incorporar novedades.
