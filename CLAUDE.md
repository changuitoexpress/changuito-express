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

## Auditor antes de entregar

Lo pidió Gallo el 31 dic 2026 para todos los trabajos que siguen.

- **En trabajos grandes** (una pantalla o función nueva, un rediseño, pagos, pedidos o base de datos), antes de entregar, un subagente aparte que no hizo el trabajo lo audita: busca fallas con prueba y lo califica del 1 al 10. Solo revisa: no edita ni publica.
- **Máximo tres revisiones:** la segunda y la tercera se hacen solo si quedan fallas que valga la pena corregir. Si después de la tercera quedan fallas, no se sigue dando vueltas: se le dicen a Gallo.
- **Al entregar, dile a Gallo** la calificación, qué se corrigió y qué no pudo revisar el auditor.
- **En cambios chicos no aplica** (un texto, un color, un precio): se hace solo lo pedido y se entrega.
- **Los permisos no cambian:** publicar sigue esperando el sí de Gallo. Una buena calificación no lo sustituye.

## Reglas de código que ya existían

Están en `.agents/memory/` (notas del agente de Replit). Las principales, en `.agents/memory/project-rules.md`: estilos en línea, `function(){}` en vez de funciones flecha en tiempo de ejecución, y conservar los encabezados `/* DO NOT TRANSLATE */`. La guía visual está en `docs/rediseno-visual.md`.

Comandos: `npm run dev`, `npm run typecheck`, `npm test`, `npm run build`, o todo junto con `npm run check`.
