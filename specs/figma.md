# Figma · MVP 1 screen map

[Delivery plan](README.md) · [Open the Figma page](https://www.figma.com/design/Gvp4b24uKZJmzlEAXPPOSl/App?node-id=51-30541)

The 18 groups cover 72 states, split evenly between the cart and dispatch. Each suffix from .1 through .4 follows the order of the four frames in its group. Several states may share a route. Prototype shortcuts and guides are excluded.

The baseline column describes the imported web revision `be96f42`. **Demo** means the action ran in memory, **Partial** means related behavior existed, and **Missing** means the flow was absent. See the linked specs for current work. Frame names are translated into English.

## Cart · /app

### A01 · Team access

WICK-01 uses preconfigured accounts. Activation and recovery are part of WICK-02.

| State | Figma screen | Baseline | Delivery |
| --- | --- | --- | --- |
| A01.1 | Sign in to Wick | Missing | [WICK-02](WICK-02.md) |
| A01.2 | First sign-in | Missing | [WICK-02](WICK-02.md) |
| A01.3 | Recover access | Missing | [WICK-02](WICK-02.md) |
| A01.4 | Create a password | Missing | [WICK-02](WICK-02.md) |

### A02 · Cart selection

WICK-02 lists only authorized, active carts and remembers one selection per membership. An operator with no assignment can recheck access or change accounts.

| State | Figma screen | Baseline | Delivery |
| --- | --- | --- | --- |
| A02.1 | Confirm cart | Missing | [WICK-02](WICK-02.md) |
| A02.2 | Switch location | Missing | [WICK-02](WICK-02.md) |
| A02.3 | No assigned location | Missing | [WICK-02](WICK-02.md) |
| A02.4 | Access error | Missing | [WICK-02](WICK-02.md) |

### A03 · Request supplies

Select one or more supplies, adjust quantities, set priority and review before submitting.

| State | Figma screen | Baseline | Delivery |
| --- | --- | --- | --- |
| A03.1 | My cart | Partial | [WICK-01](WICK-01.md) |
| A03.2 | Choose a supply | Partial | [WICK-01](WICK-01.md) |
| A03.3 | Quantity and urgency | Partial | [WICK-01](WICK-01.md) |
| A03.4 | Review request | Missing | [WICK-01](WICK-01.md) |

### A04 · Tracking

The API records each transition. Display the courier and ETA after dispatch.

| State | Figma screen | Baseline | Delivery |
| --- | --- | --- | --- |
| A04.1 | Request sent | Demo | [WICK-01](WICK-01.md) |
| A04.2 | Being prepared | Demo | [WICK-01](WICK-01.md) |
| A04.3 | On the way | Partial | [WICK-01](WICK-01.md) |
| A04.4 | Check delivery | Partial | [WICK-01](WICK-01.md) |

### A05 · Receipt and history

The first release records receipt. WICK-06 expands historical searches and repeat requests.

| State | Figma screen | Baseline | Delivery |
| --- | --- | --- | --- |
| A05.1 | Delivery confirmed | Demo | [WICK-01](WICK-01.md) |
| A05.2 | Cart history | Partial | [WICK-06](WICK-06.md) |
| A05.3 | Previous delivery details | Partial | [WICK-06](WICK-06.md) |
| A05.4 | Past cancellation | Partial | [WICK-06](WICK-06.md) |

### A06 · Open requests

Distinguish a pending retry from a separate request for the same supply.

| State | Figma screen | Baseline | Delivery |
| --- | --- | --- | --- |
| A06.1 | Home with an open request | Partial | [WICK-03](WICK-03.md) |
| A06.2 | Possible duplicate | Missing | [WICK-03](WICK-03.md) |
| A06.3 | Submission pending | Missing | [WICK-03](WICK-03.md) |
| A06.4 | No requests at this location | Demo | [WICK-03](WICK-03.md) |

### A07 · Cancellation and shortages

Cancellation is available in the demo. The integrated flow needs a reason and a concurrency check.

| State | Figma screen | Baseline | Delivery |
| --- | --- | --- | --- |
| A07.1 | Cancel request? | Demo | [WICK-04](WICK-04.md) |
| A07.2 | Request canceled | Demo | [WICK-04](WICK-04.md) |
| A07.3 | Already claimed | Partial | [WICK-04](WICK-04.md) |
| A07.4 | Out of stock at dispatch | Missing | [WICK-04](WICK-04.md) |

### A08 · Replacements

Report the damaged item and track its replacement against the original request.

| State | Figma screen | Baseline | Delivery |
| --- | --- | --- | --- |
| A08.1 | Report damaged item | Missing | [WICK-05](WICK-05.md) |
| A08.2 | Issue reported | Missing | [WICK-05](WICK-05.md) |
| A08.3 | Replacement on the way | Missing | [WICK-05](WICK-05.md) |
| A08.4 | Replacement received | Missing | [WICK-05](WICK-05.md) |

### A09 · Profile and notifications

Keep account, help and alerts separate from demo shortcuts.

| State | Figma screen | Baseline | Delivery |
| --- | --- | --- | --- |
| A09.1 | My profile | Missing | [WICK-06](WICK-06.md) |
| A09.2 | Notifications | Missing | [WICK-06](WICK-06.md) |
| A09.3 | How to request supplies | Missing | [WICK-06](WICK-06.md) |
| A09.4 | Sign out | Missing | [WICK-02](WICK-02.md) |

## Dispatch · /painel

### P01 · Sign-in and setup

The first release uses a seeded dispatch team. Setup belongs to WICK-02.

| State | Figma screen | Baseline | Delivery |
| --- | --- | --- | --- |
| P01.1 | Sign in to dispatch | Missing | [WICK-02](WICK-02.md) |
| P01.2 | Recover access | Missing | [WICK-02](WICK-02.md) |
| P01.3 | Create a new password | Missing | [WICK-02](WICK-02.md) |
| P01.4 | Set up dispatch | Missing | [WICK-02](WICK-02.md) |

### P02 · Overview

Link counts and notifications to the relevant queue. Show when a connection is lost.

| State | Figma screen | Baseline | Delivery |
| --- | --- | --- | --- |
| P02.1 | Overview | Partial | [WICK-06](WICK-06.md) |
| P02.2 | Notifications | Missing | [WICK-06](WICK-06.md) |
| P02.3 | My account | Missing | [WICK-06](WICK-06.md) |
| P02.4 | Offline | Partial | [WICK-03](WICK-03.md) |

### P03 · Replenishment queue

Compare locations and wait times. Filter by stage, priority and location.

| State | Figma screen | Baseline | Delivery |
| --- | --- | --- | --- |
| P03.1 | Replenishment queue | Demo | [WICK-01](WICK-01.md) |
| P03.2 | Filter by priority or location | Missing | [WICK-01](WICK-01.md) |
| P03.3 | Request from another location | Partial | [WICK-01](WICK-01.md) |
| P03.4 | Queue clear | Demo | [WICK-01](WICK-01.md) |

### P04 · Preparation and delivery

The team member who claims the request supplies the courier and ETA. Both sides can read the receipt.

| State | Figma screen | Baseline | Delivery |
| --- | --- | --- | --- |
| P04.1 | Prepare request | Demo | [WICK-01](WICK-01.md) |
| P04.2 | Dispatch request | Partial | [WICK-01](WICK-01.md) |
| P04.3 | Request on the way | Partial | [WICK-01](WICK-01.md) |
| P04.4 | Proof of delivery | Partial | [WICK-01](WICK-01.md) |

### P05 · Issues and history

Keep declines, cancellations and delivery issues visible after the active queue changes.

| State | Figma screen | Baseline | Delivery |
| --- | --- | --- | --- |
| P05.1 | Unfulfilled request | Missing | [WICK-04](WICK-04.md) |
| P05.2 | Delivery issue | Missing | [WICK-05](WICK-05.md) |
| P05.3 | Replenishment history | Partial | [WICK-06](WICK-06.md) |
| P05.4 | Cancellation record | Missing | [WICK-06](WICK-06.md) |

### P06 · Resolution

Show the outcome, reason and remaining work.

| State | Figma screen | Baseline | Delivery |
| --- | --- | --- | --- |
| P06.1 | Canceled by operator | Missing | [WICK-04](WICK-04.md) |
| P06.2 | Unable to fulfill | Missing | [WICK-04](WICK-04.md) |
| P06.3 | Replacement completed | Missing | [WICK-05](WICK-05.md) |
| P06.4 | Open requests | Partial | [WICK-04](WICK-04.md) |

### P07 · Carts

Validate tenant access before listing, creating or editing a location.

| State | Figma screen | Baseline | Delivery |
| --- | --- | --- | --- |
| P07.1 | Carts | Missing | [WICK-02](WICK-02.md) |
| P07.2 | Cart 024 details | Missing | [WICK-02](WICK-02.md) |
| P07.3 | New cart | Missing | [WICK-02](WICK-02.md) |
| P07.4 | Location created | Missing | [WICK-02](WICK-02.md) |

### P08 · Supply catalog

Manage packaging and availability. WICK-01 provides read access for approved supplies.

| State | Figma screen | Baseline | Delivery |
| --- | --- | --- | --- |
| P08.1 | Supplies | Missing | [WICK-02](WICK-02.md) |
| P08.2 | Edit supply | Missing | [WICK-02](WICK-02.md) |
| P08.3 | New supply | Missing | [WICK-02](WICK-02.md) |
| P08.4 | Supply created | Missing | [WICK-02](WICK-02.md) |

### P09 · Team access

Assign a role and location, invite a person and track activation.

| State | Figma screen | Baseline | Delivery |
| --- | --- | --- | --- |
| P09.1 | Team and access | Missing | [WICK-02](WICK-02.md) |
| P09.2 | Lucas Alves’s profile | Missing | [WICK-02](WICK-02.md) |
| P09.3 | Create access | Missing | [WICK-02](WICK-02.md) |
| P09.4 | Activate access | Missing | [WICK-02](WICK-02.md) |
