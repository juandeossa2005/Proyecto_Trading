# Diario de Trading

Sitio estático (HTML + CSS + JS, sin dependencias ni build). Funciona en Vercel sin configuración.

## Publicar en Vercel

**Opción A – Vercel CLI**
```bash
npm i -g vercel
cd trading-journal
vercel        # primera vez: responde las preguntas (Framework: Other)
vercel --prod
```

**Opción B – GitHub**
1. Sube esta carpeta a un repositorio.
2. En vercel.com → *Add New… → Project* → importa el repositorio.
3. Framework Preset: **Other**. Sin comando de build. Deploy.

**Opción C – Arrastrar**
En vercel.com/new puedes importar la carpeta directamente.

## Uso
- **Registrar trade**: símbolo (XAUUSD, XAUEUR, EURUSD… o cualquiera), fecha, tipo y resultado. Lo demás es opcional.
- **Calendario**: cada día muestra su resultado; la columna *Semana* suma cada semana y arriba se ve el total del mes. Toca un día para registrar o editar sus trades.
- **Editar / eliminar**: toca cualquier fila de la tabla o un trade dentro del día.
- **Estadísticas**: resultado neto, % de aciertos, factor de beneficio, ganancia/pérdida media, esperanza, mejor/peor día, caída máxima, curva de capital y desglose por símbolo. Alterna entre *Este mes* y *Todo*.
- **Ajustes**: moneda, saldo inicial (para ver el % de retorno), copia de seguridad JSON, importar y exportar CSV.

## Dónde se guardan los datos
En `localStorage` del navegador (privado, sin servidor). Descarga una copia JSON de vez en cuando.
Para sincronizar entre dispositivos, el siguiente paso sería conectar Vercel Postgres/Neon o Supabase con una API en `/api`.
