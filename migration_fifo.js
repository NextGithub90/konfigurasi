const supabase = require('./config/supabase');

async function migrate() {
    console.log("Mulai update database...");

    const createTableQuery = `
    CREATE TABLE IF NOT EXISTS stock_out_details (
        id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
        stock_out_id UUID REFERENCES stock_out(id) ON DELETE CASCADE,
        stock_in_id UUID REFERENCES stock_in(id),
        quantity INTEGER NOT NULL,
        price_at_time DECIMAL(10, 2),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );
    `;

    const { error } = await supabase.rpc('run_sql_query', { query: createTableQuery });

    // Fallback if RPC is not enabled (standard Supabase usually doesn't allow raw SQL via client easily without a function)
    // We will try to just inform the user, but let's try to see if we can use a workaround or if the user needs to run it manually.
    // actually, for this environment, the best way is to provide the SQL to the user.
    
    console.log("SQL untuk dijalankan di Supabase SQL Editor:");
    console.log(createTableQuery);
}

migrate();