# Datos viales de Cali

Datos © OpenStreetMap contributors, bajo la [Open Database License 1.0 (ODbL)](https://opendatacommons.org/licenses/odbl/1-0/). [Créditos y licencia de OpenStreetMap](https://www.openstreetmap.org/copyright)

El [grafo descargable](cali.json) es una versión derivada del extracto de Colombia de Geofabrik con fecha **2026-12-10 21:21:06 UTC**. El archivo conserva el SHA-256 del PBF original. Incluye vías para autos y ríos en el rectángulo `3.348, -76.612, 3.490, -76.438` (sur, oeste, norte, este).

Para regenerar con el mismo PBF o actualizar con un extracto más reciente:

```bash
python3 -m pip install 'osmium==4.4.0'
curl --fail --location --output colombia.osm.pbf https://download.geofabrik.de/south-america/colombia-latest.osm.pbf
python3 scripts/build-map.py colombia.osm.pbf data/cali.json
```

`nodes` guarda pares latitud/longitud. Cada elemento de `roads` contiene la jerarquía visual de la vía, su sentido (`-1` inverso, `0` ambos, `1` directo) y los índices de sus nodos. Los campos `origin` y `destination` guardan los nodos elegidos cerca de las coordenadas de la Terminal y la Universidad. Los ríos se conservan como líneas separadas del grafo vial.
