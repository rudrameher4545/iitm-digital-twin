# Research Sources & Licensing Inventory — IIT Madras 3D Digital Twin

**Target Reconstruction Date:** November 2026  
**Research Compilation Date:** 2026-11-21  
**Geographic Area:** Indian Institute of Technology Madras Main Campus, Guindy / Adyar, Chennai, Tamil Nadu, India (`12.9827°N–13.0067°N`, `80.2232°E–80.2436°E`)

---

## 1. Authoritative Geographic Vector & Boundary Sources

| # | Source | URL | Date Accessed | Geographic Coverage | License / Usage Terms | Limitations & Notes |
|---|---|---|---|---|---|---|
| 1 | **OpenStreetMap v0.6 Primary API Extract** | `https://api.openstreetmap.org/api/0.6/map?bbox=80.218,12.979,80.246,13.010` | 2026-11-21 | Complete IIT Madras campus + ~300 m surrounding buffer (36,391 OSM elements: 30,618 nodes, 5,613 ways, 160 relations) | **ODbL 1.0** (`© OpenStreetMap contributors`) | Primary vector source for campus boundary (`way/24730814`), 368 campus building polygons (incl. 23 multi-courtyard multipolygon relations), 777 road/footway ways, 10 water features, and 67 vegetation/sports ground polygons. Only 35 buildings carry explicit `building:levels` or `height` tags; post-2023 constructions (SSIH, NAC-III) lack digitized building polygons. |
| 2 | **OpenStreetMap Nominatim Geocoder** | `https://nominatim.openstreetmap.org/search?q=Indian+Institute+of+Technology+Madras` | 2026-11-21 | Campus outer polygon verification (`way/24730814`) | **ODbL 1.0** | Confirmed campus bounding box `[12.9826663, 13.0067032, 80.2231655, 80.2436005]` and exact `way/24730814` perimeter. |
| 3 | **Copernicus DEM GLO-90 via Open-Meteo Elevation API** | `https://api.open-meteo.com/v1/elevation` | 2026-11-21 | 42-point sample grid across IIT Madras (`12.982°N–13.008°N`, `80.222°E–80.245°E`) | **Copernicus DEM License (CC BY 4.0 / Open)** | Sampled surface elevations ranged from 5 m to 20 m ASL (mean 14.57 m). Because GLO-90 is a Digital Surface Model (DSM) rather than bare-earth LiDAR DTM, dense Guindy forest canopy introduces 8–12 m canopy bias; campus terrain is modeled on a consistent coastal plain datum to avoid artificial canopy hills. |

---

## 2. Official IIT Madras Maps & Institutional Archives

| # | Source | URL | Date Accessed | Geographic Coverage | License / Usage Terms | Limitations & Notes |
|---|---|---|---|---|---|---|
| 4 | **Official IIT Madras Campus Layout Map (As on 07-07-2021)** | `https://acr.iitm.ac.in/wp-content/uploads/2022/12/IIT-Map-FINAL-27-07-2021.pdf` | 2026-11-21 | Complete campus (grids A–O × 1–20), Academic, Hostel, Residential Zones | Institutional reference document (`© IIT Madras / KCUBE Consulting`); used strictly as non-redistributed analytical reference | Authoritative grid index for 40 academic/common facilities, 19 river-named hostels, 17 hostel-zone facilities, and 18 residential-zone hubs. Cross-referenced to verify OSM footprints and resolve 6 unnamed OSM academic/hostel polygons (SFC, Bio Tech Block 2, ESB Extension, Chemistry New Wing, Mathematics Annex, Sarayu Extension). Predates Feb 2022 Mandakini rebuild and Feb 2023 SSIH. |
| 5 | **IIT Madras Engineering Unit Historical Campus Map (As on 01-01-2014)** | `https://enggunit.iitm.ac.in/files/campusmap.pdf` | 2026-11-21 | Complete campus (grids A–O × 1–20) | Institutional reference document (`© IIT Madras Engineering Unit`) | Used for temporal change analysis between 2014 and 2021 (confirming addition of NAC-1, NAC-2, Tunga/Bhadra, Sabarmati, Nilgiri Mess, ESB Extension, Bio Tech Block 2, and Mandakini redevelopment). |
| 6 | **IIT Madras Heritage Centre Archives & Virtual Tours** | `https://heritage.iitm.ac.in/albums/iit-madras-campus-buildings` & `https://heritage.iitm.ac.in/virtual-tours/video-tours-of-campus` | 2026-11-21 | Administrative Block (c. 1968), Gajendra Circle (1963–present), Central Library, SAC (early 1980s), BSB | Institutional archival reference (`© IIT Madras Heritage Centre`); photos NOT scraped or hotlinked | Verified architectural chronology, storey counts (Admin Block 6–7 storeys, Central Library basement + 4 main storeys opened July 2000), and functional locations (Heritage Centre housed on ground floor of Admin Block). |
| 7 | **IIT Madras Official News & Infrastructure Announcements (2022–2026)** | `https://www.iitm.ac.in/` (and PIB / press announcements indexed via web search) | 2026-11-21 | Post-July 2021 campus developments | Public news / institutional announcements | Verified post-2021 status: Mandakini Hostel rebuilt as 9–10 storey GRIHA 4-star tower (inaugurated Feb 2022; mapped in OSM `relation/19968587` with `check_date=2026-06-30`); Sudha & Shankar Innovation Hub inaugurated Feb 28, 2023; Wadhwani School of Data Science & AI established Jan 2024; NAC-III tendered 2025; PPP PhD hostels groundbreaking June 2026. |

---

## 3. Freely Licensed Architectural Reference Photographs (Wikimedia Commons)

All reference photographs rendered inside the application's Building Inspector are sourced exclusively from **Wikimedia Commons** under open Creative Commons licenses, with explicit photographer attribution and direct source links. No restricted institutional photos, Google Street View imagery, or AI-generated architectural visuals are used.

| Building / Landmark | Wikimedia Commons File | License | Photographer / Creator | Verification Use |
|---|---|---|---|---|
| **Gajendra Circle** | `File:Gajedra Circle IITM.jpg` | CC BY-SA 4.0 | Sivahari | Verified striped curb, circular hedge, white fluted pedestal, pink-rimmed double lotus fountain, twin dark-grey elephants with emerald/gold cloths |
| **Main Gate** | `File:Facade of IIT Madras.jpg` | CC BY-SA 4.0 | Raydann | Verified maroon-brown granite central pylon, cream cornice, terracotta frieze, golden lettering & circular IITM emblem |
| **Himalaya Mess** | `File:Himalaya Students Mess.jpg` | CC BY-SA 4.0 | Anushis Patra | Verified 3-storey pale cream-yellow stucco facade, vertical concrete piers, terracotta roof trim, glazed central atrium, yellow louvered pergola & portico |
| **Student Activity Centre (SAC)** | `File:Student Activities Center, IIT Madras.jpg` | CC BY-SA 4.0 | Vaikoovery | Verified 2-level curved sandstone-buff facade, projecting fascia, horizontal clerestory glazing, cantilevered entry canopy |
| **Biotechnology / Biosciences** | `File:Bhupat and Jyoti Mehta School of Biosciences, IIT Madras.jpg` | CC BY-SA 4.0 | Vaikoovery | Verified 5-storey stepped mauve-slate-grey concrete monolith with blue-and-white pixelated ceramic mosaic panel |
| **Mandakini, Mahanadi & Tamiraparani Hostels** | `File:Mandakini Mahanadi Tamiraparani IITM Chennai May24 R16 07767.jpg` | CC BY-SA 4.0 | Timothy A. Gonsalves (May 2024) | Verified 9–10 storey cool blue-grey Mandakini with ochre-gold corner stair towers; verified 5-storey white Mahanadi/Tamiraparani with pyramidal stairwell roof pavilions and dense continuous forest canopy |
| **Brahmaputra Hostel** | `File:Brahmaputra Hostel.jpg` | CC BY-SA 3.0 | Milesandkilometrestogo | Verified classic courtyard hostel elevation |
| **Godavari Hostel** | `File:Godavari Hostel Entrance.jpg` | CC BY-SA 3.0 | Iqbalbaig.iitm | Verified hostel entrance architecture |
| **Jamuna Hostel** | `File:Jamuna Hostel.jpg` | CC BY-SA 4.0 | EnrichIndegi | Verified 4-storey courtyard hostel facade |
| **Sabarmati Hostel** | `File:Sabarmathi hostel2.jpg` | CC BY-SA 3.0 | Manoij | Verified ladies' hostel facade & color palette |
| **Central Workshop** | `File:Workshop (46178).jpg` | CC BY-SA 4.0 | EnrichIndegi | Verified industrial workshop bay structure |
| **Administrative Block (Heritage Centre)** | `File:Heritage Center1.jpg` | CC BY-SA 3.0 | Manoij | Verified Administrative Block heritage interior/ground floor reference |
| **Manohar C. Watsa Stadium** | `File:Manohar C Watsa Stadium IITM.jpg` | CC BY-SA 4.0 | Sivahari | Verified terracotta synthetic 8-lane athletics track & stadium |
| **Kendriya Vidyalaya IITM** | `File:K V iitm.jpg` | CC BY-SA 4.0 | Sivahari | Verified campus school building |

---

## 4. Licensed Optional Map & Satellite Reference Layers

| Layer | Tile Endpoint | License & Attribution | Notes |
|---|---|---|---|
| **OpenStreetMap Standard Reference Map** | `https://tile.openstreetmap.org/{z}/{x}/{y}.png` (proxied & 24h-cached via `/api/tiles/carto_map/...`) | `© OpenStreetMap contributors` (ODbL 1.0) | Stitched mathematically at Zoom 15 onto EPSG:32644 ground bounds for optional 2D map alignment verification underneath 3D geometry. (CARTO Voyager was retired during QA after returning API-key watermarks.) |
| **Copernicus Sentinel-2 Cloudless Satellite** | `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2021_3857/default/g/{z}/{y}/{x}.jpg` | **CC BY 4.0** (`Sentinel-2 cloudless by EOX IT Services GmbH`, modified Copernicus Sentinel data) | Open-access 10 m resolution satellite mosaic legally licensed with CORS support; aligned via EPSG:32644 tile corner transforms. |

---

## 5. Excluded / Restricted Sources

To comply strictly with licensing and anti-hallucination constraints, the following were **NOT** scraped, redistributed, or used to fabricate geometry:
- Proprietary Google Maps / Google Earth 3D tiles and Street View imagery.
- Proprietary commercial high-resolution aerial orthophotos (Maxar/Airbus/Nearmap).
- Unverified AI-generated architectural concept renderings.
