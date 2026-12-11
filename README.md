# MiraTOP

Tracker personal de League of Legends: mis cuentas en vivo, búsqueda de cualquier jugador por Riot ID y el ranking de los jugadores que sigue [niki-bot](https://niki-bot.vercel.app/).

Next.js (App Router), React, Tailwind v4, TypeScript y three.js para el hero.

## Correrlo

```bash
npm install
cp .env.example .env.local   # y completar las variables
npm run dev                  # http://localhost:4000
```

## Variables de entorno

| Variable | Obligatoria | Para qué |
|---|---|---|
| `RIOT_API_KEY` | Sí | Key de la API de Riot. Solo servidor: nunca con el prefijo `NEXT_PUBLIC_`. |
| `NIKI_BOT_URL` | No | URL pública de niki-bot. Habilita el LP, la tabla de seguidos y el botón de seguir. |
| `NIKI_INTERNAL_SECRET` | No | El `INTERNAL_API_SECRET` del bot. |
| `MIRATOP_ADMIN_PASSWORD` | No | Contraseña que pide el botón "Seguir con el bot". Sin ella el botón no deja agregar a nadie. |

Sin las variables del bot el sitio funciona igual; solo se oculta lo que depende de él.

## Qué muestra

- **Home:** hero en WebGL, mis cuentas con rango y racha, últimas partidas, campeones más jugados y la tabla de seguidos por el bot.
- **Perfil** (`/summoner/las/Mirato-LOGI`): rango con evolución del LP, calendario de actividad, maestría, campeones recientes y compañeros frecuentes.
- **Partidas:** resumen, filtros por cola, línea y campeón, y por cada partida el rival de línea, KDA, DPM, ítems, insignias, puesto y nota. El detalle tiene marcador y build (runas, compras por minuto y orden de habilidades).
- **Análisis:** radar de ocho aspectos comparado contra los otros nueve jugadores de cada partida, con fortalezas, puntos a mejorar y patrones.
- **Maestría:** todos los campeones, con buscador y orden.
- **En vivo:** los diez jugadores de la partida en curso con su rango. Solo aparece mientras el jugador está jugando.

## Dónde está cada cosa

- `lib/accounts.ts`: las cuentas propias del home y del header.
- `lib/regions.ts`: servidores soportados y su routing (plataforma y cluster).
- `lib/riot/`: cliente de la API de Riot, Data Dragon y la reducción de partidas a lo que usa la interfaz.
- `lib/bot.ts` y `lib/lp.ts`: conexión con niki-bot (lista de seguidos, alta de jugadores e historial de LP).
- `lib/analysis.ts`: el cálculo del análisis del jugador.
- `app/summoner/[region]/[riotId]`: la página de perfil y sus vistas.
- `app/api/`: paginación del historial, build de una partida y catálogo de ítems para los tooltips.
- `components/home/hero-scene.tsx`: el shader del hero y del encabezado del perfil.

## Cache

- Partidas terminadas y su línea de tiempo: para siempre (no cambian).
- Perfil, rango, partida en curso e ids de partidas: 1 a 2 minutos. El botón "Actualizar" los invalida.
- Datos del bot: 2 minutos.
- Riot ID a PUUID: 24 horas. Maestrías y versión del parche: 1 hora.

## Métricas propias

El puesto, la nota de cada partida, las insignias de MVP y ACE y el radar de análisis son cálculos de este sitio, no métricas de Riot. La nota va de 1 a 99 y 50 es el promedio de los diez jugadores de esa partida.

## Deploy

`main` se publica en Vercel con cada push. Los cambios grandes conviene hacerlos en una rama y mergearlos al final.

MiraTOP no está respaldado por Riot Games ni refleja sus opiniones.
