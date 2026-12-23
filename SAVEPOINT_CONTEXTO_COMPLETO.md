# Savepoint · Conversación de producto y guía para continuar en Codex

**Nombre provisional.** Documento de continuidad del proyecto, 22 de diciembre de 2026. Reúne por temas la conversación sobre la aplicación, las propuestas originales y las correcciones posteriores. Sustituye al resumen CONTEXTO.md si ambos están presentes. Es una reconstrucción detallada, no una transcripción literal. Los ejemplos de horas, fechas, finales, logros, compras, rankings y preferencias sirven para diseñar la experiencia. No los añadas al perfil real del usuario.

## 1. Para Codex, antes de tocar nada

Habla en español de España, de tú, de forma cercana y con explicaciones para alguien que estudia 2.º de DAW. Quiere participar en las decisiones y que le ayudes con el desarrollo. Vamos por partes. La intención actual es **continuar la conversación y revisar el entorno antes de diseñar o programar**. En la primera revisión puedes consultar archivos y versiones sin hacer cambios. No crees el proyecto, instales paquetes ni modifiques archivos hasta que el usuario quiera avanzar. No repitas la revisión si ya se ha hecho y tienes resultados actuales.

Si solo dispones de este archivo, empieza devolviendo una explicación breve del propósito de la app, las prioridades que ha marcado el usuario y el estado del entorno que puedas comprobar. Explica qué queda por verificar. No le pidas que vuelva a describirte el producto. Las peticiones posteriores del usuario pueden cambiar esta hoja de ruta.

## 2. Cómo ha evolucionado la conversación

1. **Primera petición.** Quería ideas, sin empezar a construir. Le encanta jugar en PC, especialmente a RPG, completar juegos al 100 % y sacar logros. Últimamente le cuesta ilusionarse y acaba sin jugar. Imagina una biblioteca parecida a Steam que apetezca cuidar desde el día en que compra un juego. Quiere horas reales, logros, fichas personales, favoritos adaptados a cada juego, tier lists, capturas espontáneas y varias partidas dentro de un mismo título.
2. **Primera propuesta.** Se habló de diario de vida como jugador, álbum, museo de trofeos, estadísticas, recomendaciones, fichas, retos y recuerdos. Gustó especialmente que la biblioteca contase qué vivió en cada aventura.
3. **Aportaciones del usuario.** Añadió la relación causal entre juegos, con Persona 3 y Persona 5 como ejemplo. Insistió en los personajes, la música reproducible dentro de la aplicación, las capturas, el seguimiento en segundo plano y una marca propia para el equivalente al platino. Imaginó vitrinas distintas para Cyberpunk y Diablo IV que den protagonismo a lo que más le costó.
4. **Viabilidad.** Quería saber si Codex podría desarrollar algo tan grande. La propuesta fue trabajar por módulos, mantener documentación y probar las integraciones con juegos reales en Windows. Se exploraron distintas tecnologías y métodos de detección de logros.
5. **Recorte explícito.** El usuario observó que pocos juegos muestran el logro en pantalla de forma aprovechable. Aceptó limitar la sincronización automática a Steam. Los demás juegos siguen teniendo cabida aunque la aplicación no pueda reconocer sus logros.
6. **Momento actual.** Antes del diseño pidió saber qué instalar. Cree que quizá ya tiene Electron. Quiere continuar hablando en Codex desde Visual Studio Code. Todavía no ha compartido las versiones instaladas ni se ha confirmado que exista código. El primer resumen le pareció insuficiente y ha pedido conservar cada idea.

## 3. Qué tiene prioridad y qué sigue abierto

| Estado | Alcance |
|---|---|
| Pedido expresamente | Aplicación instalable en Windows, funcionamiento en segundo plano, biblioteca independiente de la tienda, tiempo de juego, partidas separadas, capturas, favoritos, ranking y recuerdos. |
| Decisión más reciente | Solo Steam para logros automáticos por ahora. Mensaje de disponibilidad para otros juegos. |
| Ideas especialmente valoradas | Cronología de influencias, galería de personajes, reproductor y playlists, premio propio por el 100 % y vitrinas temáticas. |
| Propuesta técnica de partida | Electron, React, TypeScript, SQLite. No se ha instalado ni validado nada a partir de este documento. |
| Pendiente de elegir | Nombre, logotipo, apariencia, definición exacta del 100 %, nombre del trofeo, orden de entregas y reglas de actividad. |
| Para estudiar más adelante | Reconocimiento visual, detección de acontecimientos narrativos, IA local, clips, montajes, integraciones extra, sincronización entre equipos y funciones sociales. |

**Criterio para decidir entre ideas.** La app debería ayudarle a querer volver a jugar. Evitar castigos, rachas obligatorias y avisos que conviertan la biblioteca en una lista de deudas. Que se pueda ocultar el progreso y disfrutar una aventura sin pensar en completarla. Registrar recuerdos automáticamente debe ahorrar trabajo. Escribir un diario siempre será opcional.

## 4. La experiencia que queremos conseguir

Cyberpunk 2077 es su juego favorito. Ha dedicado mucho tiempo a Warframe, Minecraft y Baldur’s Gate. Le gustan los RPG, las decisiones, la progresión, explorar mundos y el completismo. También juega fuera de Steam. Ejemplos citados para contemplar la variedad de bibliotecas son Epic, Genshin Impact y un indie con ejecutable propio. No se ha importado su biblioteca ni conocemos sus estadísticas reales.

Imagina abrir la app y encontrar una panorámica de la última partida de Persona 3, una canción que eligió, una foto antigua de Night City, el último trofeo especial y una aventura pendiente. Al pulsar una foto puede llegar a la partida, a la nota de ese día y al personaje que creó. Si hoy no quiere elegir juego, puede recorrer sus recuerdos. Dentro de diez años debería poder reconstruir su primera aventura aunque haya jugado otras tres veces.

## 5. Biblioteca, colecciones y fichas

**Al comprar un juego.** Añadirlo por búsqueda o manualmente, elegir portada, indicar la tienda, anotar fecha y precio si apetece, cambiar su estado y vincular el ejecutable cuando esté instalado. Debe ser posible guardar un juego de infancia que ya no esté instalado. Se propuso incorporar portadas y metadatos de IGDB o RAWG, pendiente de revisar acceso y condiciones.

**Estados propuestos.** Pendiente de comprar, pendiente de jugar, jugando, en pausa, historia completada, completado al 100 %, abandonado y rejugando. Conviene conservar los hitos ya obtenidos al empezar otra partida. Una persona puede tener el 100 % y estar rejugando a la vez.

**Colecciones libres.** Juegos que me han cambiado la vida, RPG favoritos, juegos de mi infancia, quiero volver a jugarlos, pendientes de platinar, me hicieron llorar y ojalá pudiera jugarlos otra vez por primera vez. El usuario puede crear las suyas y elegir sus portadas.

**Ejemplo de ficha imaginaria de Cyberpunk 2077**

| Campo | Ejemplo de presentación |
|---|---|
| Tiempo jugado | 347 h 32 min |
| Logros | 57/57, cifra ilustrativa |
| Partidas y sesiones | 3 partidas a lo largo de 124 sesiones |
| Primera y última vez | 15/01/2022 y 18/12/2026 |
| Recuerdos | 186 capturas |
| Valoración y puesto | 9,8/10 · número 1 del ranking |
| Progreso | Completado al 100 % |

La ficha también muestra lo que significó el juego. Plantillas según título o género, con categorías propias, imágenes y comentarios.

| Juego | Ejemplos de campos |
|---|---|
| Cyberpunk 2077 | Personaje, romance, amistad, arma, barrio, canción, expansión, misión y momento favorito. Se imaginaron Johnny Silverhand, Panam, Jackie, Malorian Arms 3516, Japantown, I Really Want to Stay at Your House, Phantom Liberty, The Killing Moon y el asalto a la torre Arasaka. |
| Baldur’s Gate 3 | Compañero, clase, raza, hechizo, jefe y decisión favorita. |
| Minecraft | Mundo, semilla, construcción, bioma y mascota. |
| Warframe | Warframe, arma principal, compañero y build. |

Poder escoger entre opciones preparadas cuando existan y añadir otras manualmente. El modo sin spoilers debería ocultar nombres o ilustraciones que revelen contenido futuro.

## 6. Una partida no equivale a una sesión

- **Juego**. La obra que aparece en la biblioteca, con su ficha general.
- **Partida o aventura**. Un recorrido concreto, personaje, mundo o campaña. Puede durar meses y tener su propio final.
- **Sesión**. El intervalo en que se juega un día. Muchas sesiones pertenecen a la misma partida.
- **Recuerdo**. Una captura, nota, canción o acontecimiento que se puede asociar al juego, la partida y el momento.
- **Logro**. Conservar su origen y alcance. Un logro de cuenta de Steam no demuestra que se haya obtenido de nuevo en cada partida.

Ejemplo de cómo comparar tres aventuras sin sobrescribir las anteriores.

| Campo | Mi primera V | Mercenario | Netrunner |
|---|---|---|---|
| Origen | Nómada | Callejero | Corporativo |
| Horas aproximadas | 98 | 143 | 106 |
| Dificultad | Normal | Difícil | Muy difícil |
| Build | Katana | Pistolas | Hackeo |
| Romance | Panam | Judy | Ninguno |
| Estado | Terminada | Terminada | Terminada |

Cada aventura podría tener álbum, decisiones, equipamiento, build, diario, estadísticas, final, valoración y copia de guardado cuando el juego lo permita. Comparar dos partidas, ver qué cambió y contrastar la primera foto del personaje con la última. Una cuestión a resolver es cómo seleccionar la aventura activa sin preguntar cada vez. Propuesta para probar más adelante: recordar la última y dejar reasignar una sesión si el usuario cambió de personaje.

## 7. Tiempo real y aplicación en segundo plano

Aplicación de Windows con instalador, ejecutable, icono junto al reloj, arranque opcional al encender el PC, notificaciones configurables, funcionamiento local sin conexión, copias de seguridad y posible sistema de actualizaciones. Minimizar el consumo durante juegos exigentes.

**Flujo deseado.** Vincular el ejecutable sin depender de un lanzador, detectar cuándo arranca, registrar la sesión y cerrarla al salir. Algunos nombres utilizados como ejemplo fueron Cyberpunk2077.exe, GenshinImpact.exe, bg3.exe, Warframe.x64.exe y Diablo IV.exe. Comprobar la instalación concreta. Un lanzador abierto por sí solo no debería acumular horas de juego.

**Ejemplo de tiempo.** De 16:00 a 20:00 transcurren 4 h. Si 35 minutos en segundo plano y otros 25 minutos de inactividad no se solapan, quedan 3 h activas estimadas. Mostrar duración abierta y actividad estimada por separado. Permitir correcciones y configurar qué se descuenta. Evitar descontar dos veces el mismo minuto o considerar ausente al usuario durante una cinemática o mientras usa el mando.

Para las horas anteriores a instalar la app, admitir una cifra inicial manual o importada cuando sea posible. Evitar sumar dos veces las horas de Steam y las registradas localmente. El seguimiento local por sí solo no reconstruye sesiones pasadas.

## 8. Logros y notificaciones

**Decisión vigente.** El ideal original era un aviso propio como el de Steam al desbloquear algo en cualquier juego. El alcance se redujo a sincronización automática con Steam. No construir OCR, análisis de memoria o lectores de guardados para resolver esta primera etapa.

- En Steam, estudiar la consulta de logros del usuario y el catálogo del juego, con los permisos pertinentes. Recuperar nombre, descripción, icono, estado, fecha y rareza donde haya datos. Referencia inicial: https://partner.steamgames.com/doc/webapi/ISteamUserStats
- Distinguir la primera importación de nuevos desbloqueos. No lanzar decenas de avisos por logros antiguos. Evitar duplicados al repetir una consulta. Un aviso por sincronización puede llegar con retraso.
- Si falta acceso o conexión, conservar lo conocido e indicar que no se ha podido actualizar. Distinguirlo de que el juego carezca de logros o el jugador tenga cero conseguidos.
- Fuera de Steam, ejemplo de mensaje: «Seguimiento automático de logros no disponible para este juego». Mantener horas, partidas, capturas, música y favoritos. Proponer un registro manual opcional claramente identificado.
- Si el usuario lo quiere, añadir sonido, notificación propia y recuerdo al detectar un desbloqueo. No presentar una captura tardía como prueba del instante exacto.

**Alternativas exploradas y aplazadas.** Lectura de notificaciones visibles por OCR y comparación con un catálogo local. Complementos específicos que lean archivos de progreso permitidos para misiones, jefes o coleccionables. No todas las notificaciones aparecen en las capturas y cada formato requiere pruebas. No interferir con el juego ni con sistemas antitrampas.

**Retos personales independientes.** Cyberpunk solo con katanas, Baldur’s Gate 3 sin determinados poderes, todos los finales de un RPG o completar un juego sin morir. En Minecraft se propusieron El arquitecto (primera gran base), Superviviente (100 días en Hardcore), El coleccionista (todos los discos) y El conquistador (derrotar al dragón). El usuario podría marcarlos manualmente. Mantenerlos separados de los logros oficiales.

## 9. Trofeo propio y sala de trofeos

El usuario quiere poder decir «Me he sacado el ___ de Persona 3» o «Me quedan dos logros para el ___ de Diablo IV». **Eclipse** fue la propuesta favorita del asistente, pendiente de decisión. Otras candidatas fueron Crown, Ascension, Legacy, Eternity, Apex, Nexus, Ember, Singularity y Relic.

Se exploraron dos escalas. Conservar ambas como propuestas para debatir, sin mezclarlas.

| Escala | Reglas propuestas |
|---|---|
| Primera | Bronce al terminar la historia, plata al 75 %, oro al 90 %, platino con todos los logros y maestro al completar también los retos personales. |
| Con identidad propia | Bronce al 25 %, plata al 50 %, oro al 75 %, diamante al 90 %, Eclipse al 100 % y Eclipse eterno con expansiones y desafíos adicionales. |

Propuesta importante: conservar el reconocimiento obtenido aunque salga un DLC. Para ello habría que saber qué conjunto de logros se completó y cuándo. No asumir que todas las fuentes separan juego base y DLC. Acordar cómo se reconocerá un 100 % manual y si los retos personales influyen en algún premio.

**Museo global.** Exponer los trofeos y logros que el jugador quiera destacar. Separar rareza estadística de dificultad personal. Mostrar el que más le costó, el más raro, juegos más lentos y rápidos de completar, porcentaje medio, logros pendientes y títulos que están cerca del 100 %. Poder añadir un comentario sobre por qué un logro fue especial.

**Vitrina individual.** Abrir un juego debe cambiar el ambiente. Trofeo central, estadísticas, objetos y recuerdos propios. Estas son direcciones visuales propuestas, sin diseño cerrado.

| Juego | Ambientación imaginada |
|---|---|
| Cyberpunk 2077 | Neones, lluvia en los cristales, interferencias, trofeo holográfico, armas favoritas, fotos de las distintas versiones de V, música escogida y estadísticas con estética tecnológica. |
| Diablo IV | Sala oscura de piedra, velas, brasas, pedestal, trofeo de aspecto demoníaco, iluminación roja, clases jugadas y reliquias de jefes derrotados. |
| Persona 3 | Noche, luna llena, partículas azules, reloj en movimiento, cartas de personajes, vínculos sociales y música elegida. |
| Baldur’s Gate 3 | Biblioteca medieval, pergaminos, libros, dados de veinte caras, personajes sobre pedestales, mapa y objetos mágicos. |

A futuro, crear un editor reutilizable para cambiar fondo, colores, luces, partículas, objetos, música y distribución sin programar cada vitrina desde cero. Prever una opción ligera cuando haya un juego abierto.

## 10. Capturas y recuerdos

Una prioridad emocional del usuario es encontrar una foto que nunca se habría acordado de hacer. Al abrirla meses después, debería saber en qué aventura estaba, qué día era y cuántas horas llevaba.

| Modo que se propuso | Comportamiento |
|---|---|
| Aleatorio | Elegir momentos impredecibles dentro de un intervalo configurable. |
| Cronológico | Una imagen cada 15, 30 o 60 minutos, por ejemplo. |
| Manual | Atajo configurable para guardar el instante que elija. |
| Hito | Al iniciar una nueva aventura conocida o detectar un logro compatible. |
| Recuerdo en vídeo | Conservar los últimos 30 segundos bajo petición si se activa un búfer previo. Requiere evaluar consumo. |
| Cinemático | Investigar la identificación de escenas narrativas. No prometer detección universal. |
| Inteligente | Filtrar repeticiones e intentar elegir imágenes distintas y relevantes, preferiblemente en local. |

**Privacidad y almacenamiento.** Capturar únicamente la ventana del juego elegido, pausar al cambiar de aplicación y permitir desactivar las capturas por juego. Si no se puede aislar la ventana, evitar guardar el escritorio por accidente. Elegir disco y carpeta porque preocupa llenar C, comprimir, limitar espacio, descartar pantallas negras e imágenes casi idénticas y proteger favoritos. Acordar qué hacer al llegar al límite. Probar compatibilidad y rendimiento en Windows. Referencia inicial: https://learn.microsoft.com/en-us/windows/uwp/audio-video-camera/screen-capture

**Álbum y calendario.** Organizar por juego, partida, sesión y fecha. Combinar capturas con notas, logros y acontecimientos etiquetados. Una fecha no identifica por sí sola una misión de historia. Registrar acontecimientos manualmente si no hay integración.

**Ejemplo de cronología narrativa ficticia.** 15/01/2022, llegada a Night City. 17/01, encuentro con Johnny. 23/01, primera gran cadena secundaria. 12/02, fin de la primera partida. 28/09/2023, comienzo de Phantom Liberty. 16/10, todos los logros.

**Tal día como hoy.** Una foto antigua con el texto «Hace tres años recorrías Night City en tu primera partida. Llevabas 32 horas de aventura». Al abrirla se puede recorrer aquel día. Otra idea fue una cápsula del tiempo que el jugador programa para dentro de uno o varios años.

## 11. Diario y regreso a una aventura

Al cerrar el juego, mostrar opcionalmente una tarjeta «Sesión finalizada · 2 h 34 min». Dejar valorar cómo se lo pasó con cinco expresiones, elegir varias actividades (historia, exploración, logros, amigos, mejora de personaje o secundarias) y escribir una nota para la próxima sesión. Se puede cerrar sin rellenar nada.

Ejemplo de nota: «Tengo que volver al campamento, hablar con los compañeros y terminar la misión que dejé pendiente en la ciudad».

**Anteriormente en tu partida…** Al regresar dos meses después, reunir la última nota, imágenes recientes, objetivos pendientes, personaje y decisiones de esa partida. Una primera versión podría mostrar los registros tal cual. Un resumen con IA sería posterior y tendría que evitar inventar progreso, revelar contenido futuro o mezclar aventuras.

## 12. Mi vida jugando y árbol de influencias

Son dos maneras complementarias de navegar.

1. **Mi vida jugando** recorre desde los primeros juegos de infancia hasta hoy, con capturas, personajes, amigos, notas, hitos y música. Admitir recuerdos antiguos introducidos a mano y fechas aproximadas.
2. **El árbol de mi historia** responde a «¿Cómo acabé jugando a esto?». El usuario dio el ejemplo de que jugar a Persona 3 le llevó a Persona 5. Registrar la relación intencionalmente. Que dos juegos sean consecutivos en el calendario no implica que uno motivara el otro.

Ramas ilustrativas que se imaginaron, sin afirmar que el usuario haya jugado a todos esos títulos:

- Persona 3 Reload → Persona 5 Royal → Persona 4 Golden.
- Persona 3 Reload → Metaphor ReFantazio → Shin Megami Tensei V.
- Las dos ramas podrían acabar en un recuerdo común «Mi pasión por los JRPG».
- Cyberpunk 2077 → The Witcher 3 → Baldur’s Gate 3. Desde ahí se abren Divinity Original Sin 2 y Dragon Age Origins.
- Cyberpunk 2077 también podría conectar con Deus Ex.

Cada vínculo puede llevar motivo y comentario: amigo, género descubierto, continuación, otro título del mismo estudio, nostalgia, banda sonora o búsqueda de algo parecido tras terminar una aventura. Explorar qué juego abrió más caminos. Permitir varias influencias para un mismo título.

## 13. Soundtrack y música asociada a momentos

El usuario quiere poder escuchar música dentro de la aplicación. La referencia a Spotify describe la experiencia de reproducción. Empezar por archivos locales que el usuario pueda utilizar. Estudiar servicios musicales externos y letras solo cuando el acceso y sus condiciones lo permitan.

- Reproductor persistente en la parte inferior mientras se navega, favoritos, álbumes por juego, playlists personalizadas, historial y canciones más escuchadas.
- Playlists imaginadas: para estudiar, música de jefes, canciones que me han destrozado emocionalmente, mis aventuras en Night City, para caminar de noche, bandas sonoras de mi infancia y mis cien canciones favoritas.
- Asociar una canción a un juego, partida o recuerdo. Al reproducirla, poder ver fotos, fechas y anotaciones de aquella etapa. Permitir música opcional en fichas y vitrinas.

## 14. Personajes, tier lists y rankings

**Álbum de personajes.** Fichas tipo carta con imagen, juego, valoración y recuerdos. Clasificar protagonistas, antagonistas, compañeros, romances, secundarios, jefes y personajes creados por el jugador. Formar equipos imaginarios entre juegos. El ejemplo era V como líder, Johnny Silverhand como compañero, Gale como mago, Kratos como guerrero, Astarion como pícaro y Shadowheart como apoyo.

**Tier list.** Arrastrar las portadas entre filas y ordenar dentro de cada una. Se imaginaron S+ obras maestras, S increíbles, A muy buenos, B buenos, C normalitos, D decepcionantes y F me arrepiento. Ejemplo de demostración: Cyberpunk y Baldur’s Gate 3 en S+, Red Dead Redemption 2 y God of War en S, Persona 3 y Final Fantasy VII Remake en A, Far Cry 3 en B. No atribuir esas notas al usuario.

**Clasificaciones independientes.** Historia, protagonista, villano, música, mundo abierto, combate, dirección artística, final, relación calidad-precio, juego del año y top 10 de tu vida. Posibilidad de celebrar unos premios personales al acabar el año.

**Duelos.** Presentar dos opciones, por ejemplo Cyberpunk frente a Baldur’s Gate 3. Con las elecciones sucesivas proponer un ranking. Extenderlo a personajes, canciones y bandas sonoras. Mantener la posibilidad de ordenar a mano.

## 15. Estadísticas, gustos y recomendaciones

**Resumen semanal, mensual, anual e histórico.** Horas, títulos distintos, terminados y al 100 %, logros, género favorito, día más activo, sesión más larga, juego más jugado y mes más activo. Ejemplo ficticio de resumen anual: 1.247 horas, 38 juegos, 17 terminados, 8 al 100 %, 648 logros, RPG, sábado, sesión máxima de 9 h 24 min, Warframe y agosto.

Calendario de actividad tipo GitHub, evolución de horas y gustos, distribución por género y saga, tiempo solo o acompañado cuando se conozca, gasto y coste por hora. Conservar fecha, tienda y precio en el diario de compras. Mostrar un resumen anual animado con imágenes, hitos y GOTY personal.

**ADN como jugador.** Explorar afinidad por narrativa, exploración, personalización, completismo, decisiones, construcción, competitividad y multijugador. Las primeras cifras de ejemplo eran 98, 94, 92, 97, 96, 81, 32 y 54 % respectivamente. No son mediciones. La libertad para construir un personaje y progresar de forma propia es una hipótesis que se podría contrastar con sus valoraciones.

**¿Qué te apetece vivir hoy?** Filtrar por tiempo y ánimo. Opciones propuestas: desconectar, una historia que me marque, un reto, explorar un mundo abierto, conseguir logros, construir, sumergirme en un RPG, sorprenderme o solo tengo media hora. Priorizar su biblioteca y explicar por qué encaja un juego. Incluir una ruleta con filtros.

Ejemplos de mensajes si los datos los respaldan: «Dejaste una segunda partida de Baldur’s Gate 3 hace 183 días. Querías tomar decisiones moralmente cuestionables» o «Tienes tres juegos a menos de cinco logros del 100 %». Permitir desactivar estas sugerencias. Más adelante, recomendar compras basándose en gustos y lista de deseos.

## 16. Documental de una aventura

Al terminar, un botón «Generar mi aventura» podría montar la primera captura, el personaje inicial, la evolución del equipo, recuerdos favoritos, logros, estadísticas, la última foto y la valoración, con música elegida. Permitir revisar la selección y estudiar exportación de vídeo. Una tarjeta final de ejemplo diría «Cyberpunk 2077 · 347 horas · 3 vidas diferentes · 57 logros · 186 recuerdos». Distinguir si el montaje abarca una partida concreta o todo el juego.

## 17. Otras ideas que conviene conservar

| Idea | Para qué sirve |
|---|---|
| Cementerio de juegos | Anotar por qué se abandonó un título y qué haría apetecible volver. |
| Mi infancia | Conservar primeros juegos aunque no existan datos digitales. |
| Árbol de sagas | Ver entregas jugadas y pendientes, independientemente del árbol personal de influencias. |
| Registro de mods | Saber qué modificaciones utilizaba cada partida. |
| Museo de builds | Conservar configuraciones, armas y equipamiento para recuperarlos o compararlos. |
| Lista de deseos | Registrar precio objetivo de futuras compras. |
| Compañeros de aventuras | Recordar con quién se jugó y qué se vivió juntos. |
| Guardados y copias | Estudiar copias de partidas compatibles por separado de las copias de la biblioteca y recuerdos. |
| Modo sin spoilers | Ocultar logros secretos, imágenes y contenido aún no descubierto. |
| Modo sin porcentajes | Dejar de ver objetivos y cifras durante una temporada sin perder datos. |

## 18. Identidad y diseño por decidir

Referencias de experiencia: biblioteca de Steam, pantalla de juego de PlayStation 5, estadísticas y reproductor de Spotify, diario de Letterboxd y recuerdos de Google Fotos. Se imaginó una interfaz oscura, visual y personalizable. Al entrar en cada ficha cambiarían la panorámica, los colores y opcionalmente la música. Las referencias sirven para comunicar la sensación buscada. Todavía no hay una maqueta aprobada.

Menú lateral inicial propuesto: Inicio, Biblioteca, Mis partidas, Sala de trofeos, Recuerdos, Diario, Rankings, Estadísticas, Mi perfil, ¿A qué juego?, Lista de deseos y Configuración. Después se añadieron las ideas de Soundtrack, personajes y árbol. Se puede explorar cómo agruparlas para que el menú sea manejable. Cuando llegue el diseño se propuso comparar primero el inicio, la biblioteca, la ficha de Cyberpunk, la sala de trofeos y el reproductor.

Nombres que se barajaron y su intención:

- **Savepoint**, punto de guardado de tu vida jugando, y **AfterQuest**, lo que queda después de la aventura. Fueron los dos preferidos del asistente.
- Game Capsule, cápsula del tiempo. Respawn, recuperar la ilusión. GameVault, cámara de experiencias. Last Save, última partida guardada.
- Memoria, recuerdos como jugador. Playlogue, diario de aventuras. Checkpoint, momentos importantes. Echoes, ecos de los juegos. SaveSoul, parte emocional. New Game+, volver a empezar con ilusión.

No se ha comprobado disponibilidad de nombres. Siguen abiertos nombre, logotipo, tipografías, paleta y marca de los trofeos.

## 19. Entorno y decisiones técnicas

Se propuso inicialmente Electron con HTML, CSS, JavaScript, Node.js y SQLite. Más tarde se consideró Tauri 2 con Rust, React y TypeScript por el interés en el consumo en segundo plano. La última recomendación de partida volvió a **Electron con React, TypeScript y SQLite** por familiaridad con desarrollo web. Vite se mencionó como herramienta de desarrollo. No hace falta instalar ambos entornos. Medir rendimiento antes de sacar conclusiones.

**Revisión inicial de solo lectura** desde la carpeta abierta en VS Code, en Windows, si se dispone de terminal local. Revisar también si hay un package.json y qué dependencias declara. Comandos sugeridos en la conversación:

```powershell
node -v
npm -v
git --version
npm list -g electron
```

Si Electron no aparece globalmente, es normal. Se planteó instalarlo como dependencia de desarrollo del proyecto llegado el momento. Si falta Node, proponer la versión LTS compatible. Herramientas previstas: VS Code, Codex de OpenAI, Node con npm y Git. DB Browser for SQLite es opcional, igual que ESLint, Prettier, Error Lens y Material Icon Theme. No se necesitan XAMPP, Apache, PHP ni MySQL para la propuesta. Ruta sugerida solo si existe ese disco y el usuario la elige: D:\Proyectos\Savepoint.

No asumir que el terminal abierto es el PC del usuario. Si se está en un entorno remoto, distinguir sus versiones de las de Windows. Las pruebas reales de procesos, foco, mando, captura, instalador y Steam necesitan un entorno compatible. No incluir claves de API en el repositorio ni pedirlas para la revisión inicial.

## 20. Plan por etapas para debatir después de la revisión

Se hablaron dos órdenes. El primero ponía fichas y valoraciones en 1.0, horas en 1.1, partidas y diario en 1.2, logros en 1.3, rankings en 1.4, capturas en 1.5, estadísticas en 2.0, recomendaciones en 2.5 y sincronización opcional en 3.0. Al hablar de escritorio se propuso adelantar la detección de juegos. No hay fechas ni versiones comprometidas.

| Etapa propuesta | Qué demostrar |
|---|---|
| 0. Entorno, luego identidad | Saber qué falta en Windows. Después elegir nombre y dirección visual con el usuario. |
| 1. Biblioteca y seguimiento | Añadir un juego manualmente, vincularlo, detectar una sesión y conservarla tras reiniciar. |
| 2. Experiencia personal | Partidas, diario, personajes, favoritos, ranking, tier lists y vínculos cronológicos. |
| 3. Completismo | Integración de Steam, logros manuales, retos, trofeo propio y vitrinas. |
| 4. Recuerdos | Capturas, álbum, música, calendario, resúmenes y montaje. Dado el entusiasmo por las fotos, valorar una prueba de captura antes de completar las vitrinas. |
| 5. Funciones avanzadas | Recomendaciones, IA opcional, reconocimiento visual, complementos, sincronización y funciones sociales opcionales. |

**Prueba mínima propuesta para cuando se autorice programar.** Añadir un ejecutable que no dependa de Steam. Abrirlo, minimizar la biblioteca, jugar, cerrar el juego y comprobar que se guardó una sola sesión con duración razonable. Cerrar y abrir la biblioteca y verificar que siguen el juego y las horas. La ausencia de logros automáticos no debería bloquear nada. Más adelante, repetir con dos partidas y comprobar que asignar una sesión a otra aventura no duplica las horas.

## 21. Continuidad entre conversaciones

Se propuso mantener en el futuro AGENTS.md con pautas para trabajar en el proyecto, ROADMAP.md con decisiones y funcionalidades pendientes y PROGRESO.md con lo realizado, pruebas, problemas y próximo paso. Es una idea para cuando empecemos a trabajar con archivos del proyecto. No se presupone que existan.

Al cambiar una decisión, registrar la nueva y su motivo. Distinguir siempre lo imaginado, lo implementado y lo comprobado en Windows. El contexto actual acaba aquí. El siguiente paso es hablar con el usuario y revisar el entorno, sin empezar el diseño ni la programación por iniciativa propia.
