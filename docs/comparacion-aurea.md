# Comparación con Aurea

Revisión del 10 de diciembre de 2026 sobre el perfil `aurea.gg/profile/cristalszinha` (pestañas Resumen y Partidas), comparado con el estado del working tree de la rama `redesign` ese mismo día.

Estados usados en las tablas:

- **Ya está**: lo tenemos igual o mejor.
- **Parcial**: existe pero le falta algo de lo que muestra Aurea.
- **Falta**: no existe y se puede hacer con lo que ya tenemos.
- **Falta (datos)**: no existe y necesita guardar datos propios, que hoy no hacemos.
- **No aplica**: depende de ser una red social o de tener una base global de jugadores.

> **Nota:** las tablas de abajo son la foto del 10 de diciembre. Lo que se resolvió después está en [Actualización](#actualización), al final.

## Resumen

- El historial ya está al nivel de Aurea en casi todo: agrupado por día, puesto y MVP, etiquetas, resumen, campeones recientes y "Jugó con".
- Faltan cuatro cosas que salen directo de las partidas cargadas: rival de línea, DPM, filtro por línea y KDA/WR en el encabezado del día.
- Falta el calendario de actividad. Se puede hacer, pero con alcance de las últimas ~100 partidas y no del año entero.
- Todo lo de LP (por partida, por día, últimos 7 días, pico, gráfico, LP por campeón) necesita almacenamiento propio: Riot solo entrega el LP actual.
- Tenemos cosas que Aurea no muestra: radar de análisis con consejos, build por minuto, pestaña En vivo con rangos y grilla de maestría.

## Historial de partidas

| Elemento de Aurea | Estado | Dónde está o qué falta |
|---|---|---|
| Partidas agrupadas por día | Ya está | `groupByDay` en `components/profile/match-history.tsx` |
| Encabezado del día con WR, KDA y LP | Parcial | Mostramos cantidad de partidas y V/D. Falta WR %, KDA del día y LP |
| Puesto entre los 10 (1º a 10º) | Ya está | `place` en `PlayerLine`; además distinguimos MVP y ACE |
| Etiquetas de desempeño | Ya está | `performanceTags`: 8 etiquetas, más multikill y primera sangre |
| Etiquetas contextuales ("Línea aplastada", "Team DIFF", "Teamfighter") | Falta | Las nuestras son solo "mejor de los 10 en X". Las de Aurea comparan contra el rival de línea y contra el equipo |
| Rival de línea ("Ahri vs Syndra") | Falta | Sale de `players`: misma `position`, otro `teamId` |
| KDA, KP y CS por minuto | Ya está | En la fila |
| DPM (daño por minuto) | Falta | Mostramos % del daño del equipo. `damage` y `duration` ya están |
| Estadísticas distintas para soporte (Visión y KP en vez de DPM y CS) | Falta | La fila es igual para todos los roles |
| Nota de 0 a 100 por partida | Falta | Hoy solo calculamos el puesto. El puntaje que ordena `place` podría mostrarse |
| LP ganado o perdido por partida | Falta (datos) | Ver "Lo que depende de guardar LP" |
| Filtro por tipo de partida | Ya está | Todas, Solo/Duo, Flex, ARAM. Aurea suma Normal y Arena |
| Filtro por línea | Falta | Aurea: Top, Jungla, Mid, ADC, Support |
| Filtro por campeón | Ya está | Aurea no lo tiene |
| Ítems, hechizos, runas y los 10 jugadores en la fila | Ya está | Aurea no los muestra en la fila |
| Detalle desplegable con build | Ya está | `match-detail.tsx` y `build-panel.tsx` |

## Resumen del jugador

| Elemento de Aurea | Estado | Dónde está o qué falta |
|---|---|---|
| Partidas, KDA, KP y winrate | Ya está | `Summary` en `match-history.tsx`, con anillo de WR, % de daño, CS/min y visión |
| Variación contra el período anterior | Falta | Aurea muestra un delta al lado de cada número. Se puede comparar la primera mitad de la muestra contra la segunda |
| Reparto por línea | Ya está | Íconos con porcentaje en `Summary` |
| Campeones con WR, KDA y CS/min | Ya está | `ChampionStats` en `profile-store.tsx` |
| Campeones: ventana de 8 semanas, nota media y pico | Parcial | El nuestro es sobre las partidas cargadas (10 por página), no sobre un período fijo |
| LP ganado por campeón | Falta (datos) | |
| "Ha jugado con" (WR y partidas juntos) | Ya está | `PlayedWith`. Falta la fecha de la última partida juntos, que es directa |
| Frase generada ("Un Mid que juega Rankeds, sobre todo de día") | Falta | Rol principal, cola más jugada y franja horaria salen de las partidas cargadas |
| Análisis por aspectos | Ya está | Pestaña Análisis: radar de 8 aspectos, fortalezas, puntos a mejorar y patrones. Aurea no tiene equivalente |

## Rango

| Elemento de Aurea | Estado | Dónde está o qué falta |
|---|---|---|
| Tier, LP, V/D y winrate | Ya está | `rank-card.tsx`, para Solo/Duo y Flex, con indicador de racha |
| Pico histórico | Falta (datos) | |
| "Últimos 7d ↑ 2912 LP" | Falta (datos) | |
| Serie de LP en el tiempo | Falta (datos) | |
| Selector entre varias cuentas del mismo jugador | No aplica | Aurea vincula cuentas por login. Nosotros tenemos multi-cuenta en el home |

## Calendario de actividad

| Elemento de Aurea | Estado | Dónde está o qué falta |
|---|---|---|
| Grilla tipo GitHub, un año, una celda por día | Falta | Cada celda de Aurea es solo la cantidad de partidas del día, separada por juego |

Qué limita hacerlo igual:

- Riot no devuelve fechas en la lista de partidas, solo ids. Para saber el día hay que pedir el detalle de cada partida.
- Con la clave de desarrollo (100 pedidos cada 2 minutos) lo razonable son las últimas ~100 partidas, que para un jugador activo son 2 o 3 meses.
- Los detalles ya se cachean para siempre (`revalidate: false` en `getMatchPage`), así que el costo se paga una vez por jugador.

Propuesta: calendario de 12 semanas, con la celda coloreada por resultado neto del día (victorias menos derrotas) y la intensidad por cantidad de partidas. Dice más que el de Aurea, que solo muestra volumen. Al tocar un día, el historial salta a ese grupo.

## Lo que depende de guardar LP

Riot solo expone el LP actual de cada cola. No hay LP por partida ni historial. Aurea lo resuelve guardando una foto del rango cada vez que actualiza una cuenta (`{t, rankName, lp}`) y calculando diferencias.

Para tenerlo hace falta:

1. Un almacenamiento chico (SQLite o un KV). Hoy el proyecto no tiene ninguno; solo usa la caché de `fetch` de Next.
2. Guardar una foto de `getRanks` en cada visita o actualización del perfil.
3. Asignar el delta entre dos fotos a las partidas clasificatorias jugadas en el medio.

Límites que quedan aunque se haga:

- Solo hay datos desde que empezamos a guardar, y solo de perfiles que alguien visita.
- Si entre dos fotos hubo varias partidas, el delta no se puede repartir con exactitud: se muestra por día o como total del tramo.
- Los cambios de división y las promociones requieren convertir tier, división y LP a una escala única antes de restar.

Con eso se habilitan, en orden de valor: LP por día en el encabezado, "últimos 7 días" y pico en la tarjeta de rango, gráfico de LP, LP por partida y LP por campeón.

## Lo que no aplica

| Elemento de Aurea | Por qué |
|---|---|
| Aurea Score del perfil (rango, forma, récords, constancia) | Dos de las cuatro barras dependen de récords globales e historial propio. Una versión reducida con rango y forma sí es posible |
| Récords ("#1 en daño/min con Zyra en Challenger") | Necesita una base con todos los jugadores para rankear |
| Publicaciones, seguidores, equipos, clips | Es la parte de red social |
| Directo de Twitch y cuentas conectadas | Requiere login y vinculación de cuentas |
| TFT y otros juegos | Fuera del alcance del tracker |

## Lo que tenemos y Aurea no

- Pestaña Análisis: radar contra el lobby, consejos por aspecto y patrones (partidas cortas y largas, después de perder, muertes al perder).
- Build de cada partida: compras por minuto y orden de habilidades desde la línea de tiempo.
- Pestaña En vivo con los diez jugadores y su rango.
- Grilla completa de maestría.
- Fila de partida con ítems, hechizos, runas y los diez jugadores enlazados.
- Filtro por campeón.

## Orden sugerido

1. Rival de línea, DPM y estadísticas propias de soporte en la fila.
2. WR y KDA en el encabezado del día.
3. Filtro por línea.
4. Etiquetas contextuales contra el rival de línea.
5. Calendario de 12 semanas.
6. Frase generada del jugador y variación contra el período anterior.
7. Almacenamiento y fotos de LP, y después todo lo que depende de eso.

## Actualización

Estado al cierre de la tanda de trabajo posterior a esta revisión. Los puntos están en el mismo orden que "Orden sugerido".

| Punto | Estado | Cómo quedó |
|---|---|---|
| Rival de línea, DPM y estadísticas de soporte | Hecho | Ícono "VS" junto al campeón, DPM con el % del equipo, y visión en lugar de CS para soportes |
| WR y KDA en el encabezado del día | Hecho | Además muestra el LP del día cuando hay historial |
| Filtro por línea | Hecho | En la barra única de filtros, junto a cola y campeón |
| Etiquetas contra el rival de línea | Hecho | Chip compacto "vs +4.2k" con la diferencia de oro al final de la partida |
| Calendario de 12 semanas | Hecho | Últimas 40 partidas de todas las colas; los días anteriores se completan con las clasificatorias del historial del bot |
| Nota de 0 a 100 por partida | Hecho | Nota de 1 a 99 relativa al lobby (50 es el promedio de los diez), junto al puesto |
| Almacenamiento y fotos de LP | Hecho de otra forma | No se agregó almacenamiento propio: se reutiliza `lp_history` de niki-bot por `/internal/lp-history` |
| LP por partida, por día, 7 días, pico y gráfico | Hecho | Solo para jugadores que el bot sigue, y desde que los sigue |
| Frase generada y variación contra el período anterior | Pendiente | Sin prioridad: la pestaña Análisis cubre esa necesidad |
| LP ganado por campeón | Pendiente | Se puede calcular ahora que hay LP por partida |

Además se sumó lo que no estaba en la comparación: tabla de jugadores seguidos por el bot en el home y botón para que el bot empiece a seguir a un jugador desde su perfil.
