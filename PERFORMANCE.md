# Rendimiento local · 23 de diciembre de 2026

Windows x64, Ryzen 7 5700X con 16 procesadores lógicos, RTX 4060 y adaptador virtual. Node 24.19.0. Ejecuciones desde fuentes con Electron, 30 juegos temporales sin imágenes, sin introducción, audio silenciado, sin grabar. Perfil nuevo por ejecución. Se vinculó el ejecutable real de Electron para ejercitar detección y registro. No se lanzó un videojuego exigente.

|Escenario|Hasta datos listos (ms)|CPU Electron (%)|RAM privada residente total (MiB)|De ella, auxiliar (MiB)|WS agregado Electron (MiB)|Animaciones en ejecución|
|---|---:|---:|---:|---:|---:|---:|
|0.10.0 oculta desde inicio|237|0,074|112,41|0|362,41|15|
|0.10.0 oculta con detección|241|0,074|150,13|31,83|376,46|0|
|0.10.1 oculta desde inicio|232|0,011|81,18|0|311,53|0|
|0.10.1 oculta con detección|230|0,016|86,32|5,67|312,14|0|
|0.10.1 mostrar y ocultar|210|0,010|109,00|0|362,11|0|
|0.10.1 mostrar y ocultar con detección|226|0,011|115,08|5,60|357,01|0|

El escenario de arranque oculto con detector bajó unos 63,8 MiB (42,5 %). Parte de la diferencia procede de evitar la pintura inicial en una ventana que nunca se muestra. Tras mostrarla, la huella aumenta. No se midió el mismo ciclo de reapertura en la versión anterior. Ambas reaperturas de la versión nueva recuperaron visibilidad y estado de sesión. El motor 3D permaneció sin cargar en Inicio.

## Cómo interpretar las cifras

- npm.cmd run bench ejecuta scripts/sql.cjs y dos perfiles. Para repetir la reanudación, node scripts/bench.cjs --cycle con o sin --linked. La ventana se muestra sin activar, con opacidad cero durante 1,8 s y después se oculta. Los perfiles de prueba quedan en la carpeta temporal sp-metric-*.
- Una ejecución por fila, seis muestras separadas por cuatro segundos tras 4,5 s de estabilización. CPU según [app.getAppMetrics](https://www.electronjs.org/docs/latest/api/app), tiempo acumulado dividido por tiempo real y procesadores. La referencia usa diferencia agregada. Se descartó una medición posterior negativa al desaparecer un proceso y se repitió contabilizando incrementos por PID. Queda fuera el último tramo de un proceso que desaparece entre muestras. La CPU del auxiliar no se suma. ProcessWatch acumuló 0,0625 s de CPU hasta el muestreo CIM en ambas pruebas vinculadas.
- RAM privada residente medida en una lectura de WorkingSetPrivate con CIM incluyendo el detector. El WS agregado promedia workingSetSize y puede contar páginas compartidas varias veces. privateBytes mide memoria privada comprometida, diferente de la residente. En el ciclo con detección alcanzó 326,56 MiB de media en Electron. Solo la métrica privada residente queda por debajo de 150 MB en estas pruebas de la nueva versión.
- GPU de Electron en la muestra puntual de contadores de motores de Windows, 0 % en las seis filas. No descarta picos. La CPU de Electron quedó por debajo del 1 % y los datos estuvieron disponibles antes de 3 s. El arranque incluye lanzar Electron y leer la biblioteca hasta ready, excluye primera pintura visible, introducción y arranque en frío de Windows.
- No hay medición de FPS en juego, ni de una partida prolongada, ni de una biblioteca de imágenes grande. Para verificar el objetivo del 1 % se necesita repetir una escena reproducible con Savepoint cerrado y abierto, mismo límite de FPS, resolución y carga, alternando el orden. Comparar FPS, tiempos de fotograma y percentiles sin inyectar código en el juego.

## SQLite y distribución

Base en memoria con 1.000 juegos, una partida y un vínculo por juego. Una ejecución de calentamiento y media de 20 llamadas, en milisegundos.

|Lectura|Referencia|Nueva|
|---|---:|---:|
|Vínculos|8,24|0,74|
|Preferencias|3,84|0,004|
|Estado completo|3,29|3,32|

La mejora consiste en evitar lecturas completas. El coste del estado completo continúa pendiente. La carpeta Windows pasó de 381,13 a 372,98 MiB y el instalador de 126,72 a 117,70 MiB. Comparación de los artefactos locales, sin atribuir el cambio de tamaño a una sola dependencia.

## 0.11.0 · Trofeos

El 23 de diciembre de 2026 se repitió node scripts/bench.cjs --cycle --linked con el mismo perfil temporal de 30 juegos. 241 ms hasta datos listos. CPU de Electron 0,0149 % sin incluir el auxiliar. En la lectura CIM, memoria privada residente de Electron de 109,20 MiB y 9,11 MiB del detector, 118,31 MiB en conjunto. WS agregado medio de Electron de 358,46 MiB, memoria privada comprometida media de 330,53 MiB y muestra puntual de GPU de 0 %. Cero animaciones en ejecución y motor 3D sin cargar. Reanudación verificada.

La prueba no representa un catálogo de miles de logros ni una partida real. Se pagina el DOM en grupos de 40 y los iconos se piden a demanda. La consulta de estado todavía materializa las filas del registro y el JSON de Steam. Medir su coste con colecciones extensas antes de habilitar una importación masiva. El proveedor de avances solo observa un archivo durante una sesión del juego vinculado.

## 0.11.1 · Biblioteca Steam

Ensayo local en memoria con 1.000 fichas sintéticas. La incorporación de juegos y aventuras tardó 17,45 ms y la segunda conciliación 10,77 ms. Se mantuvieron exactamente 1.000 fichas y 1.000 aventuras. No incluye red ni renderizado. La cola de logros consulta un juego a la vez con una espera de 1,5 segundos entre juegos. El primer recorrido de colecciones grandes puede tardar varios minutos.

## Constelación · 0.12.0

Prueba local de una apertura de Cyberpunk 2077 en una biblioteca de siete títulos con los mismos datos, resolución y equipo. El intervalo síncrono del clic hasta devolver el control al navegador fue de 5,7 a 3,5 ms a 1366 × 768 y de 5,0 a 5,0 ms a 1920 × 1080. Durante los siguientes 550 ms se contaron 88 frente a 99 y 98 frente a 98 callbacks requestAnimationFrame respectivamente. Son observaciones puntuales con una ventana de prueba sin foco, sensibles a caché, carga y orden de ejecución. No son fotogramas presentados ni una medición aislada de GPU. La transición de ficha termina en 470 ms frente a los 960 ms del escalado anterior.

node scripts/bench.cjs --cycle --linked registró ventana oculta, seguimiento activo, cero animaciones activas, motor 3D sin cargar y reanudación verificada. Tiempo de arranque en esa ejecución de 262 ms.

## 0.13.0 · Clips sorpresa

En espera, WindowClip consumió 0,03125 s de CPU en 53 s y alcanzó 18,82 MB residentes en la última muestra. El benchmark general con la ventana oculta registró 151,46 MiB privados sin juego y 151,49 MiB con juego vinculado. El benchmark general no mide la grabación. Ver CLIPS.md para los límites y pruebas pendientes.
## 0.16.0 · Movimiento

npm.cmd run bench con ventana oculta registró 0 animaciones activas en ambas muestras. Sin juego vinculado se midieron 0,01145 % de CPU y 150,95 MiB privados. Con juego vinculado se midieron 0,01370 % y 157,94 MiB. Son muestras locales en segundo plano. No miden los FPS de un juego ni el coste de la animación visible.

La aparición escalonada examina hasta 24 tarjetas y limita el retraso a 232 ms. Solo se monta un reflejo de tarjeta a la vez. La luz ambiental se suspende al perder el foco, al abrir un diálogo y durante la partida.

## 0.17.0 · Órbita

npm.cmd run bench registró 0 animaciones con ventana oculta. Sin juego vinculado se observaron 153,31 MiB privados y 0,0131 % de CPU. Con juego vinculado, 156,65 MiB privados y 0,0121 %. Las cifras corresponden al proceso medido en segundo plano y no permiten inferir FPS en primer plano.

## 0.18.0 · Arranque e Inicio

La secuencia dura 1720 ms y la salida 240 ms cuando la biblioteca está lista. La ilustración entrante se funde durante 220 ms y las pestañas durante 160 ms. Son tiempos de diseño. El recorrido de prueba usó 1366 × 768 píxeles lógicos y escala 1,25 forzada en Electron. Se codificaron 182 capturas del contenido de la ventana en un WebM sin sonido de 1366 × 768. No es una medición de FPS ni una captura del escritorio.

## 0.19.0 · Inicio, música y gestos laterales

La respuesta al puntero reutiliza una sola portada activa y limita los cambios de orientación a un frame por ciclo de pantalla. Los gestos laterales son breves, se cancelan al desactivar movimiento y no se repiten en bucle. scripts/boot.cjs --menu capturó 342 imágenes del recorrido en un perfil temporal con escala del 125 %. La prueba decodificó el WebM a 1366 × 768. No mide los FPS de un juego.

## 0.20.0 · Vuelo de portada

La portada tarda 650 ms y la panorámica completa su acercamiento en 800 ms. Son tiempos de diseño. Se animan una sola portada y dos arcos con Web Animations. Se retiran las referencias a las animaciones al terminar o cancelar. La grabación de 158 capturas realizada con scripts/boot.cjs --flight se decodificó a 1366 × 768. No mide la frecuencia de renderizado de la aplicación.

## 0.21.0 · De portada a panorámica

Captura aislada de Electron con --flight a 1366 × 768 y escala 1,25. Se decodificó el WebM de 152 fotogramas. Se revisaron capturas de apertura y retorno en Inicio y Biblioteca. Los tiempos programados son 655 ms al entrar y 489 ms al volver. El recuento de fotogramas del vídeo no mide la fluidez de la interfaz. No se midió una biblioteca de gran tamaño.
