
-- KONSIGNATANAW - CONSIGNMENT SHOP PAYOUTS
-- Activity #3: Database
-- Do not add CREATE DATABASE or USE.
-- The server selects the database automatically.

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS payouts;
DROP TABLE IF EXISTS sales;
DROP TABLE IF EXISTS consigned_items;
DROP TABLE IF EXISTS consignors;
DROP TABLE IF EXISTS users;

SET FOREIGN_KEY_CHECKS = 1;

-- 1. USERS: Login accounts and roles
CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('shop_staff', 'consignor') NOT NULL DEFAULT 'consignor',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. CONSIGNORS: Seller profiles
CREATE TABLE consignors (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    contact_number VARCHAR(20),
    commission_rate DECIMAL(5,2) NOT NULL DEFAULT 10.00,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
        ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. CONSIGNED ITEMS: Items received from sellers
CREATE TABLE consigned_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    consignor_id INT NOT NULL,
    item_name VARCHAR(150) NOT NULL,
    description TEXT,
    category VARCHAR(100),
    price DECIMAL(10,2) NOT NULL,
    date_received DATE NOT NULL,
    status ENUM('available', 'sold', 'returned')
        NOT NULL DEFAULT 'available',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (consignor_id) REFERENCES consignors(id)
        ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. SALES: Sold items and calculated amounts
CREATE TABLE sales (
    id INT AUTO_INCREMENT PRIMARY KEY,
    item_id INT NOT NULL UNIQUE,
    consignor_id INT NOT NULL,
    selling_price DECIMAL(10,2) NOT NULL,
    sale_date DATE NOT NULL,
    shop_commission DECIMAL(10,2) NOT NULL,
    consignor_payout DECIMAL(10,2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (item_id) REFERENCES consigned_items(id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    FOREIGN KEY (consignor_id) REFERENCES consignors(id)
        ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. PAYOUTS: Monthly seller payout records
CREATE TABLE payouts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    consignor_id INT NOT NULL,
    payout_month DATE NOT NULL,
    total_sales DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    total_commission DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    total_payout DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    payout_status ENUM('pending', 'paid') NOT NULL DEFAULT 'pending',
    paid_at DATETIME NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_monthly_payout (consignor_id, payout_month),
    FOREIGN KEY (consignor_id) REFERENCES consignors(id)
        ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- SAMPLE DATA

-- 1. Users
-- Demo accounts:
-- Admin: admin@konsignatanaw.com / admin@123
-- Juan: juan@example.com / seller@123
-- Maria: maria@example.com / seller@123
-- Pedro: pedro@example.com / seller@123

INSERT INTO users (full_name, email, password_hash, role) VALUES
('Shop Administrator', 'admin@konsignatanaw.com',
'$2y$12$xoocHJfdDt/37/9qAq8eXeG6vt8XBVczY2huj5v.6NPG6W0W2HfIK', 'shop_staff'),
('Juan Dela Cruz', 'juan@example.com',
'$2y$12$Z1P0ot1FEbX4VkETOJdifecFiqgFNNC6Ff.MPW2cNGWFRpjq0y7Hu', 'consignor'),
('Maria Santos', 'maria@example.com',
'$2y$12$Z1P0ot1FEbX4VkETOJdifecFiqgFNNC6Ff.MPW2cNGWFRpjq0y7Hu', 'consignor'),
('Pedro Reyes', 'pedro@example.com',
'$2y$12$Z1P0ot1FEbX4VkETOJdifecFiqgFNNC6Ff.MPW2cNGWFRpjq0y7Hu', 'consignor');

-- 2. Consignors
INSERT INTO consignors (user_id, contact_number, commission_rate) VALUES
(2, '09171234567', 10.00),
(3, '09181234567', 15.00),
(4, '09191234567', 10.00);

-- 3. Consigned Items
INSERT INTO consigned_items
(consignor_id, item_name, description, category, price, date_received, status)
VALUES
-- PASS: Older than 60 days and still available
(1, 'Vintage Jacket', 'Secondhand jacket', 'Clothing', 500.00, '2026-08-01', 'available'),

-- PASS: Sold item with corresponding sale
(1, 'Denim Pants', 'Blue denim pants', 'Clothing', 400.00, '2026-11-10', 'sold'),

(2, 'Table Lamp', 'Decorative lamp', 'Home', 350.00, '2026-11-15', 'sold'),

-- FAIL test for old-item rule: recent item, should NOT be flagged
(2, 'Wall Clock', 'Wooden wall clock', 'Home', 600.00, '2026-11-20', 'available'),

-- PASS: Another old unsold item
(3, 'Backpack', 'Black backpack', 'Accessories', 450.00, '2026-09-01', 'available');

-- 4. Sales
INSERT INTO sales
(item_id, consignor_id, selling_price, sale_date, shop_commission, consignor_payout)
VALUES
(2, 1, 400.00, '2026-11-20', 40.00, 360.00),
(3, 2, 350.00, '2026-11-22', 52.50, 297.50);

-- 5. Monthly Payouts
INSERT INTO payouts
(consignor_id, payout_month, total_sales, total_commission, total_payout, payout_status)
VALUES
(1, '2026-11-01', 400.00, 40.00, 360.00, 'pending'),
(2, '2026-11-01', 350.00, 52.50, 297.50, 'pending');
