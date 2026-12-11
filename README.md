# Rutas Cali

[**Abrir la demo**](https://andrescolonia.github.io/rutas-cali/)

Compara cómo **A*** y **UCS** buscan un recorrido entre la **Terminal de Transportes de Cali** y la **Universidad del Valle, sede Meléndez**. Pulsa **Reproducir** para ver en dos mapas sincronizados qué nodos explora cada algoritmo. Puedes pausar, avanzar con el deslizador y cambiar la velocidad o el zoom.

## Resultado

En el [extracto de OpenStreetMap incluido](data/README.md), los dos algoritmos encuentran la misma ruta de **12,92 km**. A* explora **75,54% menos nodos** en este recorrido.

| Métrica | A* | UCS |
| --- | ---: | ---: |
| Distancia | 12,92 km | 12,92 km |
| Nodos explorados | 17.505 | 71.579 |
| Nodos en la ruta | 346 | 346 |

La demo también muestra la mediana de siete corridas por algoritmo en tu navegador. La medición excluye la carga de datos, la construcción del grafo y el dibujo.

## Metodología

- **Mismo grafo para ambos algoritmos.** Las vías conservan el sentido de circulación indicado en OpenStreetMap. Cada arista pesa la distancia geodésica entre dos puntos consecutivos de la vía, en metros. La Terminal y Univalle se representan con los nodos más cercanos a las coordenadas usadas en el taller.
- **Misma definición de exploración.** Se cuenta un nodo al extraer de la cola su mejor distancia conocida. Se descartan entradas reemplazadas y se incluye la meta. UCS prioriza el costo acumulado. A* agrega la distancia geodésica en línea recta a la meta, que es una cota inferior del costo restante en este modelo.
- **Modelo experimental.** Se comparan distancias dentro del extracto fijo del **10 de diciembre de 2026**. El grafo modela sentidos y acceso básico por vía. Los giros prohibidos, las restricciones condicionales y el tráfico quedan fuera del cálculo. Las cifras del taller corresponden a otro extracto y a otra definición del recuento. [Datos y regeneración](data/README.md)

## Ejecutar en local

Sirve este directorio con Python y abre [la demo local](http://127.0.0.1:8000/).

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Para verificar los algoritmos y el recorrido de Cali, ejecuta `npm test` con Node.js 20 o posterior. La interfaz y las pruebas funcionan con las herramientas estándar del navegador y de Node.

## Créditos

La ruta y la comparación de algoritmos vienen del trabajo de búsqueda informada del **Grupo 3**. Esta versión vuelve a calcular la ruta en el navegador y agrega un formato interactivo de comparación.

Datos © OpenStreetMap contributors, bajo ODbL 1.0. Extracto de Geofabrik. [Atribución y licencia](data/README.md)
