# Savepoint 0.10.0 · Revelaciones

Las muestras pasan a las tarjetas de Inicio. El trofeo conserva la geometría del GLB aportado por el usuario y recibe un estampado procedural. Las secuencias usan Canvas, Three.js y Web Audio. Se han probado 22 casos automáticos y el recorrido de la vitrina, incluida la conservación de un premio pendiente tras interrumpir una escena. La demo independiente se ha comprobado con los tres ejemplos.

## Historial de Savepoint 0.9.0 · Eclipse

La vitrina usa un modelo GLB único, con acentos automáticos y fondo de degradado. El visor se limita al giro horizontal y conserva los premios, las revelaciones y las postales. Se retiraron los ajustes de escenario y los sonidos diferentes por sala. La música automática utiliza muestras de Deezer con selección editorial o búsqueda por título y popularidad.

Se validó el archivo aportado por el usuario y se comprobó su integridad tras copiarlo. Las pruebas incluyen 21 casos automáticos, las cuatro paletas de ejemplo y cambios rápidos de vitrina con audio de Deezer.

## Historial de Savepoint 0.8.0 · Habitaciones de coleccionista

Escenarios 3D con fondos ilustrados. El apartamento y la catedral usan trofeos GLB generados localmente. El resto de los títulos recibe una variante basada en el ambiente. Las cuatro posiciones de la mesa se conservan en los ajustes de cada vitrina. La urna funciona sin cargar el modelo del premio. En modo ligero se conserva la vista estática.

Se comprobaron los dos GLB, 21 pruebas automáticas y el recorrido aislado de las cuatro salas con datos de prueba. Quedan por medir el rendimiento en otras GPU y la respuesta con bibliotecas grandes.

## Historial de Savepoint 0.7.0 · Trofeos

Se han separado los premios históricos de las revelaciones vistas y las distinciones manuales. Se incorpora una ilustración original de máscara para Cyberpunk 2077. Las demás salas conservan sus trofeos 3D. La postal se guarda con la fecha de creación en el diario elegido. Las horas y el último logro se registran para los nuevos Eclipse cuando hay datos. Las 19 pruebas incluyen el catálogo incompleto, el cierre y reapertura de SQLite, ampliaciones y fases exactas. La comprobación de Steam se ha hecho con respuestas simuladas.

## Historial de Savepoint 0.6.0 · Vitrinas

Museo personal con escenarios ilustrados, trofeos 3D de Three.js, sonido sintetizado, muestras musicales y edición por juego. Las tablas vitrinas y eclipses conservan la configuración y el primer conjunto completado de Steam. Se probaron datos simulados para Steam, el catálogo en vivo y una muestra real de Deezer.

## Historial de Savepoint 0.5.1 · Movimiento

Se reprodujo la ausencia de animaciones en Windows con prefers-reduced-motion activo. Se ha centralizado la selección del movimiento y corregido el orden de dibujo de estrellas fugaces. La prueba de movimiento compara fotogramas de inicio y propiedades animadas de los menús, las partículas y la apertura de aventuras. También comprueba los tres modos y el comportamiento durante una sesión.

## Historial de Savepoint 0.5.0 · Constelaciones

- Transiciones de menú, entrada circular desde la selección, destellos, rótulo de la aventura, sonido de apertura y estrellas fugaces en el arranque.
- Selector de aventuras con fotos y datos. La selección predeterminada se guarda en SQLite por juego y se respeta en las sesiones automáticas.
- Mi historia muestra influencias directas navegables con su motivo y acceso a la ficha.
- Cápsulas del tiempo por aventura. Las cartas se presentan cuando llega su fecha según el reloj local. Las fotos se copian al crear la carta.
- 14 pruebas automáticas superadas. Se ensayó la navegación con cinco títulos de ejemplo, dos aventuras, dos cápsulas y una ventana de tamaño mínimo. Ningún ejemplo se escribió en la biblioteca del usuario.

## Historial de Savepoint 0.4.0 · Resonancia

- Presentación procedural con órbitas y partículas, motivo musical sintetizado y opciones de movimiento y sonido. El botón de Banda sonora abre el catálogo desde la aventura.
- Búsqueda en Deezer, orden de álbumes por coincidencia, paginación, muestras en línea, control de volumen, pausa, avance, favoritos por juego y vínculos musicales bidireccionales con los recuerdos.
- Doce pruebas automatizadas y una prueba de interfaz sin conexión a los catálogos. El ensayo musical utiliza una biblioteca temporal, carga el álbum de Cyberpunk 2077, verifica avance real del audio, cambio de pista y pausa, guarda un favorito, asigna un recuerdo y cambia a un álbum de radio en una ventana pequeña.
- El audio del ensayo se verificó por estado y duración, sin evaluar subjetivamente su sonido en los altavoces del usuario. La cobertura de Deezer no garantiza álbumes oficiales para todos los juegos.

## Historial de Savepoint 0.3.0 · Órbita

- Nueva navegación lateral, icono, ilustración panorámica original, transiciones, colores derivados de las imágenes y sonidos sintetizados con Web Audio. Preferencias de accesibilidad y modo local.
- Catálogo en catalog.cjs con búsqueda en Steam y Wikipedia, fichas Xbox específicas para Minecraft y Genshin Impact. Revisión antes de guardar, enlace de imágenes a fichas previas, conservación local de portada y fondo. La clave Steam solo se utiliza en la sincronización opcional de logros.
- Pruebas automatizadas de deduplicación, orden, proveedores no disponibles, validación de origen y persistencia de imágenes. Las pruebas en línea dependen de la disponibilidad de los proveedores.
- Siguen pendientes ampliar fuentes, comprobar el audio en distintos equipos y diseñar el futuro buscador musical.

## Historial de Savepoint 0.2.0 · 22 de diciembre de 2026

Vista previa de escritorio para Windows x64. La motivación y las ideas originales siguen en SAVEPOINT_CONTEXTO_COMPLETO.md. Consulta README.md para abrir, probar y conservar los datos, y ROADMAP.md para las siguientes etapas.

## Implementado

- Interfaz local en español, ilustración original, biblioteca con búsqueda y filtros, colecciones por etiqueta, compras, valoraciones, portadas, favoritos, perfiles de aventuras y comparación.
- Seguimiento manual y por ruta de ejecutable, bandeja, corrección de horarios y reasignación. Se conserva un pulso cada 15 segundos para acotar sesiones interrumpidas.
- Diario con fotos importadas, capturas experimentales, álbum, presentación, calendario, aniversarios, música local, fichas de personajes y vínculos entre juegos.
- Retos y logros manuales, reconocimiento provisional del 100 %, integración opcional de Steam, modo disfrutar, tier list, votos en duelos, estadísticas y ruleta filtrada.
- Copia previa a la migración del prototipo, copia bajo demanda y cambio de ubicación mediante copia. La biblioteca real no se abrió para las pruebas.

## Comprobaciones

Siete pruebas automatizadas superadas. Se cubren importación simulada de logros y fallos, migración y cierre interrumpido, copias, validación y transacciones, solapamiento y reasignación, detección simulada y consulta real del proceso Node en Windows.

La prueba de interfaz se ejecutó en desarrollo y sobre dist\win-unpacked\Savepoint.exe --prueba con datos aislados. Incluye creación de juegos y aventuras, reloj, nota, imagen JPEG, personaje, presentación, influencia, duelo, calendario, formulario Steam y navegación. Vista-previa-0.2.0.png recoge la pantalla inicial vacía. El ayudante de captura devolvió el código 2 al pasarle una ruta distinta de la ventana activa, sin guardar imágenes.

No se instalaron binarios en el sistema. Falta validar instalación y desinstalación, Steam en vivo, capturas en juegos reales, audio con archivos del usuario, traslado de la biblioteca real y consumo en segundo plano. El instalador local carece de firma digital.

SHA-256 del instalador Savepoint-0.2.0-Windows.exe

4A288CE10A6E42497CBCEEFD3D171816BD6950C3470EBE4DEAF68D7526A97159