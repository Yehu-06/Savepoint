# Trofeos · implementación 0.11.0

## Reglas y migración

ledger.cjs añade medals, collections, trophy_meta y medal_cache. La clave de un trofeo combina juego, procedencia y código. Los dos premios usan códigos propios por juego. No se guardan premios por porcentaje de progreso parcial. Las tablas de las versiones anteriores permanecen legibles y se registra la versión del módulo en trophy_meta. Los Eclipse manuales anteriores se identifican como legado personal. No se deduce una fecha de obtención si falta.

Cada catálogo de Savepoint se crea una sola vez. Las bajas afectan a objetivos pendientes. Cambiar el texto de un trofeo ganado conserva su categoría y recuerdo. Un catálogo reducido a cero no concede Eclipse. Si después se sincroniza Steam, las metas locales se conservan en modo de lectura y se usa el catálogo oficial para calcular el progreso. Los premios previos no se revocan.

src/medals.cts centraliza los umbrales oficiales y la estimación de dificultad. La escala estimada pondera por suma ocho dimensiones editoriales. No representa una distribución de jugadores. La rareza oficial se conserva al obtener el logro. Para importaciones históricas solo se conoce el primer porcentaje observado. Si falta, se deja sin categoría hasta recibir un dato real. El tiempo de Eclipse es el acumulado local al registrar la distinción, no una reconstrucción de horas históricas ajenas al diario.

## Steam

La [identificación OpenID de Valve](https://partner.steamgames.com/doc/features/auth) se realiza en el navegador externo. openid.cjs crea un receptor temporal en la interfaz de bucle local con ruta aleatoria y expiración. Valida el retorno, el proveedor, la identidad, los campos firmados y la vigencia antes de enviar la respuesta a Steam para su comprobación. SteamID por sí solo no da acceso a datos privados.

steam.cjs consulta [GetOwnedGames](https://partner.steamgames.com/doc/webapi/IPlayerService), [GetPlayerSummaries](https://partner.steamgames.com/doc/webapi/ISteamUser) y [los métodos de estadísticas de Steam](https://partner.steamgames.com/doc/webapi/ISteamUserStats). Solicita texto español cuando está disponible. Confronta códigos del jugador con el esquema y rechaza duplicados o contracciones. La caché del esquema dura hasta un día y se renueva en cambios y desbloqueos. Desde 0.11.1, la biblioteca se sincroniza al conectar la cuenta. src/steam-library.cts identifica juegos por AppID, vinculación previa o título único. store.cjs incorpora las fichas en una transacción. steam.cjs gestiona una cola escalonada de logros y da prioridad a las vitrinas que se abren. Cerrar sesión cancela la cola. Iconos cargados a demanda, hasta 512 entradas de 160 kB en la caché. Los identificadores, horas, rutas y notas son personales y quedan en SQLite en claro. La clave de API no se incluye en exportaciones. Recordar la cuenta guarda una credencial cifrada fuera de SQLite con [safeStorage de Electron](https://www.electronjs.org/docs/latest/api/safe-storage). En Windows, esta protección está asociada al usuario del sistema. Otros procesos con los permisos del mismo usuario podrían tener acceso. Sin esta opción, la clave solo se mantiene en memoria.

## Fuentes y generación

providers.cjs intenta identificar una coincidencia exacta del nombre y AppID en la ficha pública de la tienda de Steam. Sin red utiliza los datos disponibles. Busca indicios explícitos de mecánicas y propone retos propios. Las ediciones y el contenido opcional pueden variar. El texto introducido por el jugador se guarda como contexto de edición. No hay detección general de DLC instalados ni lectura de instalaciones.

Se han añadido reglas específicas para seis juegos, con consulta de estas referencias de diseño. No se copian iconos ni se presentan como logros oficiales.

- [Avances de Minecraft](https://minecraft.wiki/w/Advancements) y [formato de mundo de Java](https://minecraft.wiki/w/Java_Edition_level_format).
- [Encargos de Cyberpunk 2077](https://www.powerpyx.com/cyberpunk-2077-all-gigs-list-walkthroughs/) y [avistamientos](https://www.playstationtrophies.org/game/cyberpunk-2077/trophies/).
- [Objetivos de Silksong](https://hollowknight.wiki/w/Achievements_%28Silksong%29).
- [Diablo IV](https://tigorestips.com/diablo/diablo-4-achievements-guide/).
- [GTA V, modo historia](https://www.powerpyx.com/gta-v-trophy-guide-roadmap/).
- [Persona 3 Reload](https://www.powerpyx.com/persona-3-reload-100-walkthrough/).

Para otros títulos, la cantidad varía por mecánicas identificadas. Si falta evidencia, el catálogo se limita a metas del diario y objetivos personales. Los resultados requieren revisión humana. Una IA de pago supondría transmitir datos y asumir gastos. No se ha conectado ninguna.

## Detección y límites

- Los registros del diario se evalúan al guardarlos. Los días cuentan entradas fechadas, sin sumar horas abiertas. Una entrada puede sugerir confirmar el reto propio. El texto no se interpreta como prueba.
- Minecraft Java usa el JSON elegido explícitamente. Solo se observan diamante, entrada al Nether y dragón con marca de finalización y criterios presentes. La importación inicial es silenciosa. fs.watch se abre durante la sesión y se cierra al terminar. El archivo puede actualizarse con retraso. La fecha es la de detección. El jugador debe asociar el UUID y mundo correctos. No se modifica la partida.
- Se evaluaron la [API de eventos de Overwolf](https://dev.overwolf.com/ow-native/reference/games/events/) y [OCR local de Windows](https://learn.microsoft.com/en-us/uwp/api/windows.media.ocr.ocrengine). No se incluyen SDK, análisis continuo de pantalla ni lectura genérica de registros. Cada proveedor adicional necesita verificar la versión, las condiciones de uso y la fiabilidad. Un mensaje traducido, repetido o ajeno al jugador debería generar una propuesta confirmable.
- alerts.cjs crea una ventana temporal sin foco ni interacción de ratón. Agrupa ráfagas. No se garantiza su visibilidad en pantalla completa exclusiva. La captura integrada requiere autorización previa por juego y el ajuste de avisos. Steam puede notificar varios minutos después del hecho. No se graban clips automáticamente.
- Las ceremonias reutilizan el GLB y los efectos temáticos previos de encore.js. Eclipse Plus añade sello, órbitas y más partículas. Se omiten las escenas completas durante una sesión. El podio SVG es independiente del motor 3D.

## Verificación

Consultar PROGRESS.md y PERFORMANCE.md. Los registros de prueba solo se crean en perfiles aislados. Una prueba de protocolo con respuestas controladas no equivale a una autenticación con la cuenta del usuario.
