# Logros de Savepoint · revisión 5

24 de diciembre de 2026. Se probaron fichas públicas con bibliotecas de ensayo y progreso ficticio. No se consultó la cuenta del usuario.

## Cobertura de la clasificación

| Juego | Logros públicos | Consulta automática | Guía local aplicada | Pendientes | Desglose observado |
| --- | ---: | ---: | ---: | ---: | --- |
| Terraria | 137 | 49 | 88 | 0 | Cinco grupos de actualizaciones |
| Cyberpunk 2077 | 57 | 13 | 44 | 0 | 44 de base y 13 de la expansión |
| Elden Ring | 42 | 42 | 0 | 0 | 42 de base por coincidencia con PlayStation |
| Hollow Knight | 63 | 39 | 0 | 24 | 28 de base por coincidencia y 11 de tres actualizaciones |
| Persona 5 Royal | 53 | 53 | 0 | 0 | 53 de base por coincidencia. El catálogo de Steam ES devolvió cero DLC |
| Stardew Valley | 49 | 49 | 0 | 0 | 40 de base y 9 de la versión 1.6 |
| **Total** | **401** | **245** | **132** | **24** | **377 con grupo** |

Estas cifras miden cobertura en una muestra pequeña. Una coincidencia de nombre y descripción con otra plataforma puede corresponder a una edición diferente. La cifra de cobertura no mide la precisión. La etiqueta de actualización identifica cómo se agrupó el logro, sin afirmar si se vendió o fue gratuito.

Project Zomboid se evaluó aparte. La [ficha de Steam](https://store.steampowered.com/api/appdetails?appids=108600&cc=ES&filters=basic,achievements,categories,release_date) no devolvió total. El [catálogo de la comunidad](https://steamcommunity.com/achievements/108600?l=english) devolvió el esquema del mismo producto con grupos vacíos y versión y hash a cero. La revisión 5 reconoció la ausencia y permitió evaluar los objetivos locales. Se probó con datos simulados la transición posterior a un catálogo oficial.

## Cómo interpretar las fuentes

- Los grupos públicos de Steam se vinculan por AppID y código. Los datos comunitarios de Steam Hunters complementan los códigos sin grupo. Para aplicar un DLC comunitario con identificador externo se comprueba su producto padre en la tienda. Una descripción del editor puede precisar que se trata de una expansión.
- PSRay aporta grupos de PlayStation por coincidencias únicas de nombre y descripción. En Cyberpunk hubo 56 parejas, pero las 13 atribuciones de la expansión y las 44 de la guía local tenían prioridad. Las parejas no se suman dos veces.
- Las guías anteriores siguen en `src/group-evidence.cts`. Aún hacen falta para obtener estos resultados en Terraria y Cyberpunk. No se han añadido excepciones por título.
- [TrueSteamAchievements](https://truesteamachievements.com/game/hollow-knight/achievements) publica para Hollow Knight 52 logros de base y 11 adicionales. Esa cifra permite contrastar los totales. No demuestra por sí sola la identidad de cada código. No se incorporó un conector a esa web. El siguiente paso de cobertura sería obtener una fuente autorizada que enumere cada grupo de PC por código o por pares inequívocos de nombre y descripción.
- Las correcciones personales prevalecen al actualizar y se pueden deshacer eligiendo Automático. La clasificación no desbloquea logros. El [progreso de Steam](https://partner.steamgames.com/doc/webapi/ISteamUserStats) se gestiona por separado.

## Pruebas y límites

`node scripts/check-achievement-groups.cjs 105600 1091500 1245620 367520 1687950 108600 413150` consulta las fichas públicas. Los resultados pueden cambiar. Para repetir los ensayos de interfaz y almacenamiento se usan `npm.cmd test` y `npm.cmd run test:universal` en serie. La captura de la interfaz utiliza 1.000 logros de ensayo con seis grupos. La prueba de cola usa 1.000 altas sin consultar masivamente servicios externos.

Se comprobaron en aislamiento la ausencia de respuesta, la ficha incompleta, un producto distinto, una ficha sin publicar, la desaparición temporal de una fuente tras conseguir Eclipse, la llegada de logros oficiales, el rechazo de contenido de otro juego, la rotación tras dos fallos de DLC, la clasificación manual y los filtros combinados. Quedan por validar el comportamiento sostenido en una biblioteca personal grande y la exactitud de cada pareja entre plataformas.
