# Historial de cambios

## 0.10.1 · Vista previa local · 23 de diciembre de 2026

- Se conserva el diseño, la selección automática de partida, la navegación y el contenido de Eclipse.
- El detector de juegos utiliza un auxiliar C# de lectura limitada. Se conservan las dos ausencias antes de cerrar una sesión y la pausa tras finalizar manualmente.
- El inicio difiere Three.js. Ocultar la ventana pausa animaciones, reloj y presentación, libera la escena y agrupa actualizaciones para la reapertura.
- Consultas puntuales para preferencias y última partida, índice de aventuras y consulta única de vínculos. El pulso de sesiones se activa solo mientras se juega.
- Se comprueba el tamaño de la captura antes de guardarla. Las exportaciones manuales usan SQLite asíncrono y rechazan destinos existentes.
- Electron pasa de 44.4.5 a 44.13.3. TypeScript estricto en tres módulos. Validación de emisor y operaciones IPC, sin exponer el evento de introducción.
- Nuevas pruebas y mediciones reproducibles. Ver PERFORMANCE.md y PROGRESS.md para alcance y límites.

## 0.10.0

Referencia original del museo Eclipse, las firmas visuales y la música en tarjetas. El historial anterior se mantiene en PROGRESO.md.

## 0.11.0 · Trofeos universales

- Cinco diseños propios en un podio SVG, vistas por juego y sala global con historial y filtros.
- Clasificación por rareza, catálogo propio persistente y confirmación de metas con recuerdos.
- Identidad Steam OpenID, biblioteca, esquema de logros y porcentajes globales. La vinculación manual anterior sigue disponible.
- Proveedores de diario y Minecraft Java. Avisos configurables. Revelaciones diferenciadas de Eclipse y Eclipse Plus.
- Eliminado el módulo de fases por porcentaje. Se conservan las distinciones y fichas anteriores.

## 0.11.1 · Cuenta global de Steam

- Acceso desde la barra superior y Ajustes. Se elimina el formulario de Steam por juego.
- Importación y actualización automáticas de la biblioteca y los logros personales. Búsqueda, horas y estado de sincronización en el menú de cuenta.
- Sesión recordable en Windows con almacenamiento cifrado local y cierre que elimina la credencial. Se conservan los datos de la biblioteca.

## 0.11.2 · Música y navegación

- Las muestras de Inicio continúan en la ficha. Las barras junto al título dejan libre la ilustración y el botón de la cabecera permite detener la reproducción.
- Se elimina la voz de Silksong y la solicitud externa que la descargaba.
- El inicio traza el emblema y sus órbitas antes de dar paso a la biblioteca. Nuevo indicador lateral, entrada escalonada de la ficha y pestañas con el color del juego.

## 0.12.0 · Constelación

- El lateral conserva su anchura y marca el destino con un rombo. Biblioteca ofrece una vista editorial, búsqueda, tres densidades de presentación, una fila reciente plegable y cartas celestes para juegos sin portada.
- La ficha conserva el panorama al cambiar de pestaña. Destaca la última entrada, separa aventura y juego y permite volver a la posición del estante. El movimiento de navegación se adapta a la sesión.
- Recuerdos se ordena por meses. El mapa incorpora lista e historial. Rankings permite cambiar de categoría con teclado. La elección propone juegos según el plan, el tiempo y el historial de sesiones.
- Banda sonora estrena estante de álbumes. Las muestras automáticas esperan 750 ms. Trofeos separa distinciones y logros, permite consultar los no clasificados y distingue los catálogos vacíos comunicados por Steam de las consultas sin confirmar.

## 0.13.0 · Clips sorpresa

Clips sorpresa opcionales por juego, revisión de hasta seis propuestas y guardado de hasta tres recuerdos por sesión. Reproductor con búsqueda, miniaturas, notas, favoritos y control desde la bandeja.
## 0.14.0 · Descubrir

Descubrir incorpora afinidad personalizada, deseados, filtros, consulta de Steam en euros y enlaces a SteamDB e IsThereAnyDeal.
## 0.15.0 · Jugar hoy

Jugar hoy separa biblioteca y recomendaciones externas. Se amplían el catálogo y las señales de afinidad. Solo se muestra el precio de Steam. Las fichas inician el tema disponible desde cualquier sección.
## 0.16.0 · Movimiento · 23 de diciembre de 2026

- Presentación con trazado del emblema y aparición progresiva de Savepoint.
- Transiciones en el menú lateral, pestañas, tarjetas y ventanas, reflejo bajo el puntero, brillo de carga y luz ambiental.
- La preferencia inicial sigue el movimiento reducido de Windows. Se conservan las elecciones explícitas y la reducción durante las partidas.

## 0.17.0 · Órbita

Las portadas de Biblioteca se inclinan y reflejan luz al pasar el cursor. La portada viaja a la ficha y vuelve con sus proporciones originales. Una foto guardada se convierte en la estrella de Savepoint y viaja al álbum. La confirmación incluye acceso al diario también con movimiento reducido.

## 0.18.0 · Arranque e Inicio

- Nueva presentación de arranque con estrella, órbita y salida hacia la marca lateral. Escape permite saltarla. La restauración desde la bandeja conserva la vista y omite la presentación.
- Selección persistente con rombo menta, foco diferenciado y cambio de ilustración sin repetir la entrada de los botones.
- Al entrar desde Inicio, la ficha permite regresar a la misma portada con el botón Inicio.

## 0.19.0 · Inicio, música y gestos laterales

- Vuelven la elevación y el brillo de las portadas de Inicio con inclinación según el cursor.
- La ficha conserva la muestra al entrar por la portada o por Abrir aventura. Quitar el silencio en la ficha vuelve a solicitar el tema. Si la muestra falla, se puede reintentar.
- Cada destino del menú lateral tiene un gesto propio. También se animan Ajustes y la flecha para plegar el menú.

## 0.20.0 · Vuelo de portada

La portada se eleva al abrir una aventura desde Inicio o Biblioteca. Una estrella sigue la órbita de Savepoint antes de que la portada se funda con la cabecera. Los controles funcionan durante la transición.

## 0.21.0 · De portada a panorámica

En Inicio y Biblioteca la portada se expande hasta ocupar la cabecera. La imagen panorámica toma el relevo mientras aparecen los controles. Al volver, la cabecera se recoge hacia la tarjeta. Se retiran el giro y la estrella orbital de la transición anterior.

## 0.22.0 · Biblioteca y cronología

- Recuperación de banners de Steam, sincronización periódica, borrado reversible y restauración en Ajustes.
- Temas musicales destacados para Red Dead Redemption 2, Elden Ring y otros juegos. Filtros de álbum, secuelas e imitaciones.
- Catorce retos manuales para Project Zomboid, actualización opcional y nuevas reglas por mecánica para juegos sin guía.
- Cronología con filtros y acceso al mapa de influencias. Protagonistas vinculados a partidas y fichas de personajes con equipo, origen y decisiones.
