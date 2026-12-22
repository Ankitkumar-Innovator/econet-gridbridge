# GridBridge ⚡

**A lightweight, interactive prototype for planning phased AI data center launches.**  
Built collaboratively by **Team Econet** using vanilla HTML, CSS, and JavaScript — no backend required.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-1d4ed8?style=for-the-badge)](https://ankitkumar-innovator.github.io/econet-gridbridge/)
![Stack](https://img.shields.io/badge/Stack-HTML%20%7C%20CSS%20%7C%20JavaScript-374151?style=for-the-badge)
![State](https://img.shields.io/badge/State-localStorage%20Sync-166534?style=for-the-badge)
![Team](https://img.shields.io/badge/Team-4%20Contributors-f59e0b?style=for-the-badge)

---

## 📌 Problem & Solution

**The Problem:**  
An AI data center near a city faces a **4-year utility grid power delay**, uncertain permits and fuel supply for on-site generation, and community pushback over **noise and heavy water consumption**. Waiting for full grid capacity puts early AI customer contracts at risk.

**Our Solution — GridBridge:**  
Instead of an all-or-nothing 4-year wait, **GridBridge** models a **phased launch** combining:
- **Partial grid power + modular battery storage (BESS)** to bring initial AI server halls online early.
- **Closed-loop liquid cooling with dry coolers** to drastically reduce water consumption and keep outdoor noise low.
- **Shared role-based coordination** between Planners, Utility Coordinators, and Community/Admin Reviewers using live browser state.

---

## ✨ Key Features

- **Role Selector & Shared State (`index.html`)** — Switch between three stakeholder views with a live active-phase status strip and one-click **Reset Demo Data**.
- **Planner Console (`pages/planner.html`)** — Select launch phases (**Hall 1** / **Hall 2**), inspect grid vs. battery MW splits, check cooling water/noise metrics, and handle **noise/permit limit alerts** with a fallback action before submitting.
- **Utility & Grid Approvals (`pages/utility.html`)** — Review incoming phase requests, **Approve** or **Hold** stages, and automatically block approval whenever a phase exceeds the noise threshold.
- **Community & Admin Overview (`pages/overview.html`)** — Track approved phases, total planned capacity (MW), average noise (dB), water recycling rates, and permit status in one summary dashboard.
- **Zero-Backend Sync** — All views read and write to a single `localStorage` dataset via `js/data.js`, so actions taken in one role immediately reflect across the others.

---

## 🔄 End-to-End User Flow

```text
index.html (Role Selector)
   ├──▶ Planner Console: Select Hall 2 → Sees Noise Alert (>55 dB) → Applies Fallback → Submits
   ├──▶ Utility View: Reviews Request → Approves or Holds (blocked if limits exceeded)
   └──▶ Community/Admin Overview: Monitors Approved Phases, MW, Water, Noise & Permits
