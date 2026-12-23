# Clips sorpresa · Vista previa 0.13.0

Pruebas del 23 de diciembre de 2026 con perfiles aislados en Windows x64. Distribución separada en dist/momentos. Instalador sin firma, SHA-256 5558B679C5920D15EA2EEC6B7D04E4E21BBA369709970AF0F430704A96F8A506. Se probó el ejecutable desempaquetado con --prueba --momentos, salida 0. No se instaló sobre la biblioteca del usuario.

## Resultados

- Captura directa de una ventana animada propia con la primera versión del auxiliar. MP4 H.264 sin audio de 866 × 492, 489 fotogramas, 16,3 segundos y 3 731 182 bytes. Un cambio a otra ventana interrumpió el segundo intento a los 19 fotogramas con salida 1.
- Prueba de interfaz con seis copias del mismo vídeo y horas simuladas. El reproductor avanzó hasta 9,47 segundos al buscar el segundo 9. Se rechazó una cuarta selección, se cambió la selección, se aplazó y se guardaron dos. La prueba empaquetada comprobó el título, la ficha y la reproducción desde el álbum. Evidencias en dist/Revision-0.13.0.
- node scripts/clip-reopen.cjs usó el mismo MP4 con SQLite en disco. Tras reabrir el borrador, guardar y reabrir, quedaron dos recuerdos con sus títulos y cero temporales. El auxiliar validó 16 300 ms en ambos.
- npm.cmd run typecheck, npm.cmd test (43 pruebas y recorrido visual), test:motion, test:music, test:catalog, test:journey, test:museum y bench pasaron. El reloj, los 25 candidatos, las interrupciones del guardado y la caducidad se probaron con datos controlados. La prueba de error retiró un archivo, sin llenar el disco físico.

## Límites de la validación

El seguimiento automático detectó la ventana de prueba y conservó la sesión, pero Windows no le concedió el primer plano en los ensayos integrados. Resultado de esos ensayos, cero clips. Sigue pendiente verificar la captura automática completa con la versión final del auxiliar, la notificación de bandeja, un juego real en ventana, sin bordes y en pantalla completa exclusiva, el bloqueo y varios monitores. Si no se puede validar la ventana, se omite la captura. No se recurre al escritorio.

Durante 53 segundos en espera el auxiliar pasó de 0,03125 a 0,0625 segundos de CPU acumulada y de 18,26 a 18,82 MB de memoria residente. El vídeo de la prueba directa equivale a unos 229 kB/s de archivo final. Faltan comparaciones de FPS, tiempo de fotograma, CPU, GPU, memoria y escritura durante inicio, captura y cierre con un juego real. No se puede deducir el impacto en un juego a partir del tamaño del MP4.

## Reproducción de las pruebas

Compilar con npm.cmd run build. Ejecutar node scripts/clip-live.cjs en un escritorio interactivo con la ventana de prueba en primer plano. Esta prueba adelanta 45 pulsos de reloj antes de iniciar la espera. Para las pruebas de lectura, colocar un MP4 de prueba compatible de 15 a 30 segundos en .prueba/clip-test.mp4, ejecutar node scripts/clip-reopen.cjs y luego Savepoint.cmd --prueba --momentos. El ejecutable empaquetado busca el vídeo en %TEMP%/savepoint-prueba/clip-test.mp4. Usar material de prueba sin información privada.