# Arrangement, Piano Roll y clips

`Arrangement` convierte patrones y motores generativos en una estructura de canción.
`Piano Roll` permite corregir notas y frases. Los clips son la unidad práctica para
ordenar material.

Nada de esto hace falta para escuchar: es la capa de edición, para cuando quieres
intervenir en lo que compone el AutoDJ.

## Arrangement

Úsalo para:

- ordenar intro, cuerpo, subida, break, clímax y salida;
- mover clips;
- lanzar secciones;
- revisar la estructura de un vistazo;
- pasar de loop a tema.

El hub de arrangement tiene transporte, acceso a los paneles clave y una entrada JSON
para operaciones técnicas.

## Piano Roll

Úsalo para:

- editar notas;
- corregir melodías;
- ajustar duraciones;
- limpiar motivos;
- revisar registros demasiado graves o demasiado agudos.

Si un género suena con notas que faltan, el piano roll es la forma rápida de distinguir
un fallo de composición (no hay notas escritas) de un fallo de instrumento (hay notas y
no suenan).

## Clips

Un clip puede representar una idea melódica, rítmica o armónica. Buenas prácticas:

- clips cortos para grooves;
- clips medios para motivos;
- clips largos para pads o atmósfera;
- nombres claros si vas a exportar o congelar;
- no depender de un único loop para todo el tema.

## Freeze/Bounce

`Freeze/Bounce` fija el audio de una pista que ya funciona. Reduce carga de CPU y evita
que los cambios generativos posteriores destruyan una toma buena.

Úsalo antes de:

- pruebas pesadas;
- exportar;
- cambiar de sampler;
- sesiones largas;
- comparar A/B.

## Entrada JSON

La entrada JSON es una utilidad técnica para insertar o corregir datos del arrangement
a mano. Guarda un snapshot antes si la sesión te importa: no hay red debajo.
