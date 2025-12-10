-- Create Users Table
CREATE TABLE users (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insert Default Admin (Password: admin123)
-- Note: In a real app, use hashed passwords. For this demo, we'll store plain text or simple hash in code.
INSERT INTO users (username, password) VALUES ('admin', '$2b$10$YourHashedPasswordHere');

-- Create Products Table
CREATE TABLE products (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    type TEXT CHECK (type IN ('Satuan', 'Kemasan')),
    min_stock INTEGER DEFAULT 0,
    image_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create Stock In Table (Batches)
CREATE TABLE stock_in (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    product_id UUID REFERENCES products(id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    remaining_qty INTEGER NOT NULL CHECK (remaining_qty >= 0),
    cost_price DECIMAL(10, 2),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create Stock Out Table
CREATE TABLE stock_out (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    product_id UUID REFERENCES products(id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create Stock Out Details Table (FIFO)
CREATE TABLE stock_out_details (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    stock_out_id UUID REFERENCES stock_out(id) ON DELETE CASCADE,
    stock_in_id UUID REFERENCES stock_in(id),
    quantity INTEGER NOT NULL,
    price_at_time DECIMAL(10, 2),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- View to calculate total stock
CREATE VIEW product_stock AS
SELECT 
    p.id,
    p.code,
    p.name,
    p.type,
    p.image_url,
    COALESCE(SUM(s.remaining_qty), 0) as total_stock
FROM products p
LEFT JOIN stock_in s ON p.id = s.product_id
GROUP BY p.id;
