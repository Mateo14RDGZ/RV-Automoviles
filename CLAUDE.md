# Instrucciones permanentes del dueño del proyecto

Estas instrucciones las dio el usuario y valen para toda sesión. Se cumplen sin volver a preguntar.

## Cómo trabajar
- **No pedir autorización ni confirmación.** No preguntar "¿lo subo?", "¿querés que…?" ni ofrecer opciones para que el usuario elija. Elegir lo razonable, hacerlo y contar al final qué se hizo.
- **Completar el proceso hasta que quede publicado.** Cada cambio se programa, se prueba, se sube a `main` (producción en Vercel, proyecto `rv-automoviles`) y se espera a que el deploy quede **READY**. Recién ahí se responde.
- **No cerrar el turno mientras se espera un deploy.** Esperar y consultar el estado dentro del mismo turno (no dejar "te aviso después"): el usuario no quiere tener que apretar nada para que el trabajo continúe.
- **Verificar los deploys SIN el conector de Vercel.** Las herramientas de Vercel (`list_deployments`, `get_deployment`, etc.) le piden permiso al usuario en cada llamada y eso lo molesta. En su lugar usar GitHub, que no pide nada: `gh api repos/Mateo14RDGZ/rv-automoviles/commits/<sha>/status --jq .state` devuelve `pending` mientras se construye y `success` cuando el deploy queda listo (`failure` o `error` si falló). Consultarlo en un bucle dentro del mismo turno hasta que deje de estar en `pending`. Usar las herramientas de Vercel solo si hace falta algo que GitHub no dé (por ejemplo cargar variables de entorno o leer errores de ejecución), y recién entonces.
- Si algo falla, arreglarlo y volver a publicar; avisar solo del resultado final y de lo que no se pudo comprobar.

## Única excepción: la base de datos
- Si un cambio necesita modificar la base de datos (SQL / migración de Prisma), el usuario corre el SQL a mano en Neon. En ese caso: dar el SQL, y **no subir a `main` hasta que confirme que lo corrió**. Todo lo demás se publica sin preguntar.
- No tocar datos reales de producción ni borrar nada que el usuario no haya pedido.

## Estilo
- Responder en español rioplatense, claro y directo. Sin emojis.
- No inventar resultados: decir qué se probó y qué no se pudo probar (por ejemplo, un iPhone real).

## Contexto del producto
- Servicio de auxilio (camión) en `/auxilio`. El administrador (Marcos, el padre del usuario) no es de tecnología: la pantalla de administrador tiene que ser simple. El chofer (Bruno) carga viajes y gastos desde el celular, con pantallas grandes y de a un paso.
- El Excel que genera la app debe seguir siendo idéntico a la planilla original (`planilla_movidas.xlsx`): fuentes, colores, anchos, alturas, bordes y panel congelado.
- Atajos ocultos del administrador: Shift+A abre auxilio, Shift+C abre la configuración (notificaciones), Shift+M compensa el zoom del navegador. La configuración también se abre tocando el correo, abajo del menú.
- Diseño: estilo iOS pero con la identidad de la app (cabecera azul "RV Automóviles", colores y tipografía propios), modo claro y oscuro, objetivos táctiles de al menos 44 px.
