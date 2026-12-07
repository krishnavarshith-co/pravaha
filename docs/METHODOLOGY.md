# Scientific & Decision Methodology — PRAVAHA

This document specifies the mathematical definitions, normalization mappings, missing-data policy, RainClock scheduling constraints, AI screening boundaries, and scientific limitations verified directly in [risk_engine.py](../first-flush/backend/app/risk_engine.py), [routers/risk.py](../first-flush/backend/app/routers/risk.py), [rainclock.py](../first-flush/backend/app/rainclock.py), and [routers/vision.py](../first-flush/backend/app/routers/vision.py).

---

## 1. Environmental Problem: Urban Coastal First Flush

During extended dry spells between rainfall events, single-use packaging films, bottles, wrappers, and fragmented plastics accumulate on urban streets and inside open stormwater drains (*nalas*), covered culverts, and catch basins. When an intense rainfall pulse begins, initial surface runoff mobilizes a disproportionate fraction of that accumulated mass before dilution or attenuation occurs—producing an acute downstream plastic surge toward coastal outfalls.

Reactive cleanup at beaches or bays occurs after material has already entered marine ecosystems, mixed with sediment and tidal currents, or drifted offshore. Conversely, dispatching crews blindly into drains during active storms creates severe drowning and runoff exposure hazards.

PRAVAHA addresses this operational gap through **time-bounded preventive interception**: tracking dry-period debris buildup, estimating storm onset lead windows, planning crew workloads within safety buffers, halting active-drain entry during unexpected rain, and auditing recovered mass back to photographic and partner-receipt evidence.

---

## 2. Illustrative Weighted Risk Scoring Engine (`v1.0-illustrative`)

> **Important Disclosure:** Risk scores (`0–100`) and category tiers (`low`, `moderate`, `high`, `critical`) are **illustrative heuristic prioritization indices**, not statistically calibrated flood depths or plastic-flux probabilities (`is_calibrated_probability: false`).

### 2.1 Factor Weights & Normalization (`risk_engine.py`)

| Factor Key ($i$) | Base Weight ($w_i$) | Normalization Rule ($f_i \in [0, 1]$) | Primary Data Source |
| --- | ---: | --- | --- |
| `rainfall_intensity` | `0.30` (30%) | $\min\left(\max\left(\frac{R}{50.0},\; 0\right),\; 1\right)$ where $R$ is mm/hr | Forecast or active rainfall input |
| `antecedent_dry_period` | `0.20` (20%) | $\min\left(\max\left(\frac{D}{30.0},\; 0\right),\; 1\right)$ where $D$ is dry days | Scenario / weather observation |
| `historical_plastic` | `0.20` (20%) | Discrete accumulation score clamped to $[0, 1]$ | Latest `submitted` `Observation` (`plastic_accumulation`) |
| `drainage_condition` | `0.15` (15%) | `0.7 * cond + 0.3 * baseline` (or structural `baseline` if no submitted observation exists) | Latest `submitted` `Observation` + `MonitoringLocation.drainage_type` |
| `land_use` | `0.15` (15%) | Lookup in `LAND_USE_SCORES` (fallback `0.50` if unknown) | `MonitoringLocation.land_use` |

**Categorical Lookup Tables (`risk_engine.py` & `routers/risk.py`):**

- **Plastic Accumulation (`PLASTIC_ACCUMULATION_SCORES`):** `none = 0.00`, `minimal = 0.15`, `light = 0.30`, `moderate = 0.52`, `heavy = 0.78`, `very_heavy = 0.95`.
- **Drainage Condition (`DRAINAGE_CONDITION_SCORES`):** `clear = 0.12`, `mostly_clear = 0.25`, `partially_blocked = 0.55`, `mostly_blocked = 0.80`, `fully_blocked = 1.00`.
- **Channel Structural Baseline (`DRAINAGE_TYPE_BASELINE`):** `open_nala = 0.75`, `open_channel = 0.65`, `junction = 0.55`, `covered_channel = 0.50`, `box_culvert = 0.45`, `outfall = 0.40`.
- **Land Use Exposure (`LAND_USE_SCORES`):** `market = 0.90`, `commercial = 0.85`, `residential_dense = 0.75`, `mixed = 0.70`, `industrial = 0.65`, `residential = 0.60`, `open = 0.30`, `park = 0.20`.

### 2.2 Formula & Missing-Data Policy

When a subset $A \subseteq \{1, \dots, 5\}$ of factors is available ($|A| \ge 1$), **PRAVAHA never imputes missing factors to `0`**. Instead, available weights are proportionally re-normalized:

$$
w_i^{\text{adj}} = \frac{w_i}{\sum_{j \in A} w_j}, \qquad
\text{Risk Score} = 100 \sum_{i \in A} w_i^{\text{adj}} \cdot f_i
$$

- **Completeness Metric:** $\text{completeness\_pct} = 100 \sum_{j \in A} w_j$.
- **All Missing ($A = \emptyset$):** Returns `total_risk_score = None`, `risk_category = None`, and explicit warnings (`completeness_pct = 0.0`).
- **Category Thresholds (`get_risk_category`):** `<= 25`: `low`; `<= 50`: `moderate`; `<= 75`: `high`; `> 75`: `critical`.

### 2.3 Reproducible Worked Examples (Mumbai Demo Forecast Baseline: `26.0 mm/hr`, `12.0 dry days`)

#### Example A — Complete Data (`5/5` factors, `100.0%` completeness): `MUM-DR-004` Worli Market Nala
1. **Rainfall (`w=0.30`):** $f_{\text{rain}} = 26.0 / 50.0 = 0.52 \implies \text{contribution} = 0.30 \times 0.52 \times 100 = 15.6$
2. **Antecedent Dry Period (`w=0.20`):** $f_{\text{dry}} = 12.0 / 30.0 = 0.40 \implies 0.20 \times 0.40 \times 100 = 8.0$
3. **Historical Plastic (`w=0.20`, `very_heavy`):** $f_{\text{plastic}} = 0.95 \implies 0.20 \times 0.95 \times 100 = 19.0$
4. **Drainage Condition (`w=0.15`, `mostly_blocked` `0.80` + `open_nala` `0.75`):**
   $f_{\text{drain}} = 0.7(0.80) + 0.3(0.75) = 0.56 + 0.225 = 0.785 \implies 0.15 \times 0.785 \times 100 = 11.775 \approx 11.8$
5. **Land Use (`w=0.15`, `market`):** $f_{\text{land}} = 0.90 \implies 0.15 \times 0.90 \times 100 = 13.5$
- **Total Score:** $15.6 + 8.0 + 19.0 + 11.775 + 13.5 = \mathbf{67.875 \rightarrow 67.9}$ (**`high`**, 0 missing warnings)

#### Example B — Missing Field Observations (`3/5` factors available, `65.0%` completeness): `MUM-DR-003` Dharavi Link Collector
In the seeded baseline, `MUM-DR-003` has only a `draft` walkover (`obs-demo-008`), not a `submitted` inspection:
- In `demo_seed.py` (`recompute_demo_risks`), `historical_plastic` and `drainage_condition` remain `None`, emitting two explicit `missing_data_warnings`.
- Available base weight sum: $0.30 + 0.20 + 0.15 = 0.65$ (`65.0%` completeness).
- Adjusted weights: $w_{\text{rain}}^{\text{adj}} = 0.30 / 0.65 \approx 0.4615$ (`24.0`), $w_{\text{dry}}^{\text{adj}} = 0.20 / 0.65 \approx 0.3077$ (`12.3`), $w_{\text{land}}^{\text{adj}} = 0.15 / 0.65 \approx 0.2308$ (`16.2` for `mixed = 0.70`).
- **Total Score:** $(0.4615 \times 0.52 + 0.3077 \times 0.40 + 0.2308 \times 0.70) \times 100 = \mathbf{52.5}$ (**`high`**, explicitly flagged incomplete).
- *(Note: On `POST /api/risk/calculate`, when a location lacks a submitted observation, `routers/risk.py` falls back to `DRAINAGE_TYPE_BASELINE` while appending a warning noting only structural type baseline was available.)*

---

## 3. RainClock Decision Engine (`rainclock.py`)

RainClock solves pre-storm multi-crew dispatch under operational time constraints using a deterministic greedy earliest-finish heuristic sorted descending by risk priority (`requires_human_approval: true`, `is_simulated: true`). It does **not** claim global combinatorial optimality across arbitrary routing graphs.

### 3.1 Constraints & Algorithm

1. **Pre-Rain Usable Window:**
   $$W_{\text{avail}} = \max\left(0,\; \frac{t_{\text{rain}} - t_{\text{now}}}{60}\right), \qquad W_{\text{usable}} = \max\left(0,\; W_{\text{avail}} - B_{\text{safety}}\right), \qquad B_{\text{safety}} = 15\text{ min}$$
2. **Safety Short-Circuit:** If `rainfall_active == True`, `demo_state.safety_lockout_active == True`, or $W_{\text{avail}} \le 15\text{ min}$, zero active-drain cleanings are scheduled and every station receives `safety_blocked: true`.
3. **Prioritized Greedy Assignment:** Sort monitored locations by descending `risk_score`. Skip nodes where `is_accessible == False`. Initialize $K$ crews (`Team-A`, `Team-B`, ...) at `elapsed_min = 0`.
4. **Earliest-Finish Crew Selection:** For each site:
   - Select crew with minimum `elapsed_min`.
   - Leg travel = location's depot travel (scaled proportionally by $\text{travel\_time\_min} / 20$ with a 5-min floor when customized) for a crew's first task, or inter-site `travel_time_min` afterward.
   - Task work = `inspection_duration_min + cleaning_duration_min` (default `25 + 55 = 80 min`).
   - If `elapsed_min + leg_travel + work <= W_usable`, assign task and update `elapsed_min`; otherwise mark deferred, checking whether a `25 min` inspection-only pass fits inside $W_{\text{usable}}$.

### 3.2 Reproducible Scheduling Example (Mumbai Forecast Baseline)

**Inputs:** `lead_hours = 3.5` ($W_{\text{avail}} = 210.0\text{ min}$, $W_{\text{usable}} = 195.0\text{ min}$), `num_teams = 2`, `inspection = 25 min`, `cleaning = 55 min`, `inter-site travel = 20 min`, `SAFETY_BUFFER_MIN = 15`.

| Rank | Station | Risk | Depot Travel | Assigned Crew | Elapsed Finish | Remaining Pre-Rain Margin | Outcome |
| ---: | --- | ---: | ---: | --- | ---: | ---: | --- |
| 1 | `MUM-DR-004` Worli Market Nala | `67.9` | `18 min` | `Team-A` | `98 min` (`18+80`) | `112.0 min` | **Feasible** |
| 2 | `MUM-DR-001` Bandra Bazaar Channel | `60.7` | `20 min` | `Team-B` | `100 min` (`20+80`) | `110.0 min` | **Feasible** |
| 3 | `MUM-DR-005` Mahim Causeway Screen | `53.2` | `15 min` | — | `98+20+80 = 198 min > 195` | — | **Deferred** (25m inspection feasible) |
| 4 | `MUM-DR-003` Dharavi Link Collector | `52.5` | `24 min` | — | `98+20+80 = 198 min > 195` | — | **Deferred** |
| 5 | `MUM-DR-002` Santacruz West Culvert | `45.7` | `20 min` | — | `98+20+80 = 198 min > 195` | — | **Deferred** |

**3-Strategy Comparison Output (`schedule_interventions`):**

| Strategy | Sites Attempted / Covered | High-Risk Covered | Addressed Risk Sum | Window Feasible? | Operational Tradeoff |
| --- | ---: | ---: | ---: | :---: | --- |
| Routine Fixed Rotation | `2` (`DR-001`, `DR-002`) | `1` | `106.4` | Yes | Visits fixed ID order; misses `MUM-DR-004` (`67.9`) |
| Unconstrained Risk-Only | `5` attempted (`2` fit safely) | `4` attempted | `280.0` (unbounded) | **No** | Ignores travel/window cutoffs; exposes crews during storm onset |
| RainClock Constrained | `2` (`DR-004`, `DR-001`) | `2` | `128.6` | **Yes** | Prioritizes highest risk safely achievable before rain onset (`+20.9%` risk score addressed vs fixed rotation) |

---

## 4. AI Screening vs. Deterministic Logic Boundaries

- **Where AI Is Used:** Optional image-assisted visual screening (`POST /api/vision/analyze/{id}`) sends a single stored observation photograph to Google Gemini (`gemini-2.5-flash`) when `GEMINI_API_KEY` is set or OpenAI (`gpt-4o-mini`) when `OPENAI_API_KEY` is set.
- **Prompt & Output Guardrails:** The backend prompt explicitly instructs the model never to claim polymer resin chemistry from RGB imagery and never to estimate kilograms. Responses are tagged `source: "ai_generated_requires_operator_review"` and require explicit operator confirmation via `PUT /api/observations/{id}/ai-review`.
- **When Credentials Are Unset:** `/api/vision/status` returns `available: false`; `/api/vision/analyze/{id}` sets `ai_review_status="unavailable"` cleanly and preserves manual categorization without fabricating synthetic AI detections.
- **Where AI Is NOT Used:** Risk calculation (`risk_engine.py`), RainClock crew scheduling (`rainclock.py`), safety lockout triggers (`forecast.py`, `demo.py`), and analytics aggregations (`analytics.py`) are deterministic rules/arithmetic—never machine learning.

---

## 5. Scientific Limitations

1. **Conceptual Catchment:** Coordinates, dimensions, and network edges represent a conceptual coastal drainage topology modeled for Mumbai-inspired demonstrations, not surveyed municipal GIS cadastres or Saint-Venant / SWMM hydraulic simulations.
2. **Weight Recovery vs. Ocean Diversion:** Measured and partner-verified kilograms quantify plastic removed from monitored drainage nodes prior to downstream transport; PRAVAHA does not equate collected drainage mass directly with verified marine load reduction without watershed flux mass-balance studies.
3. **Prototype Status:** All risk coefficients (`30/20/20/15/15`) and category thresholds require site-specific empirical calibration before operational municipal adoption.
