# Trabajo en Savepoint

Aplicación de escritorio personal para Windows x64. Conservar diseño, historias, música, progreso y datos del usuario. Leer ARCHITECTURE.md, PROGRESS.md y el apartado relevante de ROADMAP.md. El contexto histórico recoge propuestas, algunas ya sustituidas.

## 1. Desarrollo de funcionalidades universales

Savepoint debe gestionar cualquier videojuego existente o futuro. Cuando el usuario mencione un juego al pedir una funcionalidad, úsalo como ejemplo para entenderla y probarla. Solo desarrolla una característica exclusiva si el usuario lo pide expresamente.

Diseña todas las funcionalidades de manera genérica, reutilizable, dinámica y escalable. El flujo normal debe admitir juegos desconocidos sin cambios de código.

## 2. Evitar el hardcoding

- Evita condiciones por nombre de videojuego e identificadores de juegos incrustados en la lógica general.
- Evita componentes duplicados por título y soluciones que exijan modificar el código al añadir un juego.
- No uses datos simulados permanentes. Aísla los datos de prueba de la biblioteca y los servicios reales.
- Si una particularidad técnica exige una excepción, justifícala y aíslala en una configuración o un adaptador independiente. Mantén una vía general para los demás juegos.

## 3. Obtención dinámica de información

Cuando haga falta información específica de un juego, investiga cómo obtenerla automáticamente mediante fuentes disponibles y autorizadas. Valida la identidad del juego, la edición y la plataforma cuando sean relevantes. Implementa caché, actualización, validación y alternativas ante datos ausentes, incompletos o contradictorios.

Nunca inventes información para aparentar que una funcionalidad funciona. Distingue la ausencia confirmada de datos de una consulta fallida o pendiente.

## 4. Sistema universal de clasificación de logros

Revisa la implementación actual de Terraria y conviértela en un sistema aplicable a cualquier videojuego. Ejecuta la clasificación automáticamente al añadir un juego y al sincronizar nuevos logros.

Intenta asignar cada logro a uno de estos grupos y conserva el nombre del contenido o la versión cuando se conozca.

- Juego base.
- DLC.
- Expansiones.
- Actualizaciones de contenido.
- Eventos especiales.
- Logros sin clasificar.

Investiga qué fuentes permiten atribuir cada logro a su contenido. Si una fuente resulta insuficiente, busca alternativas compatibles o permite la clasificación manual. Si faltan pruebas, deja el logro sin clasificar. No deduzcas que pertenece al juego base solo porque no aparezca un DLC.

Registra la procedencia y el grado de confianza de cada clasificación. Conserva las correcciones manuales al actualizar la información. Mantén la clasificación separada del progreso de desbloqueo.

## 5. Aplicación transversal

Aplica estos criterios a todas las funcionalidades presentes y futuras de Savepoint, incluidas las siguientes.

- Logros y trofeos, Eclipse y Eclipse Plus.
- Vitrinas, animaciones de desbloqueo y personalización visual.
- Bibliotecas, detección de videojuegos, DLC y expansiones.
- Portadas y fondos, bandas sonoras, personajes y coleccionables.
- Estadísticas, clips y capturas, y cronología.

## 6. Pruebas obligatorias

Antes de dar por terminada una funcionalidad relacionada con videojuegos, comprueba su comportamiento con los siguientes casos siempre que sea posible.

- Terraria.
- Cyberpunk 2077.
- Elden Ring.
- Hollow Knight.
- Persona 5 Royal.
- Un videojuego sin DLC.
- Un videojuego sin logros.
- Un videojuego añadido manualmente.
- Un videojuego que nunca haya estado registrado en la aplicación. Comprueba el flujo desde su incorporación sin preparar una excepción para ese título.

Indica claramente qué pruebas realizaste, qué resultados obtuviste, cuáles quedan pendientes y por qué. Distingue las pruebas con datos de ensayo de las realizadas con servicios o juegos reales.

## 7. Auditoría del proyecto actual

Antes de continuar añadiendo funcionalidades, realiza una auditoría completa del código existente para localizar implementaciones que solo funcionen con videojuegos específicos.

Identifica cada caso, documenta su ubicación, explica la causa y señala qué sucede al incorporar un título desconocido. Distingue las referencias de prueba y las excepciones justificadas de las dependencias que limitan el funcionamiento general. Transforma las soluciones particulares en sistemas universales cuando corresponda.

Trabaja progresivamente. Conserva las funcionalidades existentes, la estética y los datos del usuario. Comprueba después de cada cambio que no haya regresiones y registra los resultados y las limitaciones pendientes.

## 8. Criterio fundamental de desarrollo

Antes de finalizar cualquier implementación, hazte esta pregunta.

**Si mañana el usuario añade 1.000 videojuegos nuevos que nunca hemos utilizado durante el desarrollo, ¿esta funcionalidad seguirá funcionando automáticamente sin modificar el código?**

Si la respuesta es negativa, revisa la arquitectura o explica qué limitaciones externas impiden conseguirlo.

## Ciclo local

- Node 24, npm, .NET Framework x64. Instalar con npm.cmd ci. Si falta el runtime de Electron ejecutar node node_modules/electron/install.js tras verificar la versión bloqueada.
- npm.cmd run build compila TypeScript y los dos auxiliares. npm.cmd run typecheck comprueba los contratos. npm.cmd start compila y abre la biblioteca real, por lo que las pruebas usan npm.cmd test y perfiles aislados.
- npm.cmd run model regenera assets/exhibit.js tras modificar eclipse.mjs o engraving.mjs. No editar el paquete minificado a mano.
- Ejecutar test:museum, test:motion, test:journey, test:catalog y test:music mediante npm.cmd run según el área. En serie porque comparten perfil de prueba. Catálogo, música y algunos recorridos usan red. Medir aparte con npm.cmd run bench.
- Empaquetar en un destino separado de la distribución anterior. Verificar el ejecutable con --prueba y comprobar la salida del proceso. No instalar sobre la versión del usuario sin su indicación.

## Convenciones

TypeScript estricto en src, salida CommonJS en generated. Preferir unknown con validación en los límites. Usar Prettier con --single-quote --no-semi. Mantener el puente sin eventos Electron expuestos y comprobar acciones y datos en el proceso principal. Usar SQL parametrizado y transacciones para operaciones compuestas.

Crear copia verificada antes de migrar datos reales y conservar puntos Git. Nunca incluir bases, claves, perfiles, rutas privadas ni registros personales en Git. No pedir privilegios de administrador para detectar juegos. Sin inyección, lectura de memoria, controladores ni modificación del juego. Comprobar que temporizadores, recursos WebGL, procesos y escuchas tienen cierre. Registrar resultados y limitaciones medidos en los documentos del proyecto.
