\# KonsignaTanaw – Consignment Shop Payouts



\*\*Developer:\*\* Daniel Bacong (BSIT-3C)



\## The Problem in My Own Words



The consignment shop in Bagong Tanaw handles items from around 60 local sellers, but sales and item records are currently written manually on tags and in a ledger. This makes it difficult and time-consuming to calculate each seller's monthly earnings and sometimes causes disagreements about payouts.



KonsignaTanaw will organize consignor information, track consigned items and sales, and automatically calculate the correct monthly payout for each seller.



\## Roles



| Role | What They Can Do |

|---|---|

| Shop Staff | Manage consignors, add and update consigned items, record sales, manage payouts, and view all shop records. |

| Consignor | View their own consigned items, check sold and unsold items, and view their sales and monthly payout history. |



\## Resources (My Database Tables)



| Resource | Main Fields |

|---|---|

| Users | id, full\_name, email, password\_hash, role, created\_at |

| Consignors | id, user\_id, contact\_number, commission\_rate, created\_at |

| Consigned Items | id, consignor\_id, item\_name, description, category, price, date\_received, status, created\_at |

| Sales | id, item\_id, consignor\_id, selling\_price, sale\_date, shop\_commission, consignor\_payout, created\_at |

| Payouts | id, consignor\_id, payout\_month, total\_sales, total\_commission, total\_payout, payout\_status, paid\_at, created\_at |



\## Key Features



The system calculates the monthly payout of each consignor by adding their total sales and subtracting the shop's commission based on their agreed commission rate.



It also identifies items that have remained unsold for more than 60 days so shop staff can arrange their return to the consignors.



These calculations and restrictions are checked in PHP to prevent users from changing amounts or accessing records they are not authorized to see.



\## Rules (Who Can Do What)



1\. Only shop staff can create, edit, and delete consignor records.

2\. Only shop staff can add, update, and delete consigned items.

3\. Only shop staff can record, update, and delete sales.

4\. Consignors can only view their own items, sales, and payout history.

5\. The system must calculate shop commissions and consignor payouts on the PHP backend.

6\. Only shop staff can create and process consignor payouts.

7\. A payout that has already been paid cannot be processed again.

8\. Items unsold for more than 60 days must be identified for possible return.

9\. Sales included in an existing payout cannot be updated or deleted.

10\. All protected API endpoints must verify the user's login status and role before allowing access.



\## API Endpoints



| Endpoint | Methods | Purpose |

|---|---|---|

| `login.php` | POST | Authenticate users |

| `consignors.php` | GET, POST, PUT, DELETE | Manage consignors |

| `consigned\_items.php` | GET, POST, PUT, DELETE | Manage consigned items |

| `sales.php` | GET, POST, PUT, DELETE | Manage sales |

| `payouts.php` | GET, POST, PUT | View and manage payouts |

| `system_status.php` | GET | Check API and database connection |



\## Technology Used



\- PHP (Plain PHP)

\- MySQL / MariaDB

\- XAMPP

\- Postman

\- Git and GitHub



\## Database



\*\*Database Name:\*\* `konsignatanaw\_db`



The database contains five main tables: `users`, `consignors`, `consigned\_items`, `sales`, and `payouts`.



