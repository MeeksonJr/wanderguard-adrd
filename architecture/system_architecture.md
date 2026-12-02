# System Architecture & Technical Specification: WanderGuard-ADRD

## Pre-Emptive Dementia Wandering & Exit-Seeking Prediction via Wearable Kinematics, Spatial Digital Twins, and LLM-Orchestrated Caregiver Triage

**Principal Investigator / Author:** Mohamed Datt  
**Faculty Advisor:** Professor Ajay K. Gupta, Director of The Hands-On Lab  
**Institution:** Department of Computer Science, Old Dominion University (ODU), Norfolk, VA  
**Clinical & Regional Collaborators:** Macon & Joan Brock Virginia Health Sciences at ODU, Sentara Healthcare  

---

## 1. System Overview & Core Objectives

**WanderGuard-ADRD** is an edge-native, privacy-preserving cyber-physical system designed to solve one of the most fatal and taxing behavioral challenges in Alzheimer's Disease and Related Dementias (ADRD): **unobserved wandering, exit-seeking, and outdoor elopement.**

### The Core Problem:
- **Up to 60% of individuals with dementia** will wander at least once during their disease progression.
- **Mortality Risk:** If a wandering resident with dementia is not located within 24 hours, the mortality rate exceeds **54% to 61%** due to acute hypothermia, dehydration, falls, or vehicular collisions.
- **The Failure of Status-Quo Alarms:** Current commercial solutions (door contact magnetic switches, RFID ankle bracelets, infrared doorway beams) operate purely **reactively**. They only sound an alarm *after* the door has opened and the resident has physically breached the perimeter—at which point the resident is already on a flight of stairs or exiting into hazardous weather.
- **The Epidemic of Alarm Fatigue:** Static threshold-based alarms trigger false alarms at rates exceeding 80–95%, overwhelming nursing staff and leading to delayed intervention when genuine emergencies occur.

### The WanderGuard-ADRD Solution:
WanderGuard-ADRD transitions dementia monitoring from reactive intrusion detection to **predictive spatial and intent forecasting**. It accomplishes this through four tightly coupled layers:
1. **Interactive Spatial Digital Twin (Flutter / Web Canvas):** A 2D/3D facility floorplan interface enabling clinical staff to dynamically map and adjust safe, transition, and restricted exit zones.
2. **Multimodal Edge Kinematics (Commodity Smartwatch + RF):** Continuous low-latency fusion of 6-axis inertial motion units (IMU) and sub-meter indoor positioning (BLE 5.2 AoA / UWB).
3. **Pre-Emptive Trajectory & Egress Intent Forecasting:** Spatio-temporal deep learning and spatial Shannon entropy models that predict exit-seeking intention **30 to 60 seconds before arrival** at an egress threshold.
4. **Local LLM Clinical Triage & Contextual Alerting (ODU Local Compute):** On-premise quantized LLMs that synthesize continuous trajectory telemetry with Electronic Health Record (EHR) profiles to suppress false positives and deliver structured, actionable de-escalation guidance to nurses.

---

## 2. High-Level Architectural Diagram

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                 PHYSICAL ENVIRONMENT                                   │
│                                                                                        │
│   ┌──────────────────────────┐                      ┌──────────────────────────────┐   │
│   │ Patient Wearable Node    │                      │ Fixed Indoor RF Anchors      │   │
│   │ Commodity WearOS Watch   │                      │ (BLE 5.2 AoA / UWB Beacons)  │   │
│   │ - 6-Axis IMU (Acc/Gyro)  │                      │ - Corridor & Doorway Grid    │   │
│   │ - BLE / UWB Transceiver  │                      │ - Sub-meter Time-of-Flight   │   │
│   └────────────┬─────────────┘                      └──────────────┬───────────────┘   │
└────────────────┼───────────────────────────────────────────────────┼───────────────────┘
                 │ 20Hz IMU Kinematics                               │ 5Hz Spatial Position
                 ▼                                                   ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                             EDGE GATEWAY & SENSOR FUSION                               │
│                                                                                        │
│   ┌────────────────────────────────────────────────────────────────────────────────┐   │
│   │ Extended Kalman Filter (EKF) & Pedestrian Dead Reckoning (PDR) Engine           │   │
│   │ Fuses raw IMU step-vectors with RF trilateration -> Smooth (x, y, v, theta)     │   │
│   └────────────────────────────────────────┬───────────────────────────────────────┘   │
│                                            │                                           │
│   ┌────────────────────────────────────────┴───────────────────────────────────────┐   │
│   │ Biomechanical Gait Feature Extractor                                           │   │
│   │ - Stride-Time Variability (STV)        - Kinetic Energy Variance               │   │
│   │ - Turning Angular Velocity (omega)     - Agitation Index (CMAI Motor Score)    │   │
│   └────────────────────────────────────────┬───────────────────────────────────────┘   │
└────────────────────────────────────────────┼───────────────────────────────────────────┘
                                             │ Filtered Spatial & Gait Telemetry
                                             ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                        PREDICTIVE SPATIO-TEMPORAL AI ENGINE                            │
│                                                                                        │
│   ┌────────────────────────────────────┐    ┌──────────────────────────────────────┐   │
│   │ Spatial Shannon Entropy Engine     │    │ Spatio-Temporal Trajectory Forecaster│   │
│   │ Calculates grid cell occupancy     │    │ (BiLSTM-Attention / Transformer)     │   │
│   │ H_spatial = -Sum(p_i * log2(p_i))  │    │ Projects position 15s, 30s, 60s ahead│   │
│   │ Aimless Wandering vs Linear Pacing │    │ (x_hat_{t+k}, y_hat_{t+k})           │   │
│   └─────────────────┬──────────────────┘    └──────────────────┬───────────────────┘   │
│                     │                                          │                       │
│                     └───────────────────┬──────────────────────┘                       │
│                                         │                                              │
│                                         ▼                                              │
│   ┌────────────────────────────────────────────────────────────────────────────────┐   │
│   │ Dynamic Geofence Interception Evaluator                                        │   │
│   │ Evaluates dynamic ray intersection against restricted polygons & doors         │   │
│   │ Flags: Egress Intent Event if Time-to-Breach < 45 seconds                      │   │
│   └─────────────────────────────────────┬──────────────────────────────────────────┘   │
└─────────────────────────────────────────┼──────────────────────────────────────────────┘
                                          │ Pre-Emptive Alert Trigger + Telemetry
                                          ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                  ODU LOCAL LLM CLINICAL REASONING & TRIAGE ENGINE                      │
│                                                                                        │
│   ┌────────────────────────────────────────────────────────────────────────────────┐   │
│   │ Inputs: Spatial Telemetry + Trajectory Vectors + Patient EHR Clinical Profile  │   │
│   │ (Sundowning timeline, historical elopement triggers, calming prompts, mobility)│   │
│   ├────────────────────────────────────────────────────────────────────────────────┤   │
│   │ On-Premise Quantized LLM (Llama-3-8B-Instruct / Mistral-7B via vLLM/Ollama)    │   │
│   │ - Filters noise & suppresses false alarms (Alarm Fatigue Mitigation)           │   │
│   │ - Synthesizes root cause: (e.g., Sundowning Restlessness vs Intentional Exit)  │   │
│   │ - Formats prioritized JSON payload + Natural Language Caregiver Brief          │   │
│   └─────────────────────────────────────┬──────────────────────────────────────────┘   │
└─────────────────────────────────────────┼──────────────────────────────────────────────┘
                                          │ Structured Multi-Tier Action
                                          ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                        CLOSED-LOOP MULTI-TIER INTERVENTIONS                            │
│                                                                                        │
│   ┌───────────────────────────┐ ┌───────────────────────────┐ ┌──────────────────────┐ │
│   │ Tier 1: Automated Ambient │ │ Tier 2: Conversational AI │ │ Tier 3: Caregiver    │ │
│   │ - Soft directional sound  │ │ - Voice agent on speaker  │ │   Dispatch           │ │
│   │ - Re-orienting lighting   │ │   (Synergy with Elif's    │ │ - Flutter App Cockpit│ │
│   │ - Calming music prompt    │ │    Conversational Project)│ │ - Priority Push Alert│ │
│   └───────────────────────────┘ └───────────────────────────┘ └──────────────────────┘ │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Detailed Component Architecture

### 3.1 Spatial Digital Twin Interface (Nurse / Clinician Cockpit)
- **Framework:** Flutter (Desktop, Web, Tablet) backed by an SVG / HTML5 Canvas / Three.js 2D/3D rendering viewport.
- **Interactive Floorplan Layering:**
  - **Base Map:** Architectural floorplan of the assisted living unit or domestic home.
  - **Dynamic Polygon Drawing Tools:** Clinical staff can click and drag to designate:
    - `SAFE_ZONE`: Bedrooms, dining area, recreation rooms.
    - `TRANSITION_ZONE`: Corridors, lobbies, elevator landings.
    - `RESTRICTED_EGRESS_ZONE`: Fire exit doors, emergency stairwells, utility rooms, exterior perimeter doors.
  - **Contextual Schedule & Door States:** Nurses can toggle individual doors between `PERMITTED` (e.g., during daytime escorted walks) and `RESTRICTED` (e.g., 7:00 PM to 7:00 AM nocturnal sundowning windows).
  - **Live Resident Trajectory Rendering:** Displays real-time location $(x_t, y_t)$, historical motion tail (past 5 minutes), and the **predicted future trajectory cone** ($\hat{x}_{t+30s}, \hat{y}_{t+30s}$).

### 3.2 Dual-Tier Pre-Emptive AI Engine

#### Mathematical Formulations:
1. **Dynamic Geofence Boundary Buffer:**
   Rather than a static physical line at the door, the dynamic boundary $B(t)$ expands toward the patient based on their instantaneous approach velocity $v(t)$:
   $$d_{\text{trigger}}(t) = d_0 + v(t) \cdot \Delta t_{\text{intervene}}$$
   Where $d_0$ is the minimum buffer radius (e.g., 1.5 meters) and $\Delta t_{\text{intervene}}$ is the required caregiver warning lead time (e.g., 30 seconds).

2. **Spatial Shannon Entropy ($H_{\text{spatial}}$):**
   Used to objectively differentiate between **aimless benign wandering** and **goal-directed exit-seeking**:
   $$H_{\text{spatial}} = -\sum_{i=1}^{M} p_i \log_2(p_i)$$
   Where $p_i$ is the empirical probability that the resident occupies spatial grid cell $i$ within sliding window $W$.
   - **High Entropy ($H_{\text{spatial}} \to \log_2 M$):** The resident is meander-wandering across many room cells without directional focus.
   - **Low Entropy with High Velocity:** The resident is exhibiting repetitive linear pacing or a direct ballistic vector toward an egress threshold.

3. **Trajectory Prediction Model:**
   - Input: Sequence of state vectors $S_{t-K:t} = [x_\tau, y_\tau, \dot{x}_\tau, \dot{y}_\tau, \omega_\tau, a_\tau]_{\tau=t-K}^{t}$.
   - Architecture: Bidirectional LSTM with Temporal Self-Attention or Spatio-Temporal Graph Convolutional Network (ST-GCN).
   - Output: Probability density over future coordinates $\hat{P}(S_{t+1:t+T})$.

### 3.3 ODU Local LLM Clinical Reasoning & Triage
- **Host Infrastructure:** Local inference hosted on ODU Computer Science Hands-On Lab infrastructure / ODU Turing GPU cluster.
- **Model:** Quantized Llama-3-8B-Instruct (4-bit GPTQ/AWQ via vLLM or Ollama), achieving inference latency $< 300\text{ ms}$.
- **HIPAA Compliance:** 100% on-premise execution with zero PHI (Protected Health Information) sent to commercial third-party cloud APIs.
- **Context Injection Prompt:**
  ```json
  {
    "patient_id": "RES-104",
    "name": "Robert M.",
    "age": 79,
    "cognitive_impairment": "Moderate Alzheimer's Disease (FAST Stage 6a)",
    "current_telemetry": {
      "location": "North Corridor - 4.2m from Fire Exit B",
      "velocity": "1.15 m/s",
      "heading_degrees": 12,
      "spatial_entropy": 1.42,
      "pacing_duration_min": 18,
      "agitation_index": 7.4
    },
    "trajectory_prediction": {
      "predicted_breach_target": "Fire Exit B",
      "time_to_breach_sec": 34,
      "breach_confidence": 0.91
    },
    "clinical_profile": {
      "sundowning_pattern": "Paces between 4:30 PM and 6:30 PM seeking former workplace",
      "prior_elopements": 2,
      "soothing_cues": "Enjoys discussing vintage automobiles; responds warmly to nurse Sarah"
    }
  }
  ```
- **Generated LLM Triage Output:**
  ```json
  {
    "alert_tier": "LEVEL_3_URGENT_EGRESS_INTENT",
    "lead_time_seconds": 34,
    "target_hazard": "North Corridor Fire Exit B",
    "clinical_summary": "Resident Robert M. is exhibiting rapid linear pacing toward Fire Exit B at 1.15 m/s, consistent with his documented sundowning cycle. Estimated exit breach in 34 seconds.",
    "recommended_intervention": "Dispatch Nurse Sarah immediately. Approach calmly from the front, avoid physical restraint, and redirect attention using his automobile hobby interest.",
    "trigger_conversational_subsystem": true
  }
  ```

---

## 4. Hardware Bill of Materials (BOM) & Prototyping Budget

| Item # | Component Description | Purpose / Role | Qty | Unit Cost (USD) | Total Cost (USD) |
| :---: | :--- | :--- | :---: | :---: | :---: |
| 1 | **TicWatch Pro 5 / Samsung Galaxy Watch 6** | Patient WearOS wrist node: 6-axis IMU, BLE 5.3, haptic engine | 2 | \$199.99 | \$399.98 |
| 2 | **Qorvo DWM3001CDK UWB Evaluation Kit** | Sub-30cm RF positioning transceivers (Channel 5/9 AoA/TWR) | 4 | \$29.50 | \$118.00 |
| 3 | **Minew G1 BLE 5.0 / 5.2 Gateway Hub** | Fixed ceiling/wall anchor for RSSI & AoA angle vector ingestion | 4 | \$45.00 | \$180.00 |
| 4 | **Raspberry Pi 5 (8GB) Edge Gateway** | Local PDR sensor fusion, EKF computation, and local MQTT broker | 2 | \$80.00 | \$160.00 |
| 5 | **Google Coral USB Edge TPU** | Quantized TFLite trajectory inference acceleration (4 TOPS) | 2 | \$59.99 | \$119.98 |
| 6 | **Total Hardware Prototyping Budget** | Complete deployable lab testbed | - | - | **\$977.96** |

---

## 5. Summary of Novel Contributions
1. **Pre-Emptive Forecasting vs. Reactive Alarms:** Moves the detection horizon from $0\text{ seconds}$ (post-door-opening) to **$30\text{--}60\text{ seconds}$ prior to breach**, providing caregivers with actionable intervention time.
2. **Interactive Spatial Digital Twin:** Empowers non-technical clinical nursing staff to dynamically draw, modify, and schedule geofence zones via an intuitive Flutter canvas.
3. **Entropy-Gait Fusion:** Integrates micro-biomechanical gait instability (cadence, STV) with macro-spatial Shannon entropy to eliminate false alarms caused by benign pacing.
4. **LLM-Mediated Contextual Caregiver Triage:** Solves the clinical epidemic of alarm fatigue through local, privacy-compliant LLMs that turn sensor data into actionable human-in-the-loop clinical briefs.
5. **Seamless Collaborative Hand-Off:** Directly bridges into Elif Akel's Conversational AI intervention platform to automate acoustic de-escalation before physical caregiver arrival.
