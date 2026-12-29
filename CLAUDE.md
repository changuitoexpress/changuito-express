# Changuito Express: lee esto antes de trabajar

Este repo lo trabajan dos sesiones de Claude para Gallo, el dueño de Changuito Express:

- **Claude Code**: la sesión de programación de Gallo.
- **Claude Duet**: el asistente de Gallo en la app de Claude. También programa en este repo, abre PR y revisa Supabase y Vercel.

Ninguna de las dos ve las conversaciones de la otra. Lo que tienen en común es este repo. Por eso:

1. **Al arrancar, lee [`docs/ESTADO.md`](docs/ESTADO.md)**. Ahí está qué está publicado, qué está en borrador, qué falta y qué decidió (o no ha decidido) Gallo.
2. **Revisa los PR abiertos** (`gh api repos/changuitoexpress/changuito-express/pulls`) antes de tocar el panel del negocio, God Mode, el CRM de WhatsApp o las comisiones, para no pisar trabajo de la otra sesión.
3. **Cuando cambies algo importante, actualiza `docs/ESTADO.md`** en el mismo PR, con la fecha. Ver "Cómo mantener este archivo" al final de ESTADO.md.

## Reglas con Gallo

- **Nada se publica ni se fusiona a `main` sin el sí de Gallo.** Fusionar a `main` despliega en Vercel, y la app recibe pedidos reales.
- **Nada se aplica en Supabase (proyecto "Changuito App 3.3") sin el sí de Gallo.** Leer sí se puede.
- Gallo no programa. Explícale todo en español sencillo, paso a paso, y dile exactamente qué tiene que hacer él (dónde dar clic, qué copiar).
- Trabaja en una rama aparte y abre el PR como borrador.
- Nunca pongas tokens, claves ni datos personales en el repo ni en los PR.

## Reglas de código que ya existían

Están en `.agents/memory/` (notas del agente de Replit). Las principales, en `.agents/memory/project-rules.md`: estilos en línea, `function(){}` en vez de funciones flecha en tiempo de ejecución, y conservar los encabezados `/* DO NOT TRANSLATE */`. La guía visual está en `docs/rediseno-visual.md`.

Comandos: `npm run dev`, `npm run typecheck`, `npm test`, `npm run build`, o todo junto con `npm run check`.
