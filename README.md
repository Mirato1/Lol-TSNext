# MiraTOP

Tracker personal de League of Legends: mis cuentas en vivo y búsqueda de cualquier jugador por Riot ID.

Next.js (App Router) + React + Tailwind v4 + TypeScript.

## Correrlo

```bash
npm install
cp .env.example .env.local   # y completar RIOT_API_KEY
npm run dev                  # http://localhost:4000
```

`RIOT_API_KEY` se lee solo en el servidor. No usar el prefijo `NEXT_PUBLIC_`: eso la manda al navegador.

## Dónde está cada cosa

- `lib/accounts.ts`: las cuentas propias que aparecen en el home y en el header.
- `lib/regions.ts`: servidores soportados y su routing (plataforma y cluster).
- `lib/riot/`: cliente de la API de Riot, Data Dragon y la reducción de partidas a lo que usa la UI.
- `app/summoner/[region]/[riotId]`: perfil de un jugador, por ejemplo `/summoner/las/Mirato-LOGI`.
- `app/api/matches`: paginación del historial ("Cargar más").

## Cache

- Partidas terminadas: para siempre (no cambian).
- Perfil, rango e ids de partidas: 1 a 2 minutos. El botón "Actualizar" los invalida.
- Riot ID a PUUID: 24 horas. Maestrías y versión del parche: 1 hora.

MiraTOP no está respaldado por Riot Games ni refleja sus opiniones.
