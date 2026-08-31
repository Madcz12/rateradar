# Technical and Functional Specifications: RateRadar
## Rate Predictor and Shipping Route Estimator (Logistics Focus)

### 1. Project Overview
**RateRadar** is an API platform and analytics dashboard designed for transport companies, last-mile operators, and bulk logistics agencies. It addresses the problem of inefficient variability in pricing and estimated times of arrival (ETAs). Operational costs—such as fuel, seasonal demand, weighing delays, and urban traffic—fluctuate constantly.

RateRadar implements **multidimensional forecasting** models and predictive analytics to accurately estimate the logistics cost of a route and the actual time required to complete it, based on historical context regarding the day, time, weather, and seasonality.

---

### 2. Software Architecture and Proposed Technology Stack

The core of RateRadar lies in its ability to process geographic variables cross-referenced with historical time-series data.

[Image of the machine learning model API architecture with geographic data routing input]

* **Frontend (Operations/Dispatch Dashboard):**
* **Technology:** React with Tailwind CSS.
* **Mapping:** Integration with **Mapbox GL JS** or **Leaflet** to visualize geographic routes color-coded by congestion levels or estimated cost variations.
* **Main Backend (Routing and History Engine):**
* **Technology:** Node.js (NestJS) or Laravel.
* **Database:** **PostgreSQL with the PostGIS extension** (essential for storing geospatial data, coordinates, route geometries, and delivery points).
* **Intelligence and Rate Prediction Service:**
* **Technology:** Python (FastAPI). * **Algorithms used:**
* Decision tree-based regression models (**XGBoost** or **LightGBM**) due to their excellent performance in handling mixed tabular features (coordinates, distances, time of day, weather conditions).
* Classic time-series models to predict the baseline fuel price trend.
* **External Integrations (Third-Party APIs):**
* Mapping API (OpenStreetMap/OSRM or Google Maps API) to calculate the baseline distance matrix.
* Historical/Current Weather API (OpenWeatherMap) to enrich the predictive model with weather data for the route at the time of simulation.

---

### 3. Functional Requirements (FR)

* **FR-01: Predictive Route Quoting Tool:** The user enters an origin and destination, selects a vehicle type (motorcycle, light truck, heavy truck), and the system returns the estimated price and optimal ETA for the coming hours or days.
* **FR-02: Cost Trend Dashboard:** Charts displaying historical rate fluctuations by geographic zone, along with trend forecast lines projecting average rates for the upcoming weeks.
* **FR-03: Dynamic Pricing Automation (Dynamic Pricing Engine):** Exposure of a public API endpoint allowing partner e-commerce platforms to consume the optimal rate calculated by the predictive model in real time.
* **FR-04: Fleet and Logistics Variable Management:** CRUD module for managing vehicle types, baseline fuel consumption, operator wages, and fixed operating costs per kilometer.
* **FR-05: Feedback / Retraining Module:** Interface for recording actual trip data upon completion (actual duration and actual cost incurred). The system compares the prediction against actual results to evaluate error metrics (MAE/RMSE) and continuously retrain the Python model. ---

### 4. Non-Functional Requirements (NFRs)

* **NFR-01: High Availability of the Quoting API:** The endpoint calculating e-commerce shipping rates must respond in under 300ms to prevent delays during the checkout process on clients' online stores.
* **NFR-02: Minimum Model Accuracy (KPI):** The predictive model for delivery times (ETA) must maintain an average error margin of less than 12% on standard urban routes.
* **NFR-03: Spatial Consistency:** The system must correctly handle standard global map projections (EPSG:4326 / EPSG:3857) to ensure the accuracy of map-based distance calculations.

---

### 5. Forecasting Model Logic (Input Variables)

To calculate rate and time predictions, the Python microservice compiles the route request and extracts the following variables (features) before processing them through the trained model:

1. **Temporal Variables:** Time of day (0–23), Day of the week (Monday–Sunday), Month of the year (seasonality related to holidays or commercial events like Black Friday).
2. **Geographic Variables:** Calculated total distance (km), number of critical turns/intersections, and historical delivery density in the destination zone.
3. **Variables of** l **Environment:** Weather conditions (clear, light rain, storm), historical traffic congestion index for that time slot.
4.  **Financial Variables:** Input price trends (fuel/tolls) calculated using simple exponential smoothing.
