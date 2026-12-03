\# PichangaPro - Guía de Desarrollo (MVP)



\## Stack

\- Angular (Standalone Components, Signals, TypeScript estricto)

\- Tailwind CSS (diseño mobile-first tipo app nativa)

\- Supabase (`@supabase/supabase-js` para PostgreSQL y Realtime)



\## Alcance estricto del MVP

1\. `/nuevo`: Crear partido (título, cancha, fecha/hora, cupo máximo, costo total, PIN de administrador) y generar código corto único.

2\. `/p/:codigo`: Vista pública del partido con 3 pestañas:

&#x20;  - \*\*Lista\*\*: Inscripción rápida (nombre, nivel 1-5, checkbox arquero), manejo automático de titulares vs. lista de espera y botón para compartir convocatoria en WhatsApp.

&#x20;  - \*\*Equipos\*\*: Balanceador automático en Equipo A y Equipo B según nivel y arqueros + botón para copiar alineación a WhatsApp.

&#x20;  - \*\*Caja\*\*: Cálculo automático de cuota por jugador y control de estado Pagado / Pendiente (protegido con el PIN de admin).



\## Reglas para el agente

\- No implementar login con correo/contraseña ni chat interno en esta versión.

\- Mantener la configuración de Supabase en `src/environments/environment.ts` (sin subir llaves reales si el repo es público; usar placeholders y `.gitignore` si corresponde).

\- Tras cada cambio, verificar que `npm run build` compile sin errores.

