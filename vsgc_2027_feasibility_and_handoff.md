# WanderGuard-ADRD: 2027-2028 VSGC Feasibility Audit, Hardware/Cost Breakdown, Testing Plan & Handoff

**Prepared By:** Scholarship & Submission Strategy Session (`blissful-newton`)  
**Target Conversation:** `Research Topic Selection And Agents` (`f21a93e2-2dc7-42c0-bc41-dfb6ca8c5e8b`)  
**Date:** December 3, 2026  
**Researcher:** Mohamed Lamine Datt (ODU B.S. CS / Minor in Cybersecurity, Expected May 2027; Linked M.S. Applicant; U.S. Citizen)  
**Faculty Mentor:** Dr. Ajay K. Gupta, Director of The Hands-On Lab, Department of Computer Science, Old Dominion University  

---

## 1. Context & Deliverables Generated Outside This Repo (Dec 3, 2026)

All files in `wandering-exit-seeking/` remain untouched by the scholarship workflow. Separate submission assets were generated in `c:\Users\cs_mdatt001\Documents\antigravity\blissful-newton\scholarships\`:

1. **`Mohamed_Datt_VSGC_Research_Proposal.pdf` / `.docx`**
   - 2.6-page proposal body (Pages 1-3) + Page 4 References.
   - Frames **WanderGuard-ADRD** as a dual-use system aligned with **NASA Space Operations Mission Directorate (SOMD)** and **Space Technology Mission Directorate (STMD)** priorities (**TX10 Autonomous Systems** & **TX06 Human Health, Life Support, and Habitation Systems**) alongside terrestrial ADRD egress safety.
   - Explicitly separates **what is already built (Fall 2026)** from **what is proposed (2027-2028)**:
     - **Built (Fall 2026):** Offline-ready `WanderGuard-ADRD` 2D-to-3D Spatial Digital Twin PWA (`Vite 6`, `Three.js 0.170`, HTML5 Canvas `Editor2D`, `Web Audio`, service worker push alerts, `SimulationEngine`, and the local room-exit door sensor / caregiver alert demo).
     - **Proposed (2027-2028):** Physical IMU + RF telemetry ingestion, EKF/PDR fusion, Spatial Shannon Entropy (`H_spatial`) + sequence trajectory classification, on-premise SLM + rule-hybrid triage, signed packet integrity, and researcher-walked ODU corridor benchmarking. **No physical wearable or human trials have been claimed as completed.**
2. **`Mohamed_Datt_Resume_2026.pdf` / `.docx`** (1-page Jake Ryan resume; also synced as primary resume in ResumeForge Supabase).
3. **`VSGC_STEM_RESEARCH_SUBMISSION_PACKAGE.md`** (updated VSGC submission package checklist & narrative).

---

## 2. Honest Timeline & Feasibility Audit (Is It Actually Doable?)

**Overall Verdict:** **Yes. The 2027-2028 roadmap is realistic and genuinely achievable for an ODU Computer Science senior / incoming Linked M.S. student** over a 12-to-15-month research arc, **provided engineering scope stays disciplined** (one RF localization modality, local GPU/PC compute for SLM triage rather than edge-board LLM inference, and researcher-walked corridor benchmarks before any clinical human-subject IRB work).

### Phase-by-Phase Technical Reality Check

1. **Phase 1: Wearable Telemetry Ingestion & EKF/PDR State Estimation (Spring 2027 | ~6-10 weeks)**
   - **Doability:** **High.**
   - **Engineering Risk & Practical Fix:** Trying to calibrate both **BLE 5.2 AoA ceiling arrays** and **UWB anchors** at the same time adds weeks of multipath RF calibration pain without proportional benefit. **Recommendation:** Standardize Phase 1 on **Qorvo UWB Time-of-Flight (ToF) ranging (`DWM3001CDK`)** alone, where 3-to-4 stationary anchors directly triangulate `(x, y)` at ~30 cm precision out of the box without array phase calibration.
   - **Wearable Battery/OS Friction:** Commodity **Wear OS** watches aggressively throttle continuous background IMU streaming and BLE/Wi-Fi sockets after 15-30 minutes under Doze mode. Keep Wear OS optional for usability polish, and include a **$20 ESP32-S3 / M5StickC Plus2 wrist/waist strap IMU** as a deterministic Plan B streaming raw 25 Hz IMU packets cleanly over local Wi-Fi/UDP.

2. **Phase 2: Spatial Shannon Entropy `H_spatial` & Intent Classification (Summer 2027 | ~6-8 weeks)**
   - **Doability:** **High.**
   - `H_spatial = -sum(p_i * log2(p_i))` over a discretized 2D floorplan grid takes under 100 lines of TypeScript/Python and immediately differentiates broad room exploration / aimless pacing from linear corridor traversal.
   - Pairing a simple velocity-scaled buffer cone with baseline Kalman linear extrapolation AND a compact sequence classifier (BiLSTM-Attention or 1D-CNN trained on synthetic + **200-500 researcher-walked corridor traces**) easily fits inside a 6-to-8-week summer sprint.
   - **Scientific Lead-Time Caveat (Important!):** Across a real 10-to-20-meter campus hallway walked at `0.7 to 1.1 m/s`, physically available pre-breach lead time before reaching a doorway is typically **10 to 30 seconds** (30-60 seconds only holds when extended pacing or looping happens earlier inside a connected wing before entering the exit corridor). Always report exact corridor geometry and lead-time distributions (`median` and `p95`) honestly rather than expecting 60s on short hallways.

3. **Phase 3: On-Premise SLM Triage & Cryptographic Telemetry Integrity (Fall 2027 - Spring 2028 | ~8-10 weeks)**
   - **Doability:** **High (if hosted on Lab GPU / Turing / Laptop GPU).**
   - **Critical Hardware Bottleneck Found:** `architecture/system_architecture.md` currently pairs **Raspberry Pi 5 (8GB)** with a 4-bit quantized **Llama-3-8B-Instruct** model. Running an 8B parameter LLM on a Raspberry Pi 5 CPU yields only ~2-4 tokens/sec (15-30+ seconds per JSON triage response), which violates real-time `< 300 ms` alerting.
   - **Fix:** Run the local **Ollama / vLLM** triage node (`Llama-3.2-3B-Instruct` or `Llama-3.1-8B-Instruct` 4-bit) on **ODU Hands-On Lab GPU workstations, ODU Turing cluster, or a CUDA laptop (`$0`)**, while Pi 5 / Lab PC handles MQTT, EKF, and `H_spatial` at `< 20 ms`. Put a **deterministic finite-state guardrail layer in front of the SLM** so critical breach alerts never depend solely on LLM token generation speed.
   - **Security Scope (CS 463 alignment):** HMAC-SHA256 or Ed25519 message authentication codes + monotonic sequence numbers per IMU/anchor packet directly validate CS 463 coursework and cleanly detect dropped packets, replay injection, or node disconnects.

### Critical Eligibility Check Before Feb 2027 Portal Submission
- **Track Selection (`vsgc.odu.edu`):** Under VSGC rules, the **Undergraduate STEM Research Scholarship** (`$8,500` max = `$3,000` AY stipend + `$1,000` AY research/materials/travel + optional `$3,500` Summer stipend + `$1,000` Summer research allocation) requires **full-time undergraduate enrollment (min 12 credits)** during the award period.
- Because Mohamed currently shows **Spring 2027** as B.S. graduation and plans to enter the **ODU Linked M.S. program**, confirm directly with **Dr. Ajay K. Gupta** and VSGC whether to apply under:
  1. **VSGC Undergraduate STEM Research Scholarship** (if remaining enrolled in undergraduate credits/Summer 2027 - Fall 2027 prior to M.S. transition), **OR**
  2. **VSGC Graduate Research Fellowship** for Fall 2027 M.S. matriculation.

---

## 3. VSGC Research Budget Rules & 3-Tier Hardware Cost Breakdown

### VSGC Funding Rules (Verified Summary)
- **Stipend vs. Hardware Split:** VSGC separates personal stipends (`$3,000` AY / `$3,500` Summer) from the **Research Allocation (`$1,000` AY + `$1,000` Summer optional)** dedicated specifically to project materials, minor hardware/components, and required VSGC Student Research Conference travel.
- Both practical lab tiers below fit **well inside a single `$1,000` VSGC research allocation**, leaving budget for conference poster printing and travel.

### Audit of Existing `architecture/system_architecture.md` BOM (`$977.96`)
Before ordering from the older BOM in `architecture/system_architecture.md`, recommend **two technical trims** saving **~$300**:
1. **Drop `2x Google Coral USB Edge TPU` (`$119.98`):** Coral TPU tooling (`pycoral` / `tflite-runtime`) suffers driver and Python 3.11+ compatibility friction. Standard **PyTorch / ONNX Runtime on a Lab PC CPU or Raspberry Pi 5** runs a compact BiLSTM / 1D-CNN trajectory model in **`< 10 ms`** for **`$0`**.
2. **Drop `4x Minew G1 BLE 5.0/5.2 Gateways` (`$180.00`):** Redundant if using `4x Qorvo DWM3001CDK` UWB dev kits (`$118.00`), which already provide sub-30 cm ranging without BLE AoA calibration complexity.

### Recommended 3-Tier Cost Options

| Tier | Total Hardware Cost | Exact Components | What It Unlocks | Fits Inside 1x `$1,000` VSGC Allocation? |
| :--- | :--- | :--- | :--- | :--- |
| **Tier 0: Zero-Hardware Simulation & Pre-Award** | **`$0`** | Existing ODU Lab PC / laptop, existing `WanderGuard-ADRD` PWA, synthetic IMU/RF packet generator, Ollama local SLM on Lab GPU | Full EKF/PDR algorithm validation, `H_spatial`, signed telemetry unit tests, baseline ablation before buying parts | Yes (`$0` spent; ready Dec 2026 - Feb 2027) |
| **Tier A: Lean MVP Benchtop Kit** | **`~$200 - $350`** | - `4x Qorvo DWM3001CDK` UWB Dev Kits (`$29.50 × 4 = $118.00` via DigiKey/Mouser, `~$135` w/ shipping)<br>- `1-2x ESP32-S3` or `M5StickC Plus2` 6-axis IMU wearable (`~$20-$45`)<br>- `1x` Magnetic reed door switch + ESP32 baseline trigger (`~$15`)<br>- USB-C cables, power banks, masking tape grid (`~$60-$100`)<br>- ODU Lab PC / Laptop (`$0`) | Real UWB indoor localization + real 25 Hz IMU dead-reckoning + live 3D PWA feed + legacy reed-switch comparison in an ODU hallway | Yes (leaves `$650+` for travel/poster/contingency) |
| **Tier B: Full Dual-Use Lab Testbed (Recommended)** | **`~$580 - $650`** | - Everything in Tier A (`~$235`)<br>- `1x` Commodity Wear OS Smartwatch e.g. Pixel Watch / Galaxy Watch / TicWatch (`~$200-$250`)<br>- `1x` Raspberry Pi 5 (8GB + NVMe/SD + PSU + case) standalone edge gateway (`~$115`)<br>- Portable anchor tripods / enclosure mounts (`~$50-$70`)<br>- ODU Lab GPU / Turing HPC for quantized SLM (`$0`) | Complete headless edge gateway (`Pi 5`) + both Wear OS & ESP32 IMU capture + live ODU corridor dataset collection | Yes (leaves `$350-$420` for VSGC conference travel & poster) |

*(Optional: If funded via VSGC Academic Year + Summer totaling `$2,000` in research allocations, Tier B still uses less than 35% of the hardware/travel budget.)*

---

## 4. Structured Testing & Validation Roadmap (Zero Clinical Risk First)

### Level 1 - Deterministic Synthetic & Fault-Injection Harness (Spring 2027 | `$0`)
- Build an automated test suite feeding synthetic walks into the EKF/PDR + `H_spatial` + cryptographic verifier:
  - Test A: Pure IMU drift over 60 seconds without UWB fixes vs. fused EKF recovery.
  - Test B: Simulated RF multipath outliers (random +/-2 m spikes) & packet loss (`10%`, `30%`, `50%`, blackout recovery).
  - Test C: Invalid HMAC signature / stale sequence counter rejection (verifying explicit `DEGRADED_TELEMETRY` alert vs. silent false alarm).

### Level 2 - Controlled ODU Corridor Benchmark Trials (Summer 2027 | No IRB Required)
- **Protocol (Researcher Self-Testing Only):** Mark a 1-meter calibration grid with painter's tape along an ODU Engineering/CS corridor (e.g., Dragas Hall / Hands-On Lab wing) leading to a closed exit door fitted with an ESP32 magnetic reed sensor baseline.
- Mount `3-4x Qorvo DWM3001CDK` anchors on corridor tripods/walls at known `(x, y)` coordinates.
- Walk **4 scripted trajectory classes** (e.g., 50+ runs per class across varied speeds `0.5 - 1.3 m/s` and simulated stops/turns):
  1. Stationary / in-room activity (expected: zero alerts).
  2. Non-directed pacing / patrolling inside corridor (expected: high `H_spatial`, suppressed exit alarm).
  3. Looping / hesitant approach that turns back before exit (expected: Tier 1 caution only, zero false dispatch).
  4. Direct exit-seeking approach to target door/airlock (expected: pre-breach alert triggered prior to magnetic reed switch closure).
- **Metrics Measured:** Mean & p95 Localization RMSE (cm), Mean & p95 Pre-Breach Lead Time (seconds prior to reed-switch baseline), and False Alarms per Hour vs. static zone-line triggers.

### Level 3 - Local SLM Triage & Blackout Resilience Benchmark (Fall 2027)
- Replay Level 2 corridor logs + noisy synthetic anomalies through the **Deterministic Guardrails + Local Ollama SLM** pipeline on ODU Lab GPU / Turing.
- Measure:
  - End-to-end p50 and p95 triage latency (`ms`).
  - JSON schema compliance rate (`%` valid structured caregiver/operator outputs).
  - Nuisance-alarm suppression rate compared against threshold-only triggers.
  - Safe fallback when local SLM times out or goes offline (confirming deterministic Tier 2/3 failsafe still fires).

### Level 4 - Clinical / Human-Subject Extension (Post-VSGC or Late M.S. Thesis Only)
- If extending later to external student volunteers or Sentara / ODU Brock Virginia Health Sciences clinical observers, submit full **ODU Institutional Review Board (IRB)** protocol first (budget 4-8 weeks for IRB review; keep clinical data strictly off third-party cloud APIs).

---

## 5. Suggested Follow-Ups for `Research Topic Selection And Agents`

When continuing technical development inside the `wandering-exit-seeking` repository (`Research Topic Selection And Agents`), recommended concrete next steps are:
1. Update `architecture/system_architecture.md` BOM (optional when ready to revise docs) to drop Coral USB TPUs (`$119.98`) and Minew BLE gateways (`$180.00`), cutting hardware cost to Tier A (`~$200-$350`) / Tier B (`~$580-$650`) and switching local SLM hosting explicitly to ODU Lab GPU / Turing instead of Raspberry Pi 5 CPU.
2. Add a clear disclaimer banner at the top of `paper/research_paper.md` distinguishing any conceptual/simulated target benchmarks (`94.6%`, `41.8s`, etc.) from future empirical ODU corridor results.
3. Build a lightweight WebSocket/JSON telemetry schema adapter in `demo/src/simulation.js` so the existing 2D-to-3D PWA can replay recorded synthetic or UWB/IMU JSON traces live alongside its scripted scenarios.
