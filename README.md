My system: KonsignaTanaw – Consignment Shop Payouts

Developer: Daniel Bacong (BSIT-3C)

The problem in my own words

The consignment shop in Bagong Tanaw handles items from around 60 local sellers, but sales and item records are currently written manually on tags and in a ledger. This makes it difficult and time-consuming to calculate each seller's monthly earnings and sometimes causes disagreements about payouts. KonsignaTanaw will organize consignor information, track consigned items and sales, and automatically calculate the correct monthly payout for each seller.

Roles

Role

What they can do

Shop Staff

Manage consignors, add and update consigned items, record sales, manage payouts, and view all shop records.

Consignor

View their own consigned items, check sold and unsold items, and view their sales and monthly payout history.

Resources (my database tables)

Resource

Fields

Consignors

id, full_name, email, password, commission_rate, contact_number, created_at

Consigned Items

id, consignor_id, item_name, description, category, price, date_received, status

Sales

id, item_id, consignor_id, selling_price, sale_date, shop_commission, consignor_payout

Key feature

The system calculates the monthly payout of each consignor by adding their total sales and subtracting the shop's commission based on their agreed commission rate. It also identifies items that have remained unsold for more than 60 days so shop staff can arrange their return to the consignors. These calculations and restrictions must be checked in PHP to prevent users from changing amounts or accessing records they are not authorized to see.

Rules (who can do what)

Only shop staff can create, edit, and delete consignor records.

Only shop staff can add, update, and delete consigned items.

Only shop staff can record, update, and delete sales.

Consignors can only view their own items, sales, and payout history.

The system must calculate shop commissions and consignor payouts on the PHP backend.

Only shop staff can manage and process consignor payouts.

Items unsold for more than 60 days must be identified for possible return.

All protected API endpoints must verify the user's login status and role before allowing access.