# Ethernia

Simulador de mundo inspirado en los juegos de "dios": generas un mundo, pones humanos, y ellos fundan aldeas, forman reinos, se hacen la guerra o se unen. Solo hay humanos.

## Cómo jugar

- Al abrir el juego aparece el menú principal: Continuar (la partida guardada más reciente), Nuevo mundo, Cargar partida y Cómo jugar.
- Elige una categoría abajo y un poder, luego toca o arrastra sobre el mapa.
- Dos dedos: mover y hacer zoom. Con la herramienta "Mover" basta un dedo.
- En PC: rueda del ratón para zoom y clic derecho para arrastrar el mapa.
- Botón de puntos: cambia el tamaño del pincel.
- 🔍 Inspeccionar: toca un humano (pareja incluida) o una casa para ver su información. En una aldea verás granjas y comida guardada.
- ☰ Menú: nuevo mundo (tamaño y semilla), guardar, cargar y salir al menú principal. Se autoguarda al salir de la app o del juego.

## Cómo viven los humanos

- Forman parejas estables, tienen hijos y los niños siguen a sus padres hasta ser adultos.
- Las aldeas construyen casas, un almacén común y granjas. Los niños y ancianos comen primero del almacén; si lo destruyen en una guerra, se pierde la comida guardada.
- En guerra, los soldados defienden su aldea y el resto huye. Tras cada guerra hay una tregua.

## Cómo sacar el APK desde GitHub

1. Crea un repositorio en GitHub y sube todo el contenido de esta carpeta.
2. Entra a la pestaña **Actions**. El workflow "Compilar APK" corre solo con cada push a `main`.
3. Cuando termine, abre la ejecución y descarga el artefacto **Ethernia-apk**. Dentro está `app-debug.apk`.
4. Para publicarlo en Releases, crea una etiqueta, por ejemplo `v0.1.0`. El APK se adjunta solo.

El APK es de depuración: se instala directo en el teléfono activando "instalar apps de orígenes desconocidos".

## Probar en el navegador

```
npm install
npm start
```

Abre http://localhost:8080.

## Estructura

```
ethernia/
├── .github/workflows/build-apk.yml   compila el APK con GitHub Actions
├── capacitor.config.json             empaqueta la web como app Android
├── package.json
└── www/
    ├── index.html
    ├── css/style.css
    └── js/
        ├── main.js                   arranque y bucle del juego
        ├── config.js                 tipos de terreno, tiempos y balance
        ├── core/                     ruido, aleatorios y guardado
        ├── world/                    mundo y generación de terreno
        ├── entities/                 humano y nombres
        ├── systems/                  IA, aldeas y reinos, fuego, naturaleza
        ├── render/                   cámara y dibujo en canvas
        └── ui/                       poderes, controles táctiles, HUD y menú principal (title.js)
```

## Cómo ampliarlo

- Nuevo poder: agrégalo a la lista en `www/js/ui/powers.js`.
- Nuevo terreno: agrégalo en `T` y `TILE_DEFS` de `www/js/config.js` y dibújalo en `drawTile` de `render/renderer.js`.
- Balance (hambre, velocidad, casas, granjas, año): `HUMAN` y `TIME` en `config.js`.
- Población máxima del mundo: `densityMax` en `HUMAN` (humanos por casilla; 0,06 son unos 1.500 en un mundo mediano).
- Comportamiento de los humanos: `systems/ai.js`. Reinos y guerras: `systems/society.js`.
