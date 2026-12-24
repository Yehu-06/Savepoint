# Savepoint · Vista previa 0.25.0

Biblioteca personal de videojuegos para Windows x64. La aplicación funciona en local. Los catálogos de juegos y música, las muestras de Deezer y la sincronización opcional de logros de Steam requieren internet. Los juegos guardados se pueden consultar sin conexión.

## Abrir

Desde el proyecto, abre dist\diario\win-unpacked\Savepoint.exe conservando el resto de esa carpeta. También puedes utilizar el instalador dist\diario\Savepoint-0.25.0-Windows.exe. Los binarios de esta vista previa no llevan firma digital. Cierra la versión anterior antes de abrir otra.

## Jugar hoy

En el menú lateral, pulsa el icono de flechas cruzadas. «Mi biblioteca» utiliza tus juegos, planes, tiempo disponible y filtros. «Recomendados para mí» propone títulos que aún no tienes. Selecciona un género, pide otra propuesta o abre la ficha para ver el precio de Steam y las búsquedas en Instant Gaming y Eneba.

## Descubrir

La brújula debajo de Biblioteca abre recomendaciones, deseados, filtros y precios de Steam para España. [Configuración de fuentes, pruebas y límites](DESCUBRIR.md).

## Diario de partida

**Jugar** aparece para instalaciones detectadas. Si falta un juego instalado, revisa la plataforma, carpeta y ejecutable en Ficha. Con el registro automático activado, Savepoint inicia el contador al lanzar el juego. Tras dos minutos sin señal del proceso o de Steam deja la sesión a cero para revisarla.

Al terminar se abre la selección de clips si hay candidatos. El diario muestra la duración, las fotos y los vídeos guardados. Puedes valorar la sesión, añadir una nota e importar hasta seis capturas. El contador ya está guardado aunque cierres el diario. Vuelve desde **Sesiones → Diario**.

## Juego en segundo plano

Pulsa ▶ en Biblioteca o **Jugar** en la aventura. Savepoint usa el ID de Steam cuando lo conoce. En **Ficha → Configurar inicio** puedes indicar otro ID de Steam, el AppName de Epic, el número de juego de GOG Galaxy o un ejecutable local. Si el seguimiento falla, elige la carpeta exclusiva del juego o vincula el .exe real. El primer arranque local sirve para configurar el ejecutable. Pulsa Jugar de nuevo para abrirlo.

En **Ajustes → Juego en segundo plano** puedes iniciar con Windows, arrancar en la bandeja, minimizar al jugar, gestionar detección, registro, cierre, notificaciones y cambiar los atajos. El arranque con Windows es opcional. Al suspender el equipo se guarda la sesión. Al volver, el monitor puede iniciar otra si el juego sigue abierto.

## Clips y repeticiones

En Configurar clips elige entre clips sorpresa y los últimos 15, 30, 60 o 120 segundos. En modo repetición usa **Ctrl + Mayús + F9** o **Guardar repetición** en la bandeja. Se conserva solo el vídeo disponible del juego. Los cambios de foco, el tiempo de codificación entre fragmentos y el espacio disponible pueden acortarlo. Las repeticiones guardadas van al álbum directamente.

En Ficha vincula el ejecutable del juego y abre Configurar clips. Marca «Permitir clips de este juego» y «Activar captura para los juegos autorizados». Ambos permisos vienen desactivados. Si cambias el ejecutable, vuelve a autorizarlo. Puedes pausar la captura desde la bandeja. Los clips son locales y sin sonido. Mantén el juego en primer plano. Si la captura falla, prueba el modo ventana.

Al terminar una sesión manual o automática, abre la revisión desde Recuerdos. Reproduce hasta seis propuestas, elige de una a tres con la estrella y añade títulos, notas y favoritos. Puedes aplazar la revisión. Los pendientes caducan por defecto a las 48 horas del cierre de sesión. En Ajustes puedes desactivar esa limpieza, cambiar el límite temporal de 1 GB y elegir otra carpeta para los próximos vídeos.

Los archivos se guardan en Savepoint-Clips junto a la biblioteca o en la ubicación elegida. Conserva cada carpeta completa con album, miniaturas y temporales. La copia de SQLite guarda las referencias y los textos. Los vídeos y miniaturas se respaldan por separado y requieren mantener sus rutas. Consulta CLIPS.md para las pruebas y limitaciones.

## Constelación

En Biblioteca, selecciona una portada con las flechas o el puntero. Pulsa Intro para entrar. El botón Biblioteca de la ficha recupera el estante, la búsqueda y el foco. La flecha inferior del lateral permite fijar los nombres. El estante admite portadas, vista compacta y lista.

En la aventura, pulsa su nombre para cambiar de partida o crear otra. El menú junto a Guardar recuerdo reúne la banda sonora, la cápsula y la edición del juego. En Rankings puedes mover juegos entre filas con Alt y las flechas verticales.

## Primera aventura

1. Pulsa **Añadir juego** o **Ctrl + K**. Escribe dos o más caracteres, selecciona el resultado con las flechas y pulsa Intro. Confirma la edición y la tienda en la vista previa. Para crear una ficha sin internet, pulsa **Añadir a mano**. En **Editar juego** puedes ajustar los detalles o buscar imágenes para un juego que ya tienes. En horas anteriores, indica solo las previas al registro local.
2. Savepoint consulta procesos cada tres segundos, también si abres el juego fuera de la biblioteca. Una asociación nueva por carpeta requiere dos lecturas coincidentes. Dos lecturas consecutivas sin el proceso terminan la sesión. Se mide el tiempo abierto, incluidos menús, pausas e inactividad.
3. Para jugar sin vinculación, usa **Registrar sesión** y **Terminar sesión**. Por defecto, la X deja Savepoint en la bandeja. Para cerrarlo, elige **Guardar y salir** junto al reloj.
4. Pulsa el nombre de la aventura para ver todas las partidas de ese juego. El alfiler fija la que recibirá las próximas sesiones automáticas. Si no has fijado ninguna, se retoma la última con sesiones o la más reciente si aún no has jugado. Abrir una distinta no reasigna las horas de una sesión activa. En **Sesiones** puedes corregir las horas o reasignar una sesión cerrada a otra aventura del mismo juego.
5. Pulsa **Guardar recuerdo** para importar una foto o escribir una nota. En **Editar aventura** puedes dejar una pista para tu próxima sesión. **Revive tu aventura** muestra una presentación de las fotos en orden cronológico.
6. En **Colecciones** añade personajes, relaciones entre juegos, logros, retos o música. La música se reproduce desde su ubicación original. Edita cada canción para asignar el nombre de una lista.

## Trofeos

Abre **Trofeos** para ver la sala global. En **Mis vitrinas**, elige un juego o entra desde su ficha. Pulsa una pieza del podio para filtrar. El corazón guarda favoritos. En la lista puedes consultar el origen, el método y los recuerdos. **Sin spoilers** oculta texto e imágenes de metas pendientes.

- Bronce desde el 30 %, plata desde el 10 % hasta menos del 30 % y oro por debajo del 10 %. Si Steam no facilita la rareza, el logro queda sin clasificar. Las categorías de Savepoint se identifican como estimadas.
- Eclipse exige todos los logros de Steam, incluidos los grupos de expansiones y actualizaciones. Si el juego carece de logros oficiales, se requieren todos los retos guardados de Savepoint. Para juegos identificados por AppID, abre la vitrina con conexión para comprobar el catálogo. Plus requiere Eclipse. Una ampliación conserva el historial y bloquea la visualización hasta completar los nuevos logros.
- En **Generar logros**, especifica la edición y revisa los objetivos. En **Ajustes** puedes automatizarlo al abrir una vitrina sin Steam. Una generación se guarda de forma permanente. Si faltan fuentes, se proponen retos personales. Pulsa el objetivo para editarlo o retirar uno pendiente. Cambiar la definición desactiva su detector.
- En **Marcar conseguido**, los datos son opcionales. Las fotos se guardan en la base. Los clips MP4 o WebM se vinculan por ruta. Conserva el original.
- En Minecraft Java, pulsa **Vincular avances Java** y elige el JSON de tu jugador en saves / mundo / advancements. El archivo se lee al vincular y se vigila durante una sesión registrada. Usa la misma partida y mundo. Un archivo de otra persona o mundo produciría atribuciones incorrectas.
- **Avisos** permite elegir esquina, duración, escala, volumen y captura opcional. Para esta última activa también las capturas en la ficha. Las revelaciones completas esperan si hay una partida activa. Puedes repetirlas y guardar una postal del podio.

En **Inicio → Mis juegos**, deja el puntero sobre una tarjeta durante 750 ms para escuchar una muestra de Deezer. Al abrir la ficha desde cualquier sección se inicia el tema si está disponible. Si ya sonaba desde la tarjeta, continúa desde ese punto. La muestra se repite mientras sigas en la ficha, incluso al cambiar de pestaña. Pulsa las barras de la cabecera para detenerla. También se detiene al retirar el puntero sin entrar, salir de la ficha o cambiar de ventana. La música automática se puede desactivar en Ajustes. Se respetan el silencio, el modo local, la música que ya está sonando y las sesiones activas. La selección usa el tema que ya hubieras fijado, una pista representativa o la popularidad de la banda sonora disponible. Las vitrinas ya no reproducen música.

Las barras junto al título indican que está sonando una muestra. Silksong abre sin voz de clic. Otros juegos mantienen un efecto breve sintetizado.

El GLB original se conserva en las revelaciones. El podio utiliza cinco diseños SVG universales. **Personalizar** permite indicar una frase, un personaje, recuerdos y destacados. El modo ligero omite el espectáculo 3D.

## Constelaciones · mi historia

En **Mi historia**, centra el mapa en un título, pulsa **Añadir influencia**, selecciona el juego que descubriste gracias a él y escribe el motivo. El mapa muestra los vínculos directos que tú has registrado. Pulsa otro título para seguir esa rama. Pulsa un motivo para editarlo o la portada central para abrir el juego.

En la ficha de una aventura, **Cápsula del tiempo** permite escribir una carta y elegir una fecha futura en la hora local del equipo. Puedes incluir una copia de una foto de esa partida. La copia permanece en la cápsula aunque elimines el recuerdo original y ocupa espacio adicional en la biblioteca. La fecha es una restricción de lectura dentro de Savepoint basada en el reloj del equipo. El texto y la imagen se guardan sin cifrar. Las cápsulas selladas no se pueden modificar desde esta versión.

Consulta todas las cartas en **Recuerdos**. Al llegar la fecha, las pendientes de abrir aparecerán también en Inicio. Si Savepoint estaba cerrado, aparecerán la próxima vez que lo abras. Las cartas ya abiertas se pueden volver a leer. 

En Ajustes → Experiencia puedes elegir Animaciones de Savepoint. Activadas permite verlas incluso cuando Windows solicita movimiento reducido. Seguir a Windows es el ajuste predeterminado si no has elegido un modo y usa la preferencia del equipo. Reducir el movimiento desactiva los efectos. Si ya tenías marcada la antigua opción de reducir movimiento, se conserva. Ver presentación reproduce la introducción cuando las animaciones están habilitadas y no hay una sesión de juego activa. Para comprobar la animación ejecuta npm.cmd run test:motion. Las animaciones nuevas se reducen durante las sesiones de juego. Prueba los recorridos con npm.cmd run test:journey en una biblioteca temporal.

## Resonancia · música y recuerdos

Pulsa **Usar en Inicio** en un álbum de la banda sonora para asociarlo al juego. Puedes volver a la selección automática desde el mismo álbum. La disponibilidad de las muestras depende de Deezer.

Desde un juego, pulsa **Banda sonora**. También puedes abrir **Soundtrack** y elegir un juego en la parte superior. Al consultar Deezer, la aplicación envía el título para buscar álbumes. Comprueba el nombre del artista y el álbum. El buscador prioriza bandas sonoras, pero puede sugerir versiones de otros artistas. Puedes modificar la consulta y escoger otra edición del desplegable.

- **Descubrir** permite filtrar la lista de pistas por título o artista. El tiempo de cada fila corresponde a la canción completa. El reproductor inferior muestra la duración de la muestra. Pulsa reproducir en una pista para escucharla. El botón con flecha abre la ficha de Deezer en el navegador.
- **Favoritas** reúne canciones marcadas con el corazón para cada juego. Desde el botón de imágenes de una pista o del reproductor puedes asociar la música a una foto o nota del mismo juego. Cada recuerdo admite una canción. Cambiarla sustituye el vínculo anterior. Quitar el corazón conserva el vínculo. Eliminar el recuerdo conserva el favorito.
- **Mi música** mantiene el acceso a tus archivos locales. Las muestras se reproducen por internet bajo petición. No se descargan a tu biblioteca. Los enlaces a canciones, títulos y artistas sí se incluyen en las copias de seguridad. El catálogo y la disponibilidad de muestras dependen de Deezer y de tu región.
- **Ajustes → Experiencia** permite ocultar la presentación, repetirla, silenciar los sonidos de la interfaz, reducir el movimiento y activar el modo local para los dos catálogos. Esc salta la presentación. El modo local detiene el sondeo automático de Steam. Las consultas iniciadas explícitamente siguen disponibles.
- Para probar música con datos temporales usa npm.cmd run test:music. La prueba necesita internet y silencia la salida de las muestras.

## Órbita · interfaz y catálogo

Al iniciar con una biblioteca vacía se muestran sugerencias, sin añadir nada al perfil. Cuando hay juegos, recorre la fila con el ratón o con las flechas después de enfocarla. La imagen de fondo y los colores cambian según la selección. Puedes usar tu última foto como fondo en Ajustes. El botón del altavoz controla los sonidos de navegación, independientemente de la música local. El movimiento se reduce durante las sesiones y se puede desactivar en Ajustes.

Las búsquedas consultan la tienda de Steam y Wikipedia en inglés. Las consultas y las descargas de imágenes se envían a sus proveedores. Para Minecraft y Genshin Impact se consultan también fichas de Xbox. La selección inicial solicita imágenes a Steam. Puedes desactivar el catálogo en Ajustes. Las portadas y fondos se guardan como JPEG en la biblioteca al confirmar. No necesitas la clave de Steam para el catálogo. Las fuentes pueden cambiar, tener títulos incompletos, mezclar ediciones o no incluir imágenes. Comprueba los resultados antes de guardar. Las consultas de bandas sonoras funcionan por separado del catálogo de videojuegos.

## Capturas experimentales

Desactivadas de forma predeterminada. Se activan en **Editar juego** después de vincular el ejecutable. Elige un intervalo fijo o aleatorio. Ctrl + Mayús + F8 intenta guardar una imagen al momento durante la sesión. Se comprueba la ruta del programa y que su ventana principal tenga el foco antes y después de solicitar la imagen. Se descartan imágenes casi negras y repeticiones exactas consecutivas. No hay alternativa de captura del escritorio.

Hay juegos que no admiten esta técnica. Menús, conversaciones y superposiciones dentro del juego podrían aparecer en las imágenes. Desactiva las capturas en juegos con contenido privado. El límite de Ajustes pausa nuevas capturas del proceso automático y por atajo. Es un umbral de las fotos del álbum, no una cuota de disco estricta. Las importaciones manuales y portadas no están limitadas por ese umbral.

## Cuenta de Steam

Abre **Iniciar sesión en Steam** en la barra superior o ve a **Ajustes → Cuenta de Steam**. Confirma la identidad en el navegador de Steam. La Web API requiere una clave personal y permisos para consultar tus juegos. El botón **Abrir mi clave en Steam** lleva a la página oficial. Escribe la clave en Savepoint, nunca en el chat. La aplicación no solicita tu contraseña.

Pulsa **Sincronizar mi biblioteca**. Se añaden automáticamente los juegos que Steam devuelve, se conservan las fichas anteriores y se consultan los logros desbloqueados y pendientes. El avance aparece en la barra superior. Los juegos que abres tienen prioridad. Los títulos ambiguos o de otra cuenta se omiten para proteger las partidas existentes. En el menú de la cuenta puedes buscar por juego, consultar las horas de Steam y acceder directamente a la vitrina.

**Recordar esta cuenta en Windows** permite volver a entrar automáticamente. La clave se cifra con la protección de Windows y se almacena fuera de SQLite. Si desmarcas la opción, solo se utiliza en la ejecución actual. **Cerrar sesión** detiene la cola y elimina la credencial local. Las fichas, los logros y las horas se conservan. El modo local pausa las consultas automáticas. Las horas de Steam se muestran separadas de las sesiones locales.

## Conservación

En **Ajustes** verás la ruta real de la biblioteca. La predeterminada es %APPDATA%\savepoint\biblioteca.sqlite. Al actualizar desde 0.0.1 se crea una copia junto a la base anterior antes de modificar su esquema. Conserva los originales de tus fotografías, ya que las imágenes se convierten a JPEG con lado largo máximo de 1920 píxeles.

- **Guardar copia de seguridad** crea una instantánea SQLite independiente. Contiene notas, fotos, identificadores y rutas locales en claro. Guárdala en un lugar privado. La música, juegos y archivos de partida no se copian.
- **Cambiar carpeta de biblioteca** copia la biblioteca a una carpeta local sin otra biblioteca.sqlite y cierra Savepoint. Al abrir de nuevo se utiliza esa copia. El archivo previo se conserva y no se sincroniza. Conecta la unidad antes de arrancar.
- Para recuperar una copia propia, cierra Savepoint desde la bandeja, conserva el archivo actual con un nombre distinto y copia la instantánea a la ruta activa con el nombre biblioteca.sqlite. Si hay archivos auxiliares de SQLite junto a la base, deja los archivos intactos y comprueba el cierre antes de continuar.

## Desarrollo

Node.js 24, npm, PowerShell de Windows y compilador de .NET Framework x64. Ejecuta npm.cmd ci y npm.cmd run build. Consulta AGENTS.md antes de abrir el perfil real con npm.cmd start. npm.cmd test ejecuta las pruebas con datos temporales y una ventana oculta. npm.cmd run dist genera el paquete e instalador de Windows en dist. Para reproducir la carpeta separada de esta entrega usa npm.cmd run dist -- --config.directories.output=dist/retos. El código de biblioteca.cjs representa el formato anterior utilizado como referencia de migración.

npm.cmd run model compila eclipse.mjs y engraving.mjs para el visor. Después, node demo.cjs actualiza la demostración independiente en dist/preview/Eclipse.html. El archivo assets/eclipse.glb es el modelo original aportado por el usuario. npm.cmd test incluye su validación con gltf-validator. npm.cmd run test:museum recorre las salas, la celebración y el modo ligero con datos temporales.

La aplicación usa Electron, JavaScript, TypeScript estricto, SQLite integrado y tres auxiliares C# para detección y capturas. Los recursos de Manrope y Lucide se incluyen en assets con sus licencias. La ilustración de inicio se creó para Savepoint con generación de imágenes. Las portadas pertenecen a sus titulares. npm.cmd run test:catalog prueba el catálogo en vivo con datos temporales.
## Biblioteca y recuerdos en 0.22.0

- Abre un juego y elige **Ficha → Borrar juego**. La opción también está en el menú de la aventura. Recupera las partidas con **Ajustes → Juegos borrados → Restaurar**. El borrado es reversible y conserva los archivos en disco. No cambia la cuenta de Steam.
- Con la cuenta conectada se consulta la biblioteca cada 90 segundos y al recuperar el foco si han transcurrido al menos 30 segundos. Steam puede tardar en publicar los cambios. La panorámica de un juego importado se guarda cuando se muestra con conexión y sin una partida activa.
- En **Mi historia** puedes filtrar la cronología por juego o tipo de actividad. **Influencias** abre el mapa anterior. En **Personajes → Elegir partida** puedes asignar protagonista y equipo a una partida.
- En la vitrina de Project Zomboid usa **Generar logros** o, si ya tienes el catálogo genérico pendiente, **Actualizar retos de Knox**. Revisa los cambios antes de guardar. Se conservan las metas conseguidas, favoritas y editadas.

## Precios de referencia en 0.23.0

Abre una ficha en Descubrir. Instant Gaming muestra el precio publicado en euros de una ficha vinculada o el estado de disponibilidad. Se busca automáticamente en el índice español por título, edición y plataforma. Si no se encuentra una ficha única, puedes usar **Vincular ficha** con la URL española del producto de PC para Steam. Puedes cambiar o desvincular la ficha. El importe puede diferir del total final y la región puede quedar sin confirmar. Consulta DESCUBRIR.md para conocer los límites y ESTUDIO_LOGROS.md para el análisis del generador local.

## Propuestas de logros en 0.23.0

En una vitrina sin catálogo oficial abre **Generar logros → Ver propuesta**. Comprueba las condiciones de la partida y elige tres o más retos. Solo se guardan los seleccionados. Las tareas genéricas de diario y cierre ya no se añaden a los catálogos nuevos. Si tienes activada la creación automática, se aplican solo las guías locales con suficientes metas y se omiten los objetivos condicionales. Las colecciones anteriores se mantienen. En Project Zomboid, la actualización del catálogo genérico también permite revisar la selección.
