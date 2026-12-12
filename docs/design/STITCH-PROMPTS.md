# Stitch prompts: HoReCa, "Warm Café"

Run prompt 1 first (mobile mode), then the others in the same project.

## 1. Style + Home
Design a mobile app (390x844) called HoReCa, an inventory and sales app for cafés and restaurants.
Visual style "Warm Café": warm, rounded, friendly.
Background #FBF6EF, cards #FFFFFF with 1px border #EADFD1, text #2B1B12, muted text #6F5B4C, primary #8A4B24 (white text), accent #D98E4A.
Headings and large numbers in Fraunces, body in Nunito Sans. Card radius 16px, buttons are full pills, 52px high.
Status pills, always icon + label: In stock (#E5F0E1 / #2F6B2A), Low (#FCEBCB / #8A5300), Out (#F9DEDA / #A8261B).
Bottom tabs: Home, Sell, Stock, Menu, More.

First screen, Home for a manager: business name "Corner Café" with a switcher, alerts bell with badge, today's sales 1,284.50 (no currency symbol), items sold, in/low/out stock counts, "New sale" and "Stock in" buttons, a "Running low" list: Coffee beans 486 g (min 500 g, Low), Vanilla syrup 0 ml (min 250 ml, Out).

## 2. Sell
Same style. Sell screen: search field, 2-column grid of menu items with prices (Latte 4.50, Cappuccino 4.20, Flat white 4.30, Espresso 2.80, Croissant 3.20), Vanilla latte shown as out of stock. No category filters. Cart bottom sheet with quantity steppers, total and a "Record sale" button.

## 3. Sale failed
Same style. Sheet shown when a sale cannot be recorded for lack of stock: nothing was deducted; list each short ingredient with required and available amounts, each with a "Stock in" action.

## 4. Stock list
Same style. Search, filter chips All / Low / Out, rows with product name, category, quantity with unit, minimum, status pill and a level bar.

## 5. Stock item detail
Same style. Coffee beans: current quantity, minimum, status, "Stock in" and "Log waste" buttons, small consumption chart, history of stock changes with type, amount and who did it.

## 6. Alerts
Same style. Alerts inbox grouped by day: Low stock, Out of stock, Stock restored, unread state, "Mark all read".

## 7. Dark mode (after the light screens)
Same layouts in dark mode: background #0F1113, cards #1A1D21, borders #2E333A, text #F4F5F6, muted #A7AFB9, primary #C6F24E with text #14180A.
