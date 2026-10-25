# Party Picross

Juego de nonogramas (picross) a color para jugar en grupo desde el celular. Un host crea una sala, los demás entran con el PIN o el QR y compiten en tres modos:

- **Clásico**: se vota un dibujo por ronda y gana quien lo termine primero.
- **Frenesí**: 3 minutos para resolver todos los tableros aleatorios posibles.
- **Grandes Obras**: modo cooperativo; todos pintan juntos una pintura famosa dividida en secciones de 10x10.

## Desarrollo

```bash
npm install
npm run dev           # servidor de desarrollo
npm run build         # compilación de producción
npm run check-levels  # valida niveles y obras maestras
```

## Niveles

- `src/lib/palette.ts`: paleta curada. Cada color tiene una letra (`R` rojo, `B` azul, etc.).
- `src/lib/levels.ts`: niveles clásicos dibujados como mapas de letras (`.` = vacío).
- `src/lib/collages.ts`: obras maestras pintadas con funciones y divididas en secciones.

Después de editar niveles ejecuta `npm run check-levels`. El script verifica que:

1. los colores de cada nivel se distingan bien entre sí y del fondo (distancia CIEDE2000), y
2. el puzle se resuelva solo con lógica, sin adivinar (solución única).

Con `npm run check-levels -- --preview vista.png` también genera una imagen con todos los dibujos.

El **Creador** (`/editor`) hace las mismas validaciones en vivo y exporta el nivel en el formato de `levels.ts`.

## Sonido

Todos los efectos y la música se sintetizan con Web Audio en `src/lib/sound.ts`, sin archivos de audio. Los botones de la esquina superior derecha silencian la música y los efectos por separado.
