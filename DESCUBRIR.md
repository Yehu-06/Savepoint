# Descubrir · Savepoint 0.14.0

En la barra izquierda, pulsa la brújula bajo Biblioteca. El corazón guarda un deseado local. «Apartados» permite recuperar juegos marcados como ya jugados o descartados. Desde la ficha se abre el formulario habitual de alta. «Más similares» modifica temporalmente el orden y registra interés en el título si no existía otra preferencia.

## Cómo se eligen los juegos

El catálogo combina una selección inicial de identificadores de Steam con destacados, superventas y novedades de la tienda española. Se consulta en lotes de seis. Una tanda también puede completar los metadatos de dos juegos importados desde Steam. Los filtros y el orden actúan sobre los títulos cargados. La cobertura es parcial y varía según las respuestas del proveedor.

affinity.cjs compara géneros, funciones, desarrollador y posibles sagas inferidas a partir del título. Las horas tienen un peso logarítmico limitado. Para reducir el doble recuento se elige el mayor valor entre horas Steam y suma local. Se combinan nota, favorito, estado y sesiones recientes. Abandonar o descartar reduce afinidad. «Ya lo he jugado» lo aparta sin asumir rechazo. La coincidencia más fuerte explica la propuesta. El resto de coincidencias aportan cada vez menos. Las reseñas de la comunidad aportan una base para bibliotecas vacías. La puntuación de 0 a 100 es orientativa y no representa una probabilidad. El recuento de reseñas aproxima popularidad. Joyas ocultas selecciona títulos con al menos un 85 % de reseñas positivas y entre 100 y 24 999 reseñas.

## Datos y servicios

- Steam Store entrega fichas, imágenes, categorías y precios con cc=ES. La tienda puede cambiar sus endpoints públicos sin aviso. Las opiniones se consultan mediante [IUserReviewsService](https://partner.steamgames.com/doc/webapi/IUserReviewsService). El precio de Steam lleva hora de consulta. Vuelve a abrir la sección para actualizar si ha pasado una hora. Los precios caducados se ocultan al consultar el listado. Confirma la edición y la disponibilidad en la tienda.
- [SteamDB](https://steamdb.info/faq/) se abre como enlace por identificador. No se extrae su contenido. «Comparar en IsThereAnyDeal» abre una búsqueda por título en la web. Comprueba coincidencias y región.
- [IsThereAnyDeal](https://docs.isthereanydeal.com/) admite uso personal bajo sus condiciones y restringe las aplicaciones competidoras. La [página de registro](https://isthereanydeal.com/apps/) indica que la admisión de aplicaciones nuevas está pausada. Si ya tienes una clave autorizada, configura SAVEPOINT_ITAD_KEY. El proceso principal mapea los identificadores de Steam por lotes y pide precios en España. Conserva los enlaces originales y solo admite ofertas verificables en EUR. Epic, GOG, Fanatical, Humble y Green Man Gaming dependen de la cobertura. Instant Gaming y Eneba permanecen sin precios. No hay integración de claves de terceros.
- [IGDB](https://api-docs.igdb.com/) es opcional. Registra una aplicación de tipo confidencial en [Twitch Developers](https://dev.twitch.tv/console/apps). Configura SAVEPOINT_IGDB_ID y SAVEPOINT_IGDB_SECRET con el identificador de cliente y el secreto. Se obtiene un token de aplicación y se consulta el tiempo hasta los créditos con al menos tres aportaciones. El filtro de duración aparece al configurar el proveedor. Sin datos fiables se omite la estimación.
- [CheapShark](https://apidocs.cheapshark.com/) limita los precios a USD. [RAWG](https://rawg.io/apidocs) requiere clave y atribución. No se usan en esta versión.

Para configurar las variables, busca «Editar las variables de entorno de tu cuenta» en Windows, crea las variables de usuario con los nombres indicados, cierra Savepoint desde la bandeja y vuelve a abrirlo desde un proceso que haya recibido los cambios. Las variables de usuario son legibles por otros procesos de esa cuenta. No las compartas ni las añadas al repositorio. Savepoint las retira del entorno de su proceso después de leerlas. No se envían al renderer ni se guardan en la base de datos. Para renovar la caché espera una hora desde la última consulta.

Los cálculos son locales. Los proveedores reciben consultas de identificadores, sin notas ni historial de sesiones. SQLite conserva las preferencias y fichas. Las imágenes se almacenan en discover-art dentro del perfil. Sin conexión se pueden consultar los datos ya cargados. En modo local o con partida activa se evitan nuevos lotes. La cola espacia solicitudes de datos 300 ms, comparte cargas simultáneas y pausa el proveedor ante un 429.

## Archivos y comprobación

Nuevos módulos affinity.cjs, discover.cjs, discover.js, discover.css y test-discover.cjs. Los iconos assets/shop0 a shop7 son favicons identificativos de Steam, Epic, GOG, Humble, Fanatical, Green Man Gaming, Instant Gaming y Eneba respectivamente. Epic y Green Man Gaming se obtuvieron mediante el servicio de favicons de Google. Las marcas corresponden a sus titulares.

Integración en main.cjs, catalog.cjs, store.cjs, src/ipc.cts, ui.js, index.html, smoke.js, package.json y package-lock.json. No se añadieron dependencias. Se crea una copia verificada de bibliotecas existentes de versión 1 antes de añadir la tabla discovery.

Pruebas del 23 de diciembre de 2026 con perfil aislado. Compilación, typecheck, 47 pruebas Node, recorrido general, movimiento, catálogo, aventuras, música, vitrinas y clips correctos. Savepoint.cmd --prueba --descubrir consulta Steam en vivo, excluye biblioteca, guarda un deseo, abre ofertas, busca similares, aparta, recupera y añade un juego. Las respuestas de IGDB e IsThereAnyDeal se simularon en pruebas por falta de claves. No se comprobó una compra ni se abrió una cuenta.

El ejecutable empaquetado terminó con salida 0 en --prueba y --prueba --descubrir. Evidencias en dist/Revision-0.14.0. Instalador x64 sin firma, SHA-256 1BA2F6A08E5D193B42A9234DC0E399810DF1C75BF2C625E37FD152EA56D799E5.