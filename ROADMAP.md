# Hoja de ruta abierta

El inventario completo de ideas y la motivación del proyecto se mantienen en SAVEPOINT_CONTEXTO_COMPLETO.md. Las siguientes prioridades son propuestas.

## Modernización desde 0.10.1

1. Fiabilidad en juego. Medir sesiones largas con y sin Savepoint, FPS y tiempos de fotograma, RAM privada y compartida, GPU en reposo y consumo con capturas. Repetir tras abrir vitrinas y suspender el equipo.
2. Seguridad de compilación. Revisar actualizaciones de electron-builder y transitivas con alertas, verificar licencias y preparar firma de la distribución.
3. Datos. Migrar repositorios y validadores de sesiones a TypeScript. Versionar la siguiente migración y probar recuperación sobre copias. Paginar recuerdos y evitar transferir el historial cuando solo cambia una ficha.
4. Interfaz. Extraer componentes y selectores comunes. Medir actualización, navegación con teclado y fluidez con bibliotecas grandes antes de escoger framework.
5. Prototipos condicionados por estas medidas. Comparar Tauri si compensa el coste de migración y evaluar clips bajo demanda en una rama independiente. Ver MIGRATION.md.

## Dirección de producto en 0.10.0

Eclipse identifica a Savepoint con un trofeo único. La paleta, los grabados y la ceremonia se adaptan al juego. Las muestras musicales se escuchan en las tarjetas de Inicio. El visor usa giro horizontal.

## Historial de 0.6.0

Vitrinas temáticas, editor por juego, trofeo giratorio, modo ligero y conservación del primer Eclipse registrado en Steam.

## Ya disponibles en 0.5.0

Mapa de influencias directas, selección de aventura automática, cartas con apertura programada, relación entre canciones y recuerdos y animaciones de navegación. Deezer sigue como proveedor musical de momento.

## Fiabilidad antes de ampliar

- Probar juegos de distintas tiendas con mando, lanzador, alt-tab, suspensión y pantalla completa. Medir carga durante sesiones largas y separar tiempo abierto y activo estimado.
- Validar capturas en varios motores y Steam con una cuenta autorizada. Identificar avisos de fallos y revisar los casos de cambio de partida sin cerrar el ejecutable.
- Restauración guiada, papelera para fichas y juegos, protección de borradores y prueba de carga con álbumes grandes. Revisar accesibilidad y opciones de inicio con Windows.

## Personalización y recuerdos

- Vista global del grafo de influencias, ampliar la selección musical y comparación de logros añadidos tras el primer Eclipse.
- Resumen anual, gestión de cápsulas selladas, álbumes de infancia, amigos, sagas, listas de deseos con precios y fichas de builds.
- Exportar documentales y explorar clips, recomendaciones por ánimo, integración opcional de IA local y sincronización. Evaluar coste, privacidad y compatibilidad antes de activar nada.
- Mantener la experiencia sin obligaciones. Revisar nombres, identidad visual y categorías con el propietario.
## Prioridades posteriores a 0.11.0

Las propuestas anteriores de fases y trofeos individuales quedan sustituidas por el podio universal. Validar OpenID y la importación con una cuenta autorizada. Medir catálogos grandes, paginar consultas SQLite y probar la detección en mundos Java reales. Ampliar guías por juego y edición con fuentes verificables. Evaluar detectores específicos de eventos, registros y OCR optativo antes de incorporar nuevas dependencias. Medir el coste de clips en una partida real antes de proponer grabación automática.
