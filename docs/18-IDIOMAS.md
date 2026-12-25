# Idiomas del sitio público

El sitio se escribe en español. El selector del menú ofrece inglés, francés y criollo haitiano con traducción propia; «Otro idioma» abre la página en Google Traductor.

- **Diccionarios:** `src/i18n/en.json`, `fr.json` y `ht.json`. La clave es el texto en español; cada número se escribe como `#`, así un cambio de precio no obliga a traducir de nuevo.
- **Si cambias un texto en español**, agrega la nueva clave a los tres archivos. Mientras tanto se muestra en español.
- **Ver qué falta:** `npm run build && npm run i18n`.
- **Enlace en un idioma concreto:** agrega `?lang=en`, `?lang=fr` o `?lang=ht` a cualquier página.
- **Se quedan en español a propósito:** los textos legales, el panel, el portal, las demos y los mensajes prellenados de WhatsApp (para que tú los entiendas).
- **SEO:** Google sigue indexando la versión en español; los otros idiomas no crean páginas nuevas.
- **Por qué no se usa Google para todo:** su traductor modifica la página, avisa a los visitantes de que no envíen formularios y hacía que el cotizador mostrara un total desactualizado.
