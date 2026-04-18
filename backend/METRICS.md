# METRICS

## Purpose

This document translates the hackathon judging criteria into an internal scorecard for **ClipGuard** so the team can make build decisions quickly during the event.

Use this to:

* prioritize features
* evaluate tradeoffs
* rehearse the demo
* estimate likely judge response
* maximize eligibility for Beta Fund and sponsor prizes

---

## Official judging structure

Projects are evaluated across **4 pillars** on a **100-point scale**.

For internal use, we convert those pillars into a weighted scoring model with sub-metrics that can be checked during the build and before demo.

### Four official pillars

1. **Track Integration & Synergy**
2. **Ecosystem & Tooling Mastery**
3. **Technical Execution & Innovation**
4. **Real-World Potential & GTM**

---

## Internal scoring model

To make the score operational, use the following weights:

| Pillar                           | Weight | Goal                                                  |
| -------------------------------- | -----: | ----------------------------------------------------- |
| Track Integration & Synergy      |     25 | Prove multi-track logic, not single-track convenience |
| Ecosystem & Tooling Mastery      |     25 | Show meaningful partner stack integration             |
| Technical Execution & Innovation |     25 | Ship a working, technically credible prototype        |
| Real-World Potential & GTM       |     25 | Make the project look investable and venture-shaped   |

### Total

**100 points**

---

# 1. Track Integration & Synergy (25 points)

## What judges want

Projects that do more than sit inside one track. The highest scores go to teams that bridge multiple tracks in a way that is technically and contextually logical.

## ClipGuard target

* **Track 1 core:** AI video agent for warehouse safety/compliance
* **Track 4 augmentation:** synthetic warehouse safety scenarios used to improve or validate coverage where real edge-case footage is sparse

## Sub-metrics

| Metric              | Points | What earns full points                                                                    |
| ------------------- | -----: | ----------------------------------------------------------------------------------------- |
| Clear Track 1 fit   |      5 | The project is obviously a domain-specific video agent for warehouse safety               |
| Clear Track 4 fit   |      5 | Synthetic/simulated unsafe scenarios are visibly used to broaden coverage or testing      |
| Multi-track synergy |     10 | Track 4 data or scenarios clearly improve the Track 1 agent rather than sitting beside it |
| Contextual logic    |      5 | The track combination makes sense for the problem and is explained clearly                |

## Full-score indicators

* SOP + worker video analysis is central to the workflow
* synthetic safety scenarios are shown in the product or demo
* the pitch explicitly explains why simulated edge cases matter in sparse-data safety environments
* the demo includes at least one visible scenario card or stress-test example

## Warning signs

* Track 4 is only mentioned verbally and never shown
* synthetic data looks decorative rather than useful
* the project feels like only a Track 1 app with a late-added simulation buzzword

## Internal target score

**21 to 24 / 25**

---

# 2. Ecosystem & Tooling Mastery (25 points)

## What judges want

Visible, meaningful use of partner technologies. Tool usage should improve the product, not just appear in a slide footer.

## ClipGuard partner mapping

* **Trae:** AI-native development evidence
* **Butterbase:** backend, storage, deployment
* **Photon Spectrum:** iMessage worker interface
* **IonRouter:** multimodal SOP + frame analysis
* **MiroMind-style verification:** grounded outputs, evidence-backed claims

## Sub-metrics

| Metric                      | Points | What earns full points                                                        |
| --------------------------- | -----: | ----------------------------------------------------------------------------- |
| Trae usage proof            |      5 | Screenshots or demo proof show Trae helped scaffold or accelerate development |
| Butterbase robustness       |      5 | Files, reports, or deployment clearly run through Butterbase                  |
| Photon interface quality    |      5 | iMessage flow is central, clean, and useful                                   |
| IonRouter model usage       |      5 | Vision/multimodal reasoning is real and visibly tied to the workflow          |
| Verification-centric design |      5 | Findings include evidence, confidence, and verification status                |

## Full-score indicators

* one slide labeled “Built with Trae” with screenshots
* worker-facing iMessage interaction is live or convincingly demoed
* SOP PDFs and videos are stored or served through Butterbase-backed flows
* report findings include timestamp, matched step, confidence, and verification state
* IonRouter is referenced in the analysis pipeline and demonstrated in result output

## Warning signs

* Photon is bolted on as a side feature
* Butterbase is barely used or not visible
* Trae is mentioned but not evidenced
* verification is vague and not reflected in the UI or report schema

## Internal target score

**20 to 23 / 25**

---

# 3. Technical Execution & Innovation (25 points)

## What judges want

A real prototype shipped inside the event window, with technical credibility and a structure that feels more substantial than a thin wrapper.

## ClipGuard target

Show a complete, working, evidence-backed workflow with one differentiated technical idea:
**verification-first multimodal safety analysis**.

## Sub-metrics

| Metric                           | Points | What earns full points                                                                                     |
| -------------------------------- | -----: | ---------------------------------------------------------------------------------------------------------- |
| Shipping velocity                |      5 | A coherent working prototype exists end-to-end within the event window                                     |
| Functional completeness          |      5 | SOP upload, video analysis, report generation, and worker coaching all function                            |
| Technical depth                  |      7 | The app includes structured SOP extraction, multimodal analysis, evidence grounding, and verification      |
| Innovation / anti-wrapper factor |      8 | The architecture feels unique because findings are grounded, verified, and improved by synthetic scenarios |

## Full-score indicators

* the demo works in one golden path without fragile manual narration
* outputs are structured and not just raw LLM prose
* the report shows per-step results and evidence timestamps
* the synthetic scenario layer meaningfully supports the compliance story
* the system feels like a workflow product, not a single prompt call

## Warning signs

* generic summary output
* no evidence grounding
* fake complexity with little visible function
* too many half-built features instead of one polished loop

## Internal target score

**20 to 23 / 25**

---

# 4. Real-World Potential & GTM (25 points)

## What judges want

A specific, high-value problem in a clear vertical with plausible scalability and a strong demo narrative.

## ClipGuard target

Start with warehouse forklift/pre-op safety and expand into adjacent industrial compliance workflows.

## Sub-metrics

| Metric                     | Points | What earns full points                                           |
| -------------------------- | -----: | ---------------------------------------------------------------- |
| Vertical clarity           |      5 | The project clearly solves a warehouse/logistics safety workflow |
| Buyer clarity              |      5 | The primary customer is specific and credible                    |
| Scalability                |      5 | Expansion path to adjacent workflows and industries is plausible |
| Venture potential          |      5 | The project looks like a startup wedge, not just a feature       |
| Demo quality / GTM clarity |      5 | The pitch explains problem, workflow, ROI, and expansion simply  |

## Full-score indicators

* clear primary buyer: warehouse manager, ops lead, safety manager
* repeated workflow: recurring safety checks, retraining, resubmission
* expansion story: PPE, dock safety, pallet handling, manufacturing procedures
* the demo makes the ROI intuitive: less manual review, faster training, better consistency
* the product is framed as audit/coaching support, not legal certification replacement

## Warning signs

* too forklift-narrow with no platform story
* unclear who pays
* no repeat-usage narrative
* overclaiming legal compliance or certification

## Internal target score

**21 to 24 / 25**

---

# ClipGuard target scorecard

| Pillar                           | Target Score |
| -------------------------------- | -----------: |
| Track Integration & Synergy      |           22 |
| Ecosystem & Tooling Mastery      |           22 |
| Technical Execution & Innovation |           22 |
| Real-World Potential & GTM       |           23 |
| **Total**                        | **89 / 100** |

## Stretch target

If the demo is polished and every partner integration is visible:
**92 to 95 / 100**

That is the “near-perfect” zone.

---

# Prize alignment matrix

## Beta Fund Prize

### What matters most

* startup wedge
* multi-track logic
* technical credibility
* enterprise viability

### ClipGuard fit

Strong, if framed as a venture-scale industrial safety workflow platform.

### Internal requirement

* must show scale path beyond forklifts
* must show verification and synthetic scenario logic

---

## Audience Favorite

### What matters most

* easy-to-understand problem
* visual before/after value
* polished live demo

### ClipGuard fit

Strong, if the workflow is simple:
PDF -> video -> report -> iMessage coaching

### Internal requirement

* demo must be visually clean
* keep language non-technical during pitch

---

## Builder Influence

### What matters most

* social proof
* visual storytelling
* memorable product name and screenshots

### ClipGuard fit

Moderate to strong.

### Internal requirement

* capture screenshots of upload screen, report screen, iMessage thread
* post one short build story and one demo clip

---

## Rapid Builder Awards

### What matters most

* obvious shipping velocity
* coherent prototype
* high polish under time pressure

### ClipGuard fit

Strong if scope remains tight.

### Internal requirement

* do not overbuild
* prioritize one reliable golden flow

---

## Photon Prize

### What matters most

* best interface using Spectrum
* iMessage integration is required

### ClipGuard fit

Very strong.

### Internal requirement

* iMessage must be central to the experience, not an afterthought

---

## Trae Prize

### What matters most

* evidence you used Trae during development

### ClipGuard fit

Good if documented.

### Internal requirement

* collect screenshots while building
* include them in final deck/demo

---

## Cumulus Labs / IonRouter Prize

### What matters most

* visible use of vision/multimodal models

### ClipGuard fit

Very strong.

### Internal requirement

* explicitly show that analysis is powered by IonRouter in the architecture or report flow

---

## Butterbase Prize

### What matters most

* the app is built and deployed on Butterbase

### ClipGuard fit

Strong if used for actual persistence and deployment.

### Internal requirement

* store PDFs, videos, reports, or app data in Butterbase-backed flows

---

# Demo scoring checklist

Use this before presenting.

## Track integration

* [ ] Track 1 is obvious from the first 20 seconds
* [ ] Track 4 is visible on screen, not just mentioned
* [ ] synthetic scenarios clearly strengthen the main workflow

## Tooling mastery

* [ ] Photon iMessage flow works or is clearly demoed
* [ ] IonRouter is used in the analysis path
* [ ] Butterbase is used for storage or deployment
* [ ] Trae screenshots are ready
* [ ] report includes verification metadata

## Technical execution

* [ ] SOP upload works
* [ ] video upload works
* [ ] report renders correctly
* [ ] timestamps/confidence appear in findings
* [ ] coaching can be sent to worker

## GTM / venture quality

* [ ] buyer is named clearly
* [ ] problem is specific and expensive
* [ ] wedge is narrow but expandable
* [ ] expansion path is stated in one sentence
* [ ] project is framed as audit/coaching support, not certification replacement

---

# Feature priority by scoring impact

## Tier 1: highest scoring impact

1. SOP -> video -> verified report workflow
2. Photon iMessage coaching
3. synthetic scenario panel for Track 4
4. verification fields in every major finding
5. Butterbase-backed file/report persistence

## Tier 2: useful if time permits

1. mini worker quiz
2. compare good vs bad submission
3. evidence frame thumbnails
4. manager status updates like “retraining requested”

## Tier 3: low value for judging in this event

1. custom auth
2. complex analytics dashboard
3. multi-tenant admin controls
4. broad workflow coverage beyond one hero use case

---

# Self-evaluation rubric for the team

Score each item from 0 to 2.

## Product clarity

* [ ] one-sentence pitch is clear
* [ ] workflow is understandable in under 30 seconds
* [ ] buyer is obvious
* [ ] output is actionable
* [ ] expansion path is credible

## Technical credibility

* [ ] findings are structured
* [ ] findings include evidence
* [ ] confidence is shown
* [ ] verification status is shown
* [ ] synthetic data use is visible

## Sponsor alignment

* [ ] Photon visible
* [ ] Trae visible
* [ ] Butterbase visible
* [ ] IonRouter visible
* [ ] MiroMind-style verification visible

## Demo readiness

* [ ] golden path rehearsed
* [ ] fallback SOP ready
* [ ] fallback video ready
* [ ] screenshots ready
* [ ] short pitch memorized

### Score bands

* **34 to 40**: strong chance of standing out
* **28 to 33**: competitive but incomplete
* **20 to 27**: likely interesting, but not top-tier
* **below 20**: too thin or poorly aligned

---

# Final internal guidance

To maximize score, ClipGuard should be presented as:

> A verified warehouse safety agent that bridges Track 1 and Track 4 by turning SOPs and worker videos into evidence-backed compliance coaching, strengthened by synthetic warehouse failure scenarios where real edge-case data is limited.

If the team executes the golden workflow, shows real partner-tool usage, and makes verification visible in the report, the project can score in the **high 80s to mid 90s** range on this internal model.
