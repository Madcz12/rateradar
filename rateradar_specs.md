# Especificaciones Técnicas y Funcionales: RateRadar
## Predictor de Tarifas y Estimación de Rutas de Envío (Enfoque Logística)

### 1. Descripción General del Proyecto
**RateRadar** es una plataforma API y panel analítico diseñado para empresas de transporte, operadores de última milla y agencias de logística masiva. El principal problema que resuelve es la variabilidad ineficiente de los precios y los tiempos estimados de entrega (ETA). Los costos operativos (combustible, demanda estacional, demoras en peajes y tráfico urbano) fluctúan constantemente.

RateRadar implementa modelos de **forecasting multidimensional** y análisis predictivo para estimar de forma precisa el costo logístico de una ruta y el tiempo real que tomará completarla según el contexto histórico del día, hora, clima y estacionalidad del año.

---

### 2. Arquitectura de Software y Stack Tecnológico Propuesto

El núcleo de RateRadar reside en la capacidad de procesar variables geográficas cruzadas con datos de series temporales históricas.

[Image of machine learning model API architecture with geographic data routing input]

* **Frontend (Panel Operativo / Despacho):**
    * **Tecnología:** React con Tailwind CSS.
    * **Mapeo:** Integración con **Mapbox GL JS** o **Leaflet** para visualizar las rutas geográficas coloreadas según el nivel de congestión o variación de costo estimado.
* **Backend Principal (Motor de Rutas e Historial):**
    * **Tecnología:** Node.js (NestJS) o Laravel.
    * **Base de Datos:** **PostgreSQL con la extensión PostGIS** (vital para el almacenamiento de datos geoespaciales, coordenadas, geometrías de rutas y puntos de entrega).
* **Servicio de Inteligencia y Predicción de Tarifas:**
    * **Tecnología:** Python (FastAPI).
    * **Algoritmos Utilizados:**
        * Modelos de regresión basada en árboles de decisión (**XGBoost** o **LightGBM**) debido a su excelente rendimiento manejando características tabulares mixtas (coordenadas, distancias, horas del día, condiciones climáticas).
        * Modelos de series temporales clásicos para predecir la tendencia base del precio del combustible.
* **Integraciones Externas (APIs de Terceros):**
    * API de Mapas (OpenStreetMap / OSRM o Google Maps API) para calcular la matriz de distancias base.
    * API de Clima Histórico/Actual (OpenWeatherMap) para enriquecer el modelo predictivo con datos meteorológicos de la ruta en el momento de la simulación.

---

### 3. Requerimientos Funcionales (RF)

* **RF-01: Cotizador Predictivo de Rutas:** El usuario ingresa un punto de origen y un punto de destino, selecciona un tipo de vehículo (moto, camión ligero, camión pesado) y el sistema devuelve el precio estimado y el ETA óptimo para las próximas horas o días.
* **RF-02: Dashboard de Tendencias de Costos:** Gráficos que muestran las fluctuaciones históricas de tarifas por zonas geográficas y líneas de tendencia forecasting que proyectan las tarifas promedio para las siguientes semanas.
* **RF-03: Automatización de Precios Dinámicos (Dynamic Pricing Engine):** Exposición de un endpoint de API público para que plataformas e-commerce asociadas consuman en tiempo real la tarifa óptima calculada por el modelo predictivo.
* **RF-04: Gestión de Flota y Variables Logísticas:** Módulo CRUD para administrar tipos de vehículos, consumo base de combustible, sueldos de operarios y costos operativos fijos por kilómetro.
* **RF-05: Módulo de Feedback / Re-entrenamiento:** Interfaz para registrar los datos reales del viaje una vez finalizado (tiempo real que tardó y costo real incurrido). El sistema compara la predicción con la realidad para evaluar la métrica de error (MAE/RMSE) y re-entrenar el modelo de Python de manera continua.

---

### 4. Requerimientos No Funcionales (RNF)

* **RNF-01: Alta Disponibilidad de la API de Cotización:** El endpoint que calcula las tarifas de envío para e-commerce debe responder en menos de 300ms para evitar retrasos en el checkout de las tiendas virtuales de los clientes.
* **RNF-02: Precisión Mínima del Modelo (KPI):** El modelo predictivo de tiempos de entrega (ETA) debe mantener un margen de error promedio inferior al 12% en rutas urbanas estándar.
* **RNF-03: Consistencia Espacial:** El sistema debe manejar correctamente proyecciones cartográficas mundiales estándar (EPSG:4326 / EPSG:3857) para garantizar la exactitud del cálculo de distancias sobre el mapa.

---

### 5. Lógica del Modelo de Forecasting (Variables de Entrada)

Para calcular la predicción de tarifa y tiempo, el microservicio de Python compila la solicitud de la ruta y extrae las siguientes variables (features) antes de procesarlas en el modelo entrenado:

1.  **Variables Temporales:** Hora del día (0-23), Día de la semana (Lunes-Domingo), Mes del año (Estacionalidad vacacional o comercial como Black Friday).
2.  **Variables Geográficas:** Distancia total calculada (km), Número de giros/intersecciones críticas, Densidad de entregas históricas en la zona de destino.
3.  **Variables del Entorno:** Estado meteorológico (despejado, lluvia ligera, tormenta), Índice histórico de congestión de tráfico en esa ventana horaria.
4.  **Variables Financieras:** Tendencia del precio de los insumos (combustible/peajes) calculada mediante suavizado exponencial simple.
