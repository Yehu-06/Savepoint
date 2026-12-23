
# Qué debería contar para Eclipse

Estudio de Savepoint 0.22.1 · 23 de diciembre de 2026

**Recomendación.** Separar los retos que demuestran dominio del juego de los recuerdos personales. Guardar una nota puede ser emocionante y útil, pero completar el diario por sí solo no demuestra que se haya dominado un juego. Si todavía faltan pruebas fiables para crear un catálogo, dejarlo como borrador y explicar qué falta.

## Cómo funciona hoy

1. steam.cjs obtiene los desbloqueos del jugador y consulta el esquema y los porcentajes de Steam cuando toca actualizar. Los métodos tienen funciones distintas según la [documentación de Steamworks](https://partner.steamgames.com/doc/webapi/ISteamUserStats). Un catálogo de jugador vacío, una cuenta privada y una consulta fallida requieren tratamientos diferentes.
2. providers.cjs busca por AppID o coincidencia única de título. Contrasta el nombre y usa hasta 20 000 caracteres de descripción de Steam en español. Si falla, usa la ficha local. No consulta guías ni comprueba en qué modo está jugando la persona.
3. src/medals.cts contiene siete rutas específicas por título. Project Zomboid devuelve 14 objetivos propios. Minecraft admite eventos y cinco juegos tienen cinco objetivos de guía cada uno. Estos seis últimos mezclan retos y tareas del diario. Para el resto hay 17 patrones de texto y metas de reserva. No hay un modelo de IA en esta ruta.
4. ledger.cjs conserva una colección por juego. Las metas locales sin completar se confirman a mano salvo detectores de diario y los avances Java vinculados. Las categorías proceden de una suma de ocho factores. No son rarezas observadas. Si existen logros de Steam, el catálogo oficial prevalece. El cierre local comprueba todos los objetivos restantes, incluso después de borrar uno.
5. El guardado protege el progreso existente, pero la mayoría de los catálogos no reciben mejoras posteriores. Actualizar Knox es una excepción. Cinco guías usan códigos por posición. Reordenar una lista en una actualización futura podría asociar un logro antiguo con otra meta si se reutilizaran esos códigos.

## Ensayo reproducible

Tras compilar, ejecutar `node scripts/goal-study.cjs` para los controles y añadir `--steam` para los doce ejemplos públicos. No se envían datos de la biblioteca. El ensayo llama directamente al generador con título y texto. No mide ni presupone que los juegos carezcan de logros oficiales. Tampoco mide gustos de usuarios. Las descripciones cambian y la muestra es pequeña, intencional y ajena al perfil real.

| Resultado local con la descripción de Steam | Juegos |
|---|---|
| Solo las tres tareas genéricas | Stardew Valley, Euro Truck Simulator 2, Factorio, RimWorld, Terraria, Team Fortress 2, Counter-Strike 2, Valheim y American Truck Simulator |
| Un objetivo de mecánica y tres tareas genéricas | Portal y Space Engineers |
| Catorce objetivos manuales de guía | Project Zomboid |

Sobre 49 tareas, 33 procedían de las tres plantillas de diario y cierre. De las otras 16, 14 pertenecían al único caso con guía. De las 11 fichas sin guía, solo dos activaron una regla. Que el texto coincida con una regla no demuestra que el resultado sea viable.

### Pruebas que explican los fallos

| Entrada controlada | Resultado actual | Tratamiento propuesto |
|---|---|---|
| «No hay jefes finales ni misiones secundarias» | Crea ambas metas | Rechazar negaciones y afirmaciones ambiguas antes de proponer una mecánica |
| «Mundo abierto y coleccionables» y la misma frase añadiendo puzles | Pasa de cinco tareas a tres al cruzar el umbral | Mantener el diario separado y valorar cada reto por sus pruebas |
| Grand Theft Auto V frente a Grand Theft Auto V Enhanced sin texto | Nueve tareas frente a tres | Resolver identidad, plataforma, edición y modo antes de heredar una guía |
| Minecraft con edición Bedrock | Conserva los códigos Java | Ofrecer archivos de avances solo para la edición y formato compatibles |
| Project Zomboid con helicóptero desactivado | Mantiene el reto del helicóptero | Preguntar por eventos opcionales o dejarlos fuera del porcentaje |
| Ficha vacía sin guía | Tres tareas personales pueden cerrar Eclipse | Dejar el catálogo pendiente y permitir metas personales aparte |

## Diseño recomendado

**Identidad y fuentes.** Resolver una clave estable por plataforma, juego, edición y versión. Distinguir catálogo oficial disponible, ausencia confirmada, consulta pendiente y error. En los dos últimos estados reintentar sin declarar que el juego carece de logros. Una ficha comercial sirve para descubrir posibles mecánicas. Para cantidades, eventos y requisitos exigir una guía comprobada con versión y procedencia. La [descripción de Project Zomboid del estudio](https://projectzomboid.com/blog/the-game/) ilustra qué acciones son propias del juego, pero no garantiza la configuración de una partida concreta.

**Composición.** Cada candidato debe tener un código estable, acción, condición verificable, alcance por partida o perfil, requisito de modo, fuente, versión, posible spoiler, método de verificación y carácter obligatorio u opcional. Seleccionar variedad entre exploración, aprendizaje, dominio y retos de largo plazo. Detectar duplicados y retos que se excluyen entre sí. Evitar pedir un resultado aleatorio, disponer de un DLC o jugar en multijugador para completar el juego base. Si faltan hechos, mostrar menos candidatos.

**Caso de prueba de Knox.** Proponer «Siete amaneceres» por sobrevivir siete días con un mismo personaje. Mantener el helicóptero como extra hasta confirmar que está activado. Si la partida empezó después del cierre de las emisiones, dejar el programa de televisión como opcional. No equiparar siete días reales, horas de Steam ni sesiones abiertas con días sobrevividos dentro del juego. En ausencia de un registro fiable, la confirmación sigue siendo manual.

**Detección.** Una API oficial o un evento local documentado puede confirmar un objetivo concreto. Un archivo importado con autorización debe asociarse a juego, mundo, personaje y versión. Repetir el mismo evento no concede otro premio. Una captura o una nota puede sugerir un logro para revisar. Nunca interpretar una coincidencia de texto aislada como prueba automática. No leer memoria, modificar partidas ni inyectar componentes.

**IA opcional.** Primero probar un generador determinista con datos estructurados. Después comparar con un modelo que solo pueda reformular y combinar hechos identificados. Rechazar condiciones, nombres, cifras o modos sin respaldo. Medir ambas alternativas con los mismos casos y sin subir diarios ni capturas. No incorporaría un servicio de pago antes de medir la mejora.

**Progreso y actualización.** Antes de guardar, mostrar un borrador con los retos que cuentan para Eclipse y los extras. Congelar el conjunto aceptado y su versión. Al revisar una guía, mostrar altas, sustituciones y motivos. Conservar código, fecha, evidencia, edición manual, favoritos y primer Eclipse. Las cartas y recuerdos existentes se mantienen. Una edición del conjunto que cambie el porcentaje debe confirmarse y registrarse. No conceder Eclipse por eliminar el último requisito pendiente.

## Orden de trabajo propuesto

1. Introducir estados de Steam y un borrador sin escritura. Añadir los seis controles anteriores como pruebas de aceptación. Mantener intactos los catálogos previos.
2. Probar tres perfiles. Knox para modos y eventos, Minecraft para edición y detección, y un juego sin guía para comprobar que la aplicación sabe abstenerse. Comparar después con una muestra reservada que no haya servido para ajustar reglas.
3. Medir retos válidos entre los propuestos, cobertura por juego, duplicados, objetivos imposibles, requisitos sin fuente y falsas concesiones. Revisar a mano si cada reto se entiende y transmite algo propio del juego. Exigir cero concesiones automáticas falsas y cero pérdidas de progreso en los ensayos antes de migrar una biblioteca.
4. Solo entonces ampliar las guías y comparar la ayuda opcional de IA. Mantener visible qué se sabe, qué se estima y qué necesita confirmación.

Este estudio y su script no cambian los logros almacenados ni los criterios del generador en producción.

## Segunda medición · 0.23.0

Se repitió el mismo ensayo de doce fichas el 23 de diciembre. Once ofrecieron al menos tres propuestas locales. Counter-Strike 2 no produjo ninguna y no se creó un catálogo vacío. Se eliminaron las metas de relleno para catálogos nuevos. La batería se utilizó para orientar el desarrollo, por lo que estos resultados no estiman la cobertura de otros juegos ni certifican la calidad de cada objetivo.

- Guías específicas para Project Zomboid, Portal y Terraria en esta muestra. Las otras ocho propuestas proceden de reglas reutilizables para agricultura, mercancías, producción industrial, colonias, clases, exploración y naves.
- La descripción negativa produjo cero retos. GTA V Enhanced recibió la guía base. Bedrock no recibió detectores Java. En Knox se ofrecen 14 retos por defecto, con 5 desmarcados por depender de eventos o de la configuración.
- Las reglas bilingües son heurísticas. Pueden omitir información o inferir requisitos que no se cumplan. La revisión manual permite descartar objetivos antes de guardar. La creación automática queda restringida a las guías locales.
- Para evitar un cierre por eliminación, un objetivo pendiente no se puede retirar si es el último o si quedan tres en total. Sí se puede editar. El límite de tres es un criterio de producto revisable.
- Queda pendiente medir con una muestra independiente, estudiar más señales de verificación y extender la actualización de colecciones antiguas fuera de Knox.
