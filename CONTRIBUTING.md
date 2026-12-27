# Contribuir a Ravero

Gracias por querer aportar. Ravero es software libre (AGPL-3.0-or-later) y
colaborativo; estas reglas existen para que siga siéndolo **y** para que su autor
pueda seguir dedicándole tiempo.

## Antes de tu primera contribución: acuerdo de contribución (CLA)

Al enviar un pull request, parche o cualquier aportación (código, documentación,
samples, presets) declaras que aceptas este acuerdo:

1. **Sigues siendo autor/a** de tu aportación y conservas tu copyright.
2. Concedes a **Josu Gailu (Código Despierto)** una licencia mundial, perpetua,
   irrevocable, no exclusiva y gratuita para usar, modificar, distribuir y
   **sublicenciar** tu aportación, incluido bajo otras licencias además de la AGPL
   (por ejemplo, licencias comerciales que financian el proyecto).
3. **Compromiso del proyecto a cambio:** toda aportación aceptada seguirá estando
   disponible también bajo la AGPL-3.0-or-later. Nunca se retirará de la versión
   libre.
4. Declaras que la aportación es tuya o que tienes derecho a hacerla, y que no
   incluye código ni material con licencias incompatibles (samples con cláusula
   no comercial, código propietario, material sin procedencia conocida).
5. Tu nombre figurará en la lista de colaboradores si lo deseas.

Para dejar constancia, firma cada commit con `git commit -s` (añade la línea
`Signed-off-by: Tu Nombre <tu@correo>`) e incluye en tu primer pull request la
frase: **"Acepto el acuerdo de contribución de CONTRIBUTING.md"**.

## Samples y material de audio

Solo se aceptan recursos con licencia **CC0, dominio público o equivalente**, con
la fuente documentada en `PROVENANCE.md`. Nada con cláusula "no comercial" ni
"no redistribuible".

## Red de seguridad

Antes de enviar cambios, lee `CLAUDE.md` (convenciones) y corre:

```sh
npm run check
```

Los cambios de sonido se validan **a oído**: explica en el pull request qué
género, qué cara y qué deberías oír distinto.
