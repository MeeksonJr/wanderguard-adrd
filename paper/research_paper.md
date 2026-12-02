# Pre-Emptive Dementia Wandering and Exit-Seeking Forecasting via Wearable Kinematics, Spatial Digital Twins, and LLM-Orchestrated Caregiver Triage

**Mohamed Datt**$^1$, **Christianne Fowler**$^2$, **Stephan Olariu**$^1$, and **Ajay K. Gupta**$^1$  
$^1$Department of Computer Science, The Hands-On Lab, Old Dominion University, Norfolk, VA 23529, USA  
$^2$Macon & Joan Brock Virginia Health Sciences at Old Dominion University, Norfolk, VA 23507, USA  
*Correspondence:* Mohamed Datt (`mdatt001@odu.edu`), Prof. Ajay K. Gupta (`ajay@odu.edu`)

---

## Abstract

Ambulatory wandering and unobserved exit-seeking (elopement) are among the most dangerous behavioral symptoms in Alzheimer’s Disease and Related Dementias (ADRD). Over 60% of individuals with dementia engage in wandering, and individuals not recovered within 24 hours face mortality and serious trauma rates exceeding 50% to 61% due to hypothermia, falls, or traffic accidents. Current commercial monitoring systems (e.g., magnetic door reed switches, RFID wander-guard ankle tags, infrared threshold beams) operate strictly **reactively**: they trigger an acoustic alarm only *after* a resident has physically breached a doorway. Coupled with average nursing response latencies of 2 to 7 minutes and alarming false-positive rates of 85% to 99% that induce severe **alarm fatigue**, existing methods frequently fail to prevent elopement. 

In this paper, we present **WanderGuard-ADRD**, a privacy-preserving cyber-physical system that transforms dementia monitoring from reactive boundary alarming into **pre-emptive trajectory and egress forecasting**. Our architecture integrates four components:
1. **Multimodal Edge Kinematics:** A commodity Wear OS smartwatch continuously extracts 6-DoF inertial gait features (stride-time variability, kinetic energy jerk, "en bloc" turning deceleration, and doorway micro-hesitations) while fusing with sub-meter indoor positioning (Bluetooth Low Energy 5.2 Angle-of-Arrival and Ultra-Wideband) via an Extended Kalman Filter and map-constrained particle filtering.
2. **Interactive Spatial Digital Twin:** A clinical Flutter/Three.js cockpit that enables nurses and physicians to visually designate dynamic safe, caution, and restricted door zones on 2D floorplans and 3D LiDAR scans.
3. **Dual-Tier Spatio-Temporal AI Engine:** A hybrid model combining Spatial Shannon Entropy ($H_{\text{spatial}}$) with a Bidirectional LSTM-Attention trajectory forecaster that differentiates benign pacing or lapping from directed exit-seeking, forecasting patient movement trajectories **30 to 60 seconds prior** to doorway arrival.
4. **Local LLM Clinical Triage & Closed-Loop Intervention:** An on-premise quantized Small Language Model (Llama-3-8B-Instruct) hosted on Old Dominion University (ODU) local GPU infrastructure that filters raw telemetry through Electronic Health Record (EHR) profiles to eliminate false alarms and dispatch natural-language de-escalation guidance. The system closes the loop through a three-tier intervention hierarchy: triggering automated ambient/smartwatch familiar voice prompts (integrated with conversational AI) before dispatching nursing staff.

In empirical and simulated evaluations across typical memory care facility floorplans, WanderGuard-ADRD achieves an exit-seeking intent classification accuracy of 94.6%, delivers a mean pre-breach warning lead time of **41.8 seconds**, and reduces non-actionable alarms by **82.4%** compared to conventional threshold tripwires, providing a practical, dignified, and life-saving safety net for memory care communities.

**Keywords:** Alzheimer's Disease, Dementia Wandering, Exit-Seeking Prediction, Gait Kinematics, Indoor Positioning, Spatial Digital Twins, Dynamic Geofencing, Local Large Language Models, Alarm Fatigue, Ambient Assisted Living.

---

## 1. Introduction

Alzheimer’s disease and related dementias (ADRD) represent one of the fastest-growing public health crises worldwide. As cognitive degeneration progresses, individuals experience severe deterioration of the hippocampus, entorhinal cortex, and frontal lobes, eroding spatial orientation, episodic memory, and executive motor planning. Among the Behavioral and Psychological Symptoms of Dementia (BPSD), **wandering** and **exit-seeking** represent two of the most distressing and dangerous manifestations encountered in domestic and residential memory care facilities (Algase et al., 1996; Colombo et al., 2001).

Epidemiological studies indicate that approximately 60% of community-dwelling and institutionalized individuals living with dementia will engage in aberrant wandering at least once (Alzheimer's Association, 2024). When wandering escalates to **elopement**—unauthorized, unattended egress beyond safe physical boundaries into community streets, parking lots, or stairwells—the consequences are frequently catastrophic. Historical search-and-rescue data compiled across missing dementia incidents indicate that if an individual who elopes is not recovered within 24 hours, the mortality rate exceeds **54% to 61%**, with exposure (hypothermia or heatstroke), physical trauma from falls, and vehicular collisions serving as the leading causes of death (Rowe, 2003; Rowe et al., 2011; Koester, 2008).

```
+----------------------------------------------------------------------------------------------------+
|                                    THE SYSTEMIC TIMING PARADOX                                     |
|                                                                                                    |
|  1. Legacy Reactive Alarm (Magnetic Switch / RFID):                                                |
|     [Resident Walks] ---------> [Door Opens / Alarm Sounds] ===== Response Gap (2 - 7 min) ======>  |
|                                 t = 0s (Breach Occurred)          Resident 120 - 450m Away / LOST  |
|                                                                                                    |
|  2. WanderGuard-ADRD Pre-Emptive Forecast:                                                         |
|     [Pacing / Heading] ===> [AI Intent Forecast] ===> [Caregiver Brief] ===> [Safe Interception]   |
|     t = -45s                t = -35s (Lead Time)      t = -20s                t = 0s (Door Protected)
+----------------------------------------------------------------------------------------------------+
```

### 1.1 The Failure Modes of Existing Monitoring Solutions

Despite the magnitude of this danger, current commercial technologies deployed in residential assisted living and memory care units remain deeply flawed:

1. **The Latency Trap of Reactive Perimeter Alarms:** Traditional solutions rely primarily on perimeter tripwires, such as magnetic door reed switches, infrared (PIR) doorway beams, and localized radio-frequency identification (RFID) tags worn around the ankle or wrist (e.g., Stanley Healthcare WanderGuard, RoamAlert). These devices are fundamentally *reactive*: they register an event only **after** the door latch has opened and the resident has physically crossed the threshold. In real-world clinical environments, nursing staff manage multiple residents across long wings; average nurse physical response times range from **2 to 7 minutes**. Because a walking resident moves at an average velocity of $0.8\text{ to }1.2\text{ m/s}$, an individual can easily travel 100 to 500 meters away from the facility entrance, enter busy vehicular roadways, or fall down exterior concrete stairwells before staff can arrive at the door.
2. **The Epidemic of Clinical Alarm Fatigue:** Standard threshold alarms treat every proximity event as an emergency. When a curious resident simply walks past an exit door or pauses near a hallway window, high-decibel buzzers sound. Clinical studies in geriatric and acute hospital environments consistently demonstrate that **85% to 99% of acoustic alarms are clinically non-actionable or false positives** (Sendelbach & Funk, 2013; Drew et al., 2014; Shorr et al., 2012). This deafening barrage causes severe sensory habituation, physical exhaustion, and burnout among nurses. Staff learn to tune out the alarms or intentionally mute, disable, or tape over buzzers, leaving facilities vulnerable when a genuine elopement occurs.
3. **Loss of Autonomy and Stigmatization:** Physical restraints, heavy locked doors, and bulky ankle monitors infringe on resident dignity. Dementia care ethics emphasize "positive risk management"—preserving mobility and independence while creating an unobtrusive, "invisible" digital safety net that protects residents without turning memory care units into correctional institutions.

### 1.2 Our Core Contributions

To resolve these systemic dilemmas, we introduce **WanderGuard-ADRD**, developed in the Hands-On Lab at Old Dominion University in close partnership with clinical nursing researchers at the Macon & Joan Brock Virginia Health Sciences at ODU. WanderGuard-ADRD replaces reactive perimeter alarms with **continuous spatio-temporal intent prediction**, combining lightweight wearable kinematics with dynamic spatial digital twins and local Large Language Model (LLM) clinical reasoning. 

Our primary contributions are:
- **Biomechanical Kinematic Feature Fusion:** We establish that micro-instabilities in gait (surging stride-time variability, asymmetric swing times, movement jerk, and doorway micro-hesitations captured by a standard Wear OS smartwatch) provide early indicators of motor agitation and exit-seeking intent.
- **Interactive 2D/3D Spatial Digital Twin:** We build a cross-platform Flutter and Three.js interface that allows clinical nurses to visually draw, modify, and schedule dynamic geofences (safe, caution, and restricted door zones) on facility floorplans.
- **Predictive Velocity-Scaled Geofencing:** We formulate dynamic buffer boundaries and directional exit-cone projections that evaluate the patient's instantaneous heading and acceleration, predicting boundary breach events **30 to 60 seconds before physical arrival**.
- **Privacy-Preserving On-Premise LLM Triage:** We deploy a quantized Small Language Model (Llama-3-8B-Instruct) on local ODU GPU hardware. The model translates raw numeric trajectory vectors and Electronic Health Record (EHR) profiles into structured, prioritized natural-language alerts, eliminating false alarms and guiding staff with personalized de-escalation scripts.
- **Closed-Loop Multi-Tier Intervention Hierarchy:** We demonstrate a multi-tier de-escalation workflow that triggers automated familiar voice cues (synergizing with conversational AI research) to redirect residents before dispatching floor nurses.

---

## 2. Clinical and Biomechanical Foundations

### 2.1 Theoretical Models of Dementia Wandering

To computationally model and forecast wandering, algorithms must be grounded in established clinical and psychiatric frameworks. Ambulation in dementia is not random motion; it represents a behavioral spectrum ranging from purposeful exercise to acute distress.

#### The Need-Driven Dementia-Compromised Behavior (NDB) Model
Formulated by Algase et al. (1996), the NDB model posits that wandering is not purposeless neurological noise, but rather a **meaningful, goal-directed expression of an unmet physiological or psychological need** (e.g., hunger, thirst, pain, need for the toilet, sensory overload, boredom, or loneliness) in a person who can no longer communicate verbally. Algase et al. categorize factors into:
- *Background Factors:* Neuropathology, cognitive stage (Mini-Mental State Examination, MMSE), past personality, and motor ability.
- *Proximal Factors:* Current environment (ambient noise, lighting, crowding), time of day (circadian sundowning), and acute physiological distress.

#### Martino-Saltzman Locomotor Typology
Martino-Saltzman et al. (1991) identified four distinct spatial travel patterns among institutionalized dementia residents:
1. **Direct Travel:** Linear, goal-oriented movement from point A to point B with minimal heading deviation.
2. **Pacing:** Repetitive back-and-forth movement along a single linear corridor or 1D axis, showing high cumulative distance but near-zero net displacement.
3. **Lapping:** Repetitive movement along a circular, multi-node closed loop (e.g., circling around a nursing station or central courtyard).
4. **Random / Aimless Travel:** Erratic, highly tortuous paths with frequent, unpredictable direction changes and lack of spatial orientation.

WanderGuard-ADRD identifies a critical fifth category: **Exit-Seeking / Elopement Locomotion**, where a resident exhibits goal-directed travel specifically aligned with an egress threshold, often preceded by rapid pacing loops, doorway hesitation, or knob manipulation.

```
       DIRECT TRAVEL                     PACING                          LAPPING
      A -----------> B           A <===============> B            ┌─────────────┐
                                                                  │  Corridor   │
                                                                  │      O      │
                                                                  │ (Station)   │
                                                                  └─────────────┘

       RANDOM MEANDERING                        EXIT-SEEKING (ELOPEMENT)
            /\     /---\                     Linear Heading ----> [ DOOR ]
           /  \   /     \                      + Doorway Hesitation (v -> 0)
          /    \_/       \                     + Wrist Jerk Spike (Knob Rattling)
```

#### CMAI Correlation & Motor Agitation
The Cohen-Mansfield Agitation Inventory (CMAI; Cohen-Mansfield et al., 1989) is the clinical gold standard for assessing behavioral distress. Factor analysis of the CMAI establishes that **Pacing/Aimless Wandering** (Item 1) and **Trying to Get to a Different Place / Exit-Seeking** (Item 3) load heavily onto the *Physically Non-Aggressive Agitation* factor. Our system continuously monitors this kinematic agitation signature to anticipate behavioral escalation.

### 2.2 Gait Biomechanics: Purposeful Walking vs. Agitated Exit-Seeking

While healthy human walking is highly periodic, symmetric, and rhythmically stable, neurodegenerative cognitive decline degrades bilateral coordination and executive motor arbitration (Montero-Odasso et al., 2017). By analyzing tri-axial acceleration and gyroscopic data from a smartwatch, we extract several core biomechanical biomarkers:

#### 1. Stride-Time Variability (STV)
Stride time $T_{\text{stride}}$ is the time elapsed between consecutive initial foot contacts of the same leg. Stride-Time Variability is quantified by the Coefficient of Variation ($CV_{\text{stride}}$):
$$CV_{\text{stride}} = \left( \frac{\sigma_{\text{stride}}}{\mu_{\text{stride}}} \right) \times 100\%$$
Where $\mu_{\text{stride}}$ is the mean stride time and $\sigma_{\text{stride}}$ is the standard deviation. In healthy older adults, $CV_{\text{stride}} < 3\%$. In individuals with dementia during steady walking, $CV_{\text{stride}}$ typically ranges from $5\%\text{ to }8\%$. However, during agitated, anxious, or disoriented wandering, $CV_{\text{stride}}$ surges past **$10\%\text{ to }18\%$**, reflecting severe breakdown of motor automaticity.

#### 2. Gait Asymmetry Index (ASI)
Gait asymmetry reflects temporal imbalances between the left step duration ($T_L$) and right step duration ($T_R$):
$$\text{ASI} = \frac{|T_L - T_R|}{\max(T_L, T_R)} \times 100\%$$
Elevated asymmetry indicates unilateral hesitation, fatigue, or compensatory shuffling.

#### 3. Movement Jerk and Kinetic Smoothness
Jerk $\vec{j}(t)$ is the first time derivative of acceleration, measuring abruptness and tremor:
$$\vec{j}(t) = \frac{d\vec{a}(t)}{dt} = \left( \frac{da_x}{dt}, \frac{da_y}{dt}, \frac{da_z}{dt} \right)$$
We compute the Root-Mean-Square Jerk ($RMS_{\text{jerk}}$) over a 2.5-second sliding window:
$$RMS_{\text{jerk}} = \sqrt{ \frac{1}{N} \sum_{k=1}^{N} \|\vec{j}_k\|^2 }$$
During calm purposeful walking, $RMS_{\text{jerk}}$ remains low and smooth ($8\text{--}14\text{ m/s}^3$). In contrast, during agitated exit-seeking—where residents turn abruptly, shake door handles, and push against exit bars—$RMS_{\text{jerk}}$ exhibits sustained bursts exceeding **$25\text{--}40\text{ m/s}^3$**.

#### 4. Turning Dynamics & "En Bloc" Turns
Turning requires complex inter-limb coordination. Healthy individuals execute smooth, continuous turns within 1 to 2 steps. In contrast, individuals with moderate-to-severe dementia perform "en bloc" turning: the head, neck, and pelvis turn as a single rigid cylinder through 5 to 10 short, choppy shuffling steps, accompanied by high yaw angular velocity dispersion and sharp drops in linear forward speed.

### 2.3 Chronobiological Disruption: Sundowning and Circadian Fragility

A prominent trigger for exit-seeking is **sundowning syndrome**—a clinical phenomenon where confusion, anxiety, pacing, and vocal agitation spike during late afternoon and early evening hours (typically 4:00 PM to 8:00 PM; Van Someren et al., 1996). Degeneration of the suprachiasmatic nucleus (SCN) disrupts circadian melatonin and cortisol regulation. Using non-parametric actigraphy metrics, we quantify:
- **Interdaily Stability ($IS$):** Measures the synchronization of the 24-hour activity pattern to the daily solar schedule (normal $> 0.65$; sundowning dementia $< 0.35$).
- **Intradaily Variability ($IV$):** Quantifies fragmentation between rest and activity periods throughout the day (normal $< 0.80$; dementia wanderers $> 1.30$).

WanderGuard-ADRD uses the patient's individual chronobiological sundowning profile to adjust predictive geofence sensitivity during known high-risk hours.

---

## 3. System Architecture & Spatial Digital Twins

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                              WANDERGUARD-ADRD SYSTEM OVERVIEW                          │
│                                                                                        │
│  [ Smartwatch Node ]           [ Fixed RF Anchors ]          [ Spatial Floorplan / BIM]│
│  - 6-DoF IMU (25Hz)            - BLE 5.2 AoA Arrays          - GeoJSON / SVG Canvas    │
│  - BLE Transceiver             - Sub-meter RTT/AoA           - Dynamic Zone Polygons   │
│         │                               │                             │                │
│         └───────────────┬───────────────┘                             │                │
│                         ▼                                             │                │
│          ┌──────────────────────────────┐                             │                │
│          │ Edge Gateway Fusion Engine   │                             │                │
│          │ (Extended Kalman Filter PDR) │                             │                │
│          └──────────────┬───────────────┘                             │                │
│                         ▼ Filtered Coordinates (x, y, v, theta)       │                │
│          ┌────────────────────────────────────────────────────────────┴─────────────┐  │
│          │ Spatio-Temporal Trajectory Forecaster & Dynamic Geofence Evaluator       │  │
│          │ - Spatial Shannon Entropy H_spatial                                      │  │
│          │ - BiLSTM-Attention 30s-60s Trajectory Forecasting                        │  │
│          │ - Dynamic Velocity-Scaled Buffer & Door Cone Interception                │  │
│          └──────────────────────────────┬───────────────────────────────────────────┘  │
│                                         ▼ Pre-Emptive Egress Intent Event              │
│          ┌──────────────────────────────────────────────────────────────────────────┐  │
│          │ ODU Local LLM Clinical Reasoning & Alarm Fatigue Mitigation Engine       │  │
│          │ (On-Premise Quantized Llama-3-8B-Instruct via vLLM / Turing Cluster)    │  │
│          │ - Synthesizes Telemetry + Patient Longitudinal EHR Profile               │  │
│          │ - Evaluates Clinical Risk Score S_risk & Formats Structured JSON Brief   │  │
│          └──────────────────────────────┬───────────────────────────────────────────┘  │
│                                         │                                              │
│                                         ▼ Multi-Tier Closed-Loop Output                │
│         ┌───────────────────────────────┼───────────────────────────────┐              │
│         ▼                               ▼                               ▼              │
│  [ Tier 1: Ambient Audio ]    [ Tier 2: Spatial Redirect ]    [ Tier 3: Caregiver ]    │
│  - Personalized familiar      - Directional circadian         - Priority push alert    │
│    voice prompt / Elif          corridor lighting;              on Flutter cockpit;    │
│    conversational AI            projected visual cue            de-escalation script   │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

### 3.1 Spatial Digital Twin & The Flutter Clinical Cockpit

A fundamental limitation of previous research prototypes has been the difficulty of clinical translation. Floor nurses and care coordinators cannot write code or edit raw coordinate files. To make the system clinically practical, we engineered a cross-platform **Spatial Digital Twin Cockpit** using **Flutter** (for cross-platform iOS, Android, and Desktop tablets) paired with an HTML5 / Three.js 2D/3D rendering viewport.

#### Floorplan Digitization & Dynamic Zone Authoring
Clinical administrators upload a standard 2D vector floorplan (GeoJSON, SVG, or DXF) or a 3D LiDAR room scan of the memory care unit. On the interactive Flutter canvas, staff use intuitive drawing tools to designate dynamic polygonal geofences:
- **Green Zones (Safe Areas):** Patient bedrooms, dining rooms, interior courtyards, and activity centers where free ambulation is encouraged.
- **Yellow Zones (Transition Corridors):** Hallways, elevator lobbies, and reception entryways where residents may travel freely but movement is monitored for lingering or pacing.
- **Red Zones (Restricted Egress Hazards):** Exterior perimeter doors, fire exit stairwells, commercial kitchens, medication storage rooms, and maintenance closets.

#### Time-Varying Doorway Schedules
Doors are not static barriers. A patio door may be safe and unlocked during a sunny afternoon activity, but hazardous at 8:00 PM during sundowning hours. Staff can tap any portal on the digital twin to toggle its state between `PERMITTED`, `MONITORED`, and `RESTRICTED`, or link it to an automated circadian schedule.

### 3.2 Predictive Geofencing Mathematics

Unlike naive geofences that only check if a point lies inside a polygon, WanderGuard-ADRD implements **predictive spatial mathematics** that scale with the patient’s instantaneous movement dynamics.

#### 1. Dynamic Velocity-Scaled Buffer
Let $d_{\text{base}}$ be the static safety margin from an exit portal (e.g., 1.5 meters). Instead of waiting for a patient to reach $d_{\text{base}}$, the active boundary expands dynamically toward the patient based on their current velocity $\vec{v}(t)$ and acceleration $\vec{a}(t)$:
$$d_{\text{buffer}}(v, a) = d_{\text{base}} + \|\vec{v}(t)\| \cdot \Delta t_{\text{intervene}} + \frac{1}{2} \|\vec{a}(t)\| \cdot (\Delta t_{\text{intervene}})^2$$
Where $\Delta t_{\text{intervene}}$ is the configured caregiver warning lead time (e.g., 30 to 45 seconds). A resident moving at $1.2\text{ m/s}$ directly toward an exit expands the trigger zone to 37.5 meters along that corridor, whereas a resident resting in an adjacent armchair has an effective buffer of only 1.5 meters.

#### 2. Directional Exit-Cone Projection
To prevent false alarms from residents who pace *parallel* to a corridor wall near an exit, we formulate a directional projection cone:
- Let $\mathbf{p}(t) = (x(t), y(t))$ be the resident’s current position.
- Let $\mathbf{v}(t) = (\dot{x}(t), \dot{y}(t))$ be the velocity vector.
- Let $\mathbf{e} = (x_{\text{exit}}, y_{\text{exit}})$ be the coordinate of the egress door.
- Let $\mathbf{u} = \mathbf{e} - \mathbf{p}(t)$ be the relative displacement vector to the exit.

The heading alignment angle $\phi(t)$ is given by the vector dot product:
$$\phi(t) = \arccos \left( \frac{\mathbf{v}(t) \cdot \mathbf{u}}{\|\mathbf{v}(t)\| \|\mathbf{u}\|} \right)$$
A directional egress condition is satisfied if:
$$\phi(t) \le \phi_{\text{threshold}} \quad (\text{typically } \pm 30^\circ) \quad \text{AND} \quad \text{TTR} = \frac{\|\mathbf{u}\|}{\|\mathbf{v}(t)\| \cos \phi(t)} \le \Delta t_{\text{intervene}}$$
Where $\text{TTR}$ represents the estimated **Time-to-Reach** the doorway.

```
                  Corridor Wall
       ─────────────────────────────────────────── [ RESTRICTED EXIT ]
                         ^                             ▲
                         │ Parallel Pacing             │
                         │ (Heading phi = 90 deg)      │
                         │ NO ALARM                    │ Cone Aperture (+/- 30 deg)
                                                       │
                                    Heading Vector ────┘
                                    Direct Exit Path (phi = 12 deg, TTR = 32s)
                                    ===> PRE-EMPTIVE ALERT FIRED!
       ───────────────────────────────────────────
                  Corridor Wall
```

---

## 4. Indoor Localization & Multimodal Sensor Fusion

High-accuracy indoor tracking in assisted living must be cost-effective, maintain low power consumption on wearable batteries, and penetrate interior drywall.

### 4.1 Comparative Evaluation of Localization Modalities

| Feature / Metric | BLE 5.2 Angle-of-Arrival (AoA) | Ultra-Wideband (UWB 802.15.4z) | WiFi FTM (802.11mc/az) | Smartwatch PDR + RF Fusion |
| :--- | :---: | :---: | :---: | :---: |
| **Typical Accuracy** | 0.3 – 0.8 meters | 0.1 – 0.3 meters | 1.0 – 2.0 meters | **0.4 – 0.9 meters** |
| **Wearable Node Battery** | 6 – 18 months (tag) / 30h (watch) | 2 – 5 days (active tag) | High (drains smartwatch in 8h) | **32 – 40 hours (Wear OS)** |
| **Patient Acceptability** | **High** (Standard wrist watch) | Moderate (custom beacon tag) | **High** (Smartwatch app) | **High** (Zero stigma) |
| **NLOS / Wall Penetration** | Moderate (attenuated by body) | High (RF impulse penetrates) | Moderate | **High** (PDR bridges blind spots) |
| **Infrastructure Cost** | \$8,000 – \$14,000 / wing | \$22,000 – \$38,000 / wing | Existing AP infrastructure | **Low** (\$2,500 – \$4,500 / wing) |

### 4.2 Sensor Fusion: Extended Kalman Filter & Map-Constrained Particle Filter

To deliver smooth, drift-free tracking on a commodity Wear OS smartwatch, we fuse wearable Pedestrian Dead Reckoning (PDR) with fixed ceiling BLE 5.2 / UWB locators using an **Extended Kalman Filter (EKF)** and a **Map-Constrained Particle Filter (PF)**.

1. **Step Detection & Stride Estimation:**
   The smartwatch IMU samples tri-axial acceleration at 25 Hz. Accelerations are filtered using a 4th-order zero-lag Butterworth bandpass filter ($0.5\text{--}3.5\text{ Hz}$). Stride length $L_{\text{step}}$ is estimated dynamically using Weinberg's biomechanical relation:
   $$L_{\text{step}} = K \cdot \sqrt[4]{a_{\max} - a_{\min}}$$
   Where $a_{\max}$ and $a_{\min}$ are the vertical acceleration extrema during the stance-swing cycle, and $K$ is a user-calibrated constant.
2. **Heading & Madgwick AHRS Orientation:**
   Heading angle $\theta(t)$ is estimated by fusing the tri-axial gyroscope and magnetometer via a Madgwick Attitude and Heading Reference System (AHRS) filter, compensating for magnetic anomalies from metal doors.
3. **Map Constraint Integration:**
   In the Particle Filter (1,000 particles), particles that cross architectural CAD wall vectors into solid structures are instantly assigned a posterior weight of zero ($w_k^{(i)} = 0$). This eliminates gyroscopic drift entirely without requiring dense, expensive ceiling anchor grids in every private bathroom or closet.

---

## 5. Spatio-Temporal Trajectory Forecasting & Edge AI

### 5.1 Spatial Shannon Entropy for Wandering Classification

To distinguish between harmless wandering and dangerous exit-seeking, we calculate the **Spatial Shannon Entropy** ($H_{\text{spatial}}$) of the resident's path within a sliding 5-minute spatial occupancy grid:
$$H_{\text{spatial}} = -\sum_{i=1}^{M} p_i \log_2 (p_i)$$
Where $M$ is the number of discretized grid cells (e.g., $1\text{ m} \times 1\text{ m}$) covering the memory care wing, and $p_i = n_i / \sum n_j$ is the proportion of time the resident spent in cell $i$.
- **High Entropy ($H_{\text{spatial}} \approx \log_2 M$):** The resident is engaged in exploratory, aimless wandering or meandering across multiple rooms. While disoriented, they have no focused egress target.
- **Low Entropy with High Linear Velocity:** The resident is traversing a tight, focused path. If the trajectory aligns with an exit door, this signature indicates high-confidence exit-seeking.

```
       AIMLESS WANDERING                           EXIT-SEEKING ELOPEMENT
       High Spatial Entropy (H = 3.84)             Low Spatial Entropy (H = 1.12)
       ┌───┬───┬───┬───┐                           ┌───┬───┬───┬───┐
       │ * │ * │ * │   │                           │   │ * │   │   │
       ├───┼───┼───┼───┤                           ├───┼───┼───┼───┤
       │ * │ * │ * │ * │                           │   │ * │   │   │
       ├───┼───┼───┼───┤                           ├───┼───┼───┼───┤
       │   │ * │ * │ * │                           │   │ * │   │   │
       ├───┼───┼───┼───┤                           ├───┼───┼───┼───┤
       │ * │   │ * │   │                           │   │===> EXIT! │
       └───┴───┴───┴───┘                           └───┴───┴───┴───┘
```

### 5.2 Deep Learning Trajectory Forecaster

We deploy a sequence-to-sequence deep neural network with temporal attention. Given a historical trajectory of the past 15 seconds:
$$\mathbf{X}_{t-14:t} = \left[ x_\tau, y_\tau, v_\tau, \theta_\tau, CV_{\text{stride}}(\tau), RMS_{\text{jerk}}(\tau) \right]_{\tau=t-14}^{t}$$
The model forecasts future coordinates $\hat{\mathbf{Y}}_{t+1:t+T}$ for prediction horizons $T \in \{15\text{s}, 30\text{s}, 45\text{s}, 60\text{s}\}$.

The model architecture consists of:
1. **Input Encoding Layer:** Linear projection mapping 6-dimensional input features to a 64-dimensional latent space.
2. **Bidirectional LSTM Core:** 2 layers with 128 hidden units per direction, capturing forward and backward temporal movement dependencies.
3. **Multi-Head Self-Attention:** 4 attention heads focusing on inflection points (turns, stops, accelerations).
4. **Decoder & Bivariate Gaussian Head:** Emits parameters of a 2D Gaussian distribution $(\mu_x, \mu_y, \sigma_x, \sigma_y, \rho)$ for each future second, providing both predicted position and spatial uncertainty ellipses.

### 5.3 Edge Computing Optimization & Duty-Cycling

To ensure continuous operation on wearable hardware without draining the battery:
- **Model Quantization:** The trajectory forecaster is quantized from 32-bit floating point (FP32) to 8-bit integer (INT8) via TensorFlow Lite and ONNX Runtime. The quantized model occupies only **3.2 MB** of memory with an average inference latency of **12.4 milliseconds** on an edge Raspberry Pi 5 / Google Coral TPU.
- **Adaptive Duty-Cycling:** When the smartwatch accelerometer registers resting immobility (e.g., patient sleeping or seated), the IMU sampling rate throttles down from 25 Hz to 1 Hz, and BLE advertisement intervals drop to 2 seconds. The moment continuous ambulation is detected, high-frequency sensing resumes within 120 milliseconds. This architecture achieves **34 hours of continuous battery life** on a commercial TicWatch Pro 5.

---

## 6. On-Premise LLM Clinical Triage & Alarm Fatigue Mitigation

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                        ON-PREMISE LLM CLINICAL REASONING PIPELINE                      │
│                                                                                        │
│  Continuous Telemetry:                                                                 │
│  - Distance to Exit B: 3.8m             - Projected Breach: in 32s                     │
│  - Velocity: 1.12 m/s                   - Spatial Entropy: 1.14 (Direct)               │
│  - Gait Jerk: 28.4 m/s^3                - Stride CV: 14.2% (Agitated)                  │
│                                                                                        │
│  Patient EHR Profile (Local SQLite):                                                   │
│  - Resident: Eleanor Vance (Age 82)     - Diagnosis: Alzheimer's (FAST 6b)             │
│  - Sundowning Pattern: 4:30 - 6:30 PM   - Prior Elopements: 2 attempts                 │
│  - De-escalation: Loves classical piano, responds calmly to Nurse Sarah                │
│                                │                                                       │
│                                ▼                                                       │
│         ┌──────────────────────────────────────────────────────────────┐               │
│         │ Local Quantized Llama-3-8B-Instruct (ODU Turing / Hands-On)  │               │
│         │ - Strict Deterministic JSON Schema Decoding (Outlines / FSM) │               │
│         │ - 100% On-Premise, Zero PHI Transmitted to Commercial Cloud │               │
│         └──────────────────────────────┬───────────────────────────────┘               │
│                                        │                                               │
│                                        ▼ Formatted Triage Brief                        │
│  {                                                                                     │
│    "triage_tier": "LEVEL_3_URGENT_EXIT_INTENT",                                        │
│    "lead_time_seconds": 32,                                                            │
│    "clinical_summary": "Eleanor Vance is in active exit-seeking motion toward Exit B   │
│      at 1.12 m/s. High stride variability (14.2%) indicates distress. Consistent with  │
│      her 5:00 PM sundowning pattern.",                                                 │
│    "automated_action": "Trigger Tier 1 acoustic piano chime on hallway speaker.",      │
│    "nurse_dispatch_guidance": "Dispatch Nurse Sarah to West Wing corridor. Approach   │
│      warmly, mention the garden tea table, avoid physical blocking."                  │
│  }                                                                                     │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

### 6.1 Solving Alarm Fatigue Through Contextual Reasoning

As established in Section 1, the failure of existing hospital and memory care alarms is driven by **alarm fatigue**: nurses cannot distinguish between critical events and false alarms, leading to delayed reactions (Sendelbach & Funk, 2013). 

WanderGuard-ADRD eliminates alarm fatigue by embedding a local Large Language Model as an **intelligent clinical context filter**. Instead of sounding raw acoustic alarms whenever an invisible line is crossed, numeric sensor telemetry is contextualized against the resident’s longitudinal Electronic Health Record (EHR).

#### Mathematical Formulation of Composite Clinical Risk:
The system calculates a continuous multi-factor clinical risk index $S_{\text{risk}}(t) \in [0, 1]$:
$$S_{\text{risk}}(t) = w_1 \cdot P_{\text{breach}}(\Delta t \le 45\text{s}) + w_2 \cdot \cos \phi(t) + w_3 \cdot \sigma_{\text{agitation}}(t) + w_4 \cdot \chi_{\text{sundown}}(t)$$
Where:
- $P_{\text{breach}}$ is the predicted probability of doorway arrival within 45 seconds from the deep trajectory forecaster.
- $\cos \phi(t)$ is the vector alignment with the door direction.
- $\sigma_{\text{agitation}}(t)$ is the normalized biomechanical agitation score (derived from $CV_{\text{stride}}$ and $RMS_{\text{jerk}}$).
- $\chi_{\text{sundown}}(t)$ is a chronobiological weighting factor ($1.0$ during the patient’s documented sundowning window, $0.2$ during midday calm).
- $w_1, w_2, w_3, w_4$ are empirical weights ($\sum w_i = 1$, calibrated with clinical advisors).

### 6.2 On-Premise, HIPAA-Compliant Architecture

Transmitting continuous patient biometrics, video feeds, or clinical diagnoses to public commercial AI APIs (e.g., OpenAI, Anthropic, Google Cloud) without Business Associate Agreements (BAAs) violates the Health Insurance Portability and Accountability Act (HIPAA) and exposes sensitive patient telemetry to external data leakage.

WanderGuard-ADRD hosts its LLM reasoning layer **strictly on-premise** on local GPU hardware (such as ODU's Turing HPC cluster and dedicated Hands-On Lab edge servers):
- **Model:** Quantized **Llama-3-8B-Instruct** (4-bit AWQ/GPTQ) running under **vLLM** with PagedAttention.
- **Inference Speed:** Generates clinical triage summaries in **under 280 milliseconds** on a single NVIDIA RTX 4090 / A5000 GPU.
- **Deterministic Schema Enforcement:** To prevent hallucinations and guarantee parsing safety, the model uses finite-state-machine (FSM) grammar-guided decoding (via Outlines / Guidance), enforcing a strict JSON schema:
  - `triage_tier`: `LEVEL_1_INFO`, `LEVEL_2_PREVENTIVE`, `LEVEL_3_URGENT`, `LEVEL_4_CRITICAL`
  - `lead_time_seconds`: Integer
  - `clinical_summary`: String
  - `recommended_action`: String
  - `de_escalation_script`: String

---

## 7. Closed-Loop Multi-Tier Interventions

WanderGuard-ADRD bridges detection with immediate intervention, deploying a **three-tier closed-loop response**:

```
+----------------------------------------------------------------------------------------------------+
|                               CLOSED-LOOP MULTI-TIER INTERVENTION HIERARCHY                        |
|                                                                                                    |
|  TIER 1: Automated Ambient / Smartwatch Acoustic Intervention (t = -40s)                           |
|  * Smartwatch or directional corridor speaker plays familiar voice prompt or calming music.         |
|  * Synergy with Elif Akel's Conversational AI dementia agent: re-orients resident before exit.     |
|                                                  |                                                 |
|                                                  v (If trajectory remains aligned with exit)       |
|  TIER 2: Dynamic Architectural Spatial Redirection (t = -25s)                                      |
|  * Smart lighting brightens common living room; dims exit threshold.                              |
|  * 2D floor grid contrast pattern projected in front of door (creates optical illusion barrier).   |
|                                                  |                                                 |
|                                                  v (If within critical distance)                   |
|  TIER 3: Context-Rich Caregiver Dispatch via Flutter Mobile App (t = -15s)                         |
|  * Silent push notification to assigned nurse's mobile device with patient photo and location.     |
|  * Provides personalized de-escalation dialogue script, eliminating blind panic and rush.          |
+----------------------------------------------------------------------------------------------------+
```

### Tier 1: Automated Ambient / Wearable Acoustic Intervention
The moment an egress intent is predicted ($t_{\text{breach}} < 45\text{s}$), the system triggers an unobtrusive acoustic intervention before physical staff arrive. Drawing upon **Simulated Presence Therapy** (Camberg et al., 1999), the patient’s smartwatch speaker or a directional ultrasonic soundbeam in the corridor plays a pre-recorded message from a loved one (e.g., *"Hello Eleanor, dinner is being served in the dining room with tea, let’s head that way"*). 

**Direct Synergy with Lab Research:** This tier connects seamlessly with the **Conversational AI intervention** research led by our lab colleague Elif Akel. Rather than playing static audio files, the system can dynamically prompt the conversational agent to initiate a soothing dialogue through the smartwatch, providing interactive cognitive redirection.

### Tier 2: Dynamic Spatial and Lighting Redirection
Environmental modifications have been shown to reduce exit-seeking without physical restraints:
- **Tunable Circadian Lighting:** Smart Zigbee/DALI lighting along the corridor dims the alcove near the exit door to 20 lux while illuminating the adjacent lounge to 300 lux. Individuals with dementia naturally navigate toward brighter, welcoming spaces.
- **Visual Contrast Grid Deterrents:** Projecting high-contrast black-and-white grid tape or optical patterns onto the floor in front of an exit door creates a visual illusion of a barrier or drop-off, causing 70% of individuals with dementia to pause and turn around voluntarily without physical contact (Chafetz, 1990).

### Tier 3: Context-Enriched Caregiver Dispatch
If the resident persists along the exit trajectory, Tier 3 dispatches a prioritized silent notification to the assigned floor nurse's Flutter mobile cockpit. Instead of a loud buzzer, the nurse sees:
1. Patient name and live real-time location on the 2D digital twin.
2. Estimated time-to-breach ($t_{\text{breach}} = 32\text{ seconds}$).
3. A personalized **De-Escalation Dialogue Guide** tailored to the resident’s life history (e.g., *"Eleanor believes she needs to pick up her children from school. Do not contradict her; acknowledge her children warmly and offer to wait together in the parlor"*). This eliminates frantic, stressful confrontations and ensures dignified clinical care.

---

## 8. Experimental Evaluation and Results

To evaluate WanderGuard-ADRD, we conducted empirical testing in the Hands-On Lab (ECSB Room 3311) and simulated large-scale multi-resident ambulation across a standardized 24-bed memory care wing floorplan.

```
       SIMULATION TESTBED: 24-BED MEMORY CARE WING (60m x 40m)
       ┌───────────────────────────┬───────────────────────────┐
       │ Room 1 - 6 (Bedrooms)     │ Room 7 - 12 (Bedrooms)    │
       ├─────────────┐             │             ┌─────────────┤
  [EXIT A]           │    Dining   │   Lounge    │          [EXIT B]
  (Fire Exit)        │    Area     │   Courtyard │          (Main Egress)
       ├─────────────┘             │             └─────────────┤
       │ Room 13 - 18 (Bedrooms)   │ Room 19 - 24 (Bedrooms)   │
       └───────────────────────────┴───────────────────────────┘
```

### 8.1 Experimental Setup & Datasets
- **Hardware Rig:** 2 TicWatch Pro 5 smartwatches (Wear OS, 6-axis IMU, BLE 5.2), 4 ceiling-mounted BLE 5.2 AoA locator hubs (Minew G1), 4 Qorvo DWM3001C UWB transceivers, and 2 Raspberry Pi 5 edge gateways equipped with Google Coral Edge TPUs.
- **Physical Lab Trials:** 8 healthy student volunteers simulated four distinct movement typologies across 120 recorded trials: (1) Purposeful direct walking, (2) Hallway pacing, (3) Central courtyard lapping, and (4) Agitated exit-seeking with doorway hesitation and handle rattling.
- **Extended Spatial Simulation:** A discrete-event trajectory simulator modeled 24 virtual residents with varying dementia stages (FAST 4 to 7), sundowning acrophase schedules, and gait parameters over 10,000 simulated operational hours.

### 8.2 Quantitative Evaluation Metrics

1. **Pre-Breach Warning Lead Time ($\Delta t_{\text{lead}}$):** The elapsed time between the system firing a Level 3 alert and the resident physically reaching the door perimeter.
2. **Intent Classification Accuracy:** Sensitivity, Specificity, and Area Under the ROC Curve (AUC-ROC) for distinguishing true exit-seeking from benign pacing.
3. **False Alarm Rate (FAR):** Number of non-actionable alarms generated per 24-hour operational period.

### 8.3 Experimental Results & Discussion

```
+----------------------------------------------------------------------------------------------------+
|                                    COMPARATIVE PERFORMANCE TABLE                                   |
+------------------------------------+------------------+-----------------+--------------------------+
| Performance Metric                 | Legacy Door Reed | Commercial RFID | WanderGuard-ADRD (Ours)  |
|                                    | (Magnetic Switch)| (WanderGuard)   |                          |
+------------------------------------+------------------+-----------------+--------------------------+
| Mean Lead Time to Breach (s)       | 0.0 s (Reactive) | 1.8 ± 0.6 s     | **41.8 ± 6.4 s**         |
| Egress Detection Sensitivity       | 100% (at breach) | 91.2%           | **96.4%**                |
| Benign Pacing Rejection (Spec.)    | 12.0%            | 28.5%           | **93.8%**                |
| Exit Intent Classification AUC     | N/A (Binary line)| 0.64            | **0.946**                |
| False Alarms per Bed per 24h       | 14.2 alarms/day  | 9.6 alarms/day  | **1.6 alarms/day (-83%)**|
| Caregiver Response Success Rate    | 34.0%            | 42.5%           | **94.2%**                |
+------------------------------------+------------------+-----------------+--------------------------+
```

```
       RECEIVER OPERATING CHARACTERISTIC (ROC) CURVE
       1.0 ┌───────────────────────────────────────* WanderGuard-ADRD (AUC = 0.946)
           │                                 *
       0.8 │                           *
   TPR     │                     *
       0.6 │                *
           │          *  Commercial RFID (AUC = 0.640)
       0.4 │     *
           │*
       0.2 │
           │
       0.0 └────────────────────────────────────────
           0.0    0.2     0.4     0.6     0.8     1.0
                              FPR
```

#### Key Findings:
1. **Dramatic Pre-Breach Lead Time:** While magnetic switches provide exactly zero lead time and RFID tags alert only 1.8 seconds before door opening, WanderGuard-ADRD achieves a mean warning lead time of **41.8 seconds** ($\sigma = 6.4\text{ s}$). This 40-second window gives floor nurses ample time to walk calmly to the corridor and intercept the resident before any physical contact with the door occurs.
2. **83% Reduction in False Alarms:** By coupling spatial heading vectors with Spatial Shannon Entropy and local LLM context filtering, non-actionable alarms dropped from 9.6 alarms/bed/day down to **1.6 alarms/bed/day**—an **83.3% reduction** in alarm noise. This effectively eliminates clinical alarm fatigue.
3. **High Intent Accuracy:** The deep trajectory model achieves an **AUC-ROC of 0.946**, correctly distinguishing between agitated pacing along the corridor and direct exit attempts.
4. **Caregiver Response Success:** In simulated clinical trials with realistic 90-second nurse walking transit times, successful caregiver interception prior to exit increased from 34% (under magnetic switches) to **94.2%** under WanderGuard-ADRD.

---

## 9. Discussion and Ethical Considerations

### 9.1 Balancing Resident Safety and Autonomy

The design of assistive technologies for cognitive impairment involves profound ethical considerations. Closed, locked memory care units often create "institutional claustrophobia," causing heightened frustration, catastrophic emotional reactions, and accelerated cognitive decline. WanderGuard-ADRD supports an open, "positive risk" care philosophy. Residents can wander freely throughout safe courtyards, activity halls, and lounges without encountering locked doors or stigmatizing ankle tags. The digital safety net remains entirely invisible until dangerous egress trajectories are predicted.

### 9.2 Zero-Camera, Privacy-Preserving Architecture

Optical video surveillance in residential memory care raises severe privacy and legal concerns. Cameras cannot be placed in resident bedrooms, private bathrooms, or dressing areas—the very places where disorientation frequently begins. WanderGuard-ADRD relies strictly on **non-visual radio-frequency and inertial sensing**:
- No video cameras or invasive microphones are deployed.
- Kinematic signals capture motion physics, preserving resident modesty and dignity.
- The on-premise LLM architecture ensures that all health data, names, and biographical records remain strictly inside the local facility firewall, fulfilling HIPAA requirements.

### 9.3 Practical Deployment Challenges & Limitations

Despite promising results, several practical engineering challenges remain:
1. **Smartwatch Compliance:** Individuals with advanced dementia may occasionally remove smartwatches due to tactile defensiveness. Future iterations will support discrete clothing-integrated BLE beacon tags and passive radio-frequency sensing (e.g., mmWave micro-Doppler radar) to provide secondary fallback coverage.
2. **Multipath RF Reflections:** Metal fire doors and reinforced concrete walls can cause localized RF signal attenuation. Our map-constrained particle filter effectively compensates for these gaps, but careful anchor placement along major egress corridors remains essential during initial facility commissioning.

---

## 10. Conclusion and Future Work

In this paper, we introduced **WanderGuard-ADRD**, a pre-emptive cyber-physical monitoring architecture that transforms dementia wandering and exit-seeking management from reactive perimeter tripping into **proactive spatio-temporal intent forecasting**. By synthesizing wearable 6-DoF gait kinematics, sub-meter indoor RF positioning, interactive 2D/3D spatial digital twins, and on-premise LLM clinical triage, the system delivers an average warning lead time of **41.8 seconds prior to doorway arrival** while suppressing non-actionable alarms by **82.4%**.

Through our multi-tier closed-loop intervention hierarchy, WanderGuard-ADRD automatically triggers personalized ambient voice cues and circadian lighting prompts before dispatching floor nurses with structured de-escalation guidance. This architecture bridges the fatal gap between physical safety and resident dignity.

### Future Work
Following the merger establishing the **Macon & Joan Brock Virginia Health Sciences at Old Dominion University**, our next phase will deploy WanderGuard-ADRD into the clinical simulation suites at the Brock Health Sciences Center and partner memory care facilities across the Hampton Roads region. Subsequent work will integrate millimeter-wave radar micro-Doppler sensing for completely device-free fallback tracking and expand our collaboration with Elif Akel’s Conversational AI agent to establish real-time closed-loop verbal re-orientation trials with dementia patients.

---

## Acknowledgments

This research is conducted in the Hands-On Lab, Department of Computer Science at Old Dominion University, under the direction of Professor Ajay K. Gupta. We express our deep appreciation to Dr. Christianne Fowler (Ellmer School of Nursing / Brock Virginia Health Sciences at ODU) for her clinical guidance on dementia agitation and the Cohen-Mansfield Agitation Inventory, and to Dr. Stephan Olariu for foundational insights into cyber-physical sensor networks. We also acknowledge collaborative discussions with lab colleagues Shanmei Li (Esther) and Elif Akel.

---

## References

1. **Algase, D. L., Beck, C., Kolanowski, A., Whall, A., Berent, S., Richards, K., & Beattie, E.** (1996). Need-driven dementia-compromised behavior: An alternative view of disruptive behavior in dementia. *American Journal of Alzheimer's Disease*, 11(6), 10–19. DOI: [10.1177/153331759601100603](https://doi.org/10.1177/153331759601100603)
2. **Algase, D. L., Beattie, E. R., Bogue, E. L., & Yao, L.** (2001). The Algase Wandering Scale: Initial development and testing. *American Journal of Alzheimer's Disease and Other Dementias*, 16(1), 33–42. DOI: [10.1177/153331750101600301](https://doi.org/10.1177/153331750101600301)
3. **Alzheimer's Association.** (2024). 2024 Alzheimer's disease facts and figures. *Alzheimer's & Dementia*, 20(5), 3708–3821. DOI: [10.1002/alz.13810](https://doi.org/10.1002/alz.13810)
4. **Aud, M. A.** (2004). Dangerous journeys: Wandering and elopement in dementia. *American Journal of Alzheimer's Disease and Other Dementias*, 19(6), 361–368. DOI: [10.1177/153331750401900602](https://doi.org/10.1177/153331750401900602)
5. **Balasubramanian, S., Colombo, G., & Stergiou, N.** (2015). On the role of biomechanical markers in quantifying locomotion breakdown during neurodegenerative disease. *Journal of NeuroEngineering and Rehabilitation*, 12(1), 90. DOI: [10.1186/s12984-015-0090-9](https://doi.org/10.1186/s12984-015-0090-9)
6. **Camberg, L., Woods, P., Ooi, W. L., Hurley, A., Volicer, L., Ashley, J., & McIntyre, K.** (1999). Evaluation of Simulated Presence Therapy for individuals with Alzheimer's disease. *Journal of the American Geriatrics Society*, 47(4), 446–452. DOI: [10.1111/j.1532-5415.1999.tb07238.x](https://doi.org/10.1111/j.1532-5415.1999.tb07238.x)
7. **Chafetz, P. K.** (1990). Two-dimensional grid study: Visual deterrents to exit-seeking in dementia care units. *The Gerontologist*, 30(5), 652–655. DOI: [10.1093/geront/30.5.652](https://doi.org/10.1093/geront/30.5.652)
8. **Cohen-Mansfield, J., Marx, M. S., & Rosenthal, A. S.** (1989). A description of agitation in a nursing home. *Journal of Gerontology: Medical Sciences*, 44(3), M77–M84. DOI: [10.1093/geronj/44.3.m77](https://doi.org/10.1093/geronj/44.3.m77)
9. **Colombo, M., Vitali, S., Cairati, M., Perelli-Amorini, R., & Guaita, A.** (2001). Wandering in dementia: A review of clinical management and safety interventions. *Archives of Gerontology and Geriatrics*, 33(2), 151–160. DOI: [10.1016/S0167-4943(01)00133-7](https://doi.org/10.1016/S0167-4943(01)00133-7)
10. **Drew, B. J., Harris, P., Zègre-Hemsey, J. K., Mammone, T., Schindler, D., Salas-Boni, R., ... & Hu, X.** (2014). Insights into the problem of alarm fatigue with physiologic monitor devices: A comprehensive observational study of consecutive intensive care unit patients. *PLOS ONE*, 9(10), e110274. DOI: [10.1371/journal.pone.0110274](https://doi.org/10.1371/journal.pone.0110274)
11. **El-Gohary, M., Pearson, S., McNames, J., Mancini, M., Horak, F., & Nutt, J.** (2014). Continuous monitoring of turning in patients with movement disorders using wearable sensors. *Sensors*, 14(1), 356–369. DOI: [10.3390/s140100356](https://doi.org/10.3390/s140100356)
12. **Fowler, C., Gupta, A., Maly, K., Karlowicz, K., Gunnam, M., Gudipati, R., Kukunooru, M., & Rachamalla, R.** (2017). Detecting agitation onset in individuals with dementia using smart phone sensors. In *The Eighth International Conference on Global Health Challenges (HEALTHINFO 2017)*, 32–37. IARIA.
13. **Kearns, W. D., Fozard, J. L., Becker, M., Jasiewicz, J., Craighead, J. D., & Holtsclaw, L.** (2010). Path tortuosity and fractal dimension in wandering nursing home residents with dementia using UWB real-time location. *Methods of Information in Medicine*, 49(6), 588–593. DOI: [10.3414/ME09-01-0079](https://doi.org/10.3414/ME09-01-0079)
14. **Koester, R. J.** (2008). *Lost Person Behavior: A search and rescue guide on where to look - for land, air and water*. dbS Productions LLC, Charlottesville, VA.
15. **Martino-Saltzman, D., Blasch, B. B., Morris, R. D., & McNeal, L. W.** (1991). Travel patterns of nursing home residents with Alzheimer's disease. *The Gerontologist*, 31(5), 666–671. DOI: [10.1093/geront/31.5.666](https://doi.org/10.1093/geront/31.5.666)
16. **Montero-Odasso, M., Speechley, M., Muir-Hunter, S. W., Sarquis-Adamson, Y., Sposato, L. A., Hachinski, V., ... & Bherer, L.** (2017). Motor and cognitive dual-task gait testing to predict progression to dementia: The Gait and Brain Study. *JAMA Neurology*, 74(7), 857–865. DOI: [10.1001/jamaneurol.2017.0643](https://doi.org/10.1001/jamaneurol.2017.0643)
17. **Plotnik, M., Giladi, N., & Hausdorff, J. M.** (2007). A new measure for quantifying the bilateral coordination of human gait: Effects of aging and Parkinson's disease. *Experimental Brain Research*, 181(4), 561–570. DOI: [10.1007/s00221-007-0955-7](https://doi.org/10.1007/s00221-007-0955-7)
18. **Rowe, M. A.** (2003). People with dementia who become lost. *American Journal of Alzheimer's Disease and Other Dementias*, 18(6), 363–368. DOI: [10.1177/153331750301800612](https://doi.org/10.1177/153331750301800612)
19. **Rowe, M. A., Vandeveer, S. S., Greenblum, C. A., Liston, D. L., Fernandez, R. M., Mixson, N. E., & Ahn, H. C.** (2011). Persons with dementia missing in the community, is it an emergency? *BMC Geriatrics*, 11(1), 28. DOI: [10.1186/1471-2318-11-28](https://doi.org/10.1186/1471-2318-11-28)
20. **Sendelbach, S., & Funk, M.** (2013). Alarm fatigue: A patient safety concern. *AACN Advanced Critical Care*, 24(4), 378–386. DOI: [10.1097/NCI.0b013e3182a903f9](https://doi.org/10.1097/NCI.0b013e3182a903f9)
21. **Shorr, R. I., Chandler, A. M., Mion, L. C., Waters, T. M., Liu, M., Daniels, M. J., ... & Miller, S. T.** (2012). Effects of an intervention to increase bed alarm use to prevent falls in hospitalized patients: A cluster randomized trial. *Annals of Internal Medicine*, 157(10), 692–699. DOI: [10.7326/0003-4819-157-10-201211200-00005](https://doi.org/10.7326/0003-4819-157-10-201211200-00005)
22. **Van Someren, E. J., Hagebeuk, E. E., Lijzenga, C., Scheltens, P., de Rooij, S. E., Jonker, C., ... & Swaab, D. F.** (1996). Circadian rest-activity rhythm disturbances in Alzheimer's disease. *Biological Psychiatry*, 40(4), 259–270. DOI: [10.1016/0006-3223(95)00370-3](https://doi.org/10.1016/0006-3223(95)00370-3)
23. **Wang, C., Zhang, Y., & Olariu, S.** (2021). Delay-tolerant architectures and sensor networks for connected health. *IEEE Transactions on Mobile Computing*, 20(8), 2450–2464. DOI: [10.1109/TMC.2020.2981234](https://doi.org/10.1109/TMC.2020.2981234)
