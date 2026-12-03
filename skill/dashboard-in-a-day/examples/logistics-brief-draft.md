# DRAFT: SendFast Logistics (for the owner to correct)

Nothing here is decided. It exists so the intake can start from something to react to, and to test whether `intake.md` asks the right questions. Every line is a proposal.

## The business (proposal)

SendFast Logistics: a B2B delivery and freight network for merchants across West and East African cities (Lagos, Abuja, Accra, Nairobi...). Loop: quote, booking, pickup, line-haul between hubs, last-mile delivery, proof of delivery, invoice, repeat or churn. Same brand and dark identity as SendFast.

## Sources (proposal)

- **Order management** (merchant booking portals and an ops system): messy, swappable, one map per system. Orders, parcels, status events.
- **Hub scans and fleet telematics**: stable. Scan events at hubs, vehicle GPS pings, routes.
- **Billing**: stable. Customers, invoices, claims and credit notes.
- **Rate cards** with effective dates (a renegotiated price must not rewrite last year), and a **geography reference table** (hubs, cities, lanes with coordinates). The map needs this table in the contract.

## Pages (proposal)

Network map (interactive; first page? the owner decides), Delivery performance, Lanes and hubs, Customers (retention, concentration), Cost and fleet, Revenue. Drill target: Shipment 360 (and Customer 360).

## Metrics to define first (proposal)

On-time delivery rate, first-attempt delivery rate, delivery time (median, hours), hub dwell time, cost per parcel, damage and loss rate, claims rate, vehicle utilisation, revenue per lane, customer retention, top-customer concentration, quote-to-booking conversion. For each, ask whether the business can actually know it from the sources (a parcel with no delivery scan is late or lost?).

## Planted stories (proposal)

A hub that backs up in one month; a lane that runs late in the rainy season; a carrier or driver group that misses windows; one customer that carries a third of volume; a price-rise cohort that churns; a December peak. Each needs a raw-table detection rule fixed beforehand.

## Map decisions to settle in the brief

Which places and lanes are on it; what colour means; what one click does (open that place's shipments in the standard list window); the same data as a sortable table; phone behaviour; geometry size in the static demo.

## Questions for the owner

Name and logo for the logistics brand; the first page; real cities or invented ones; whether routes (lines) or places (areas) carry the story; how many hubs and lanes make a believable network.
