require("dotenv").config();
const { createClient } = require("@supabase/supabase-js");

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;

let supabase;

if (supabaseUrl && supabaseUrl.startsWith("http") && supabaseKey) {
  supabase = createClient(supabaseUrl, supabaseKey);
} else {
  console.warn("Supabase credentials missing or invalid. Using mock client.");
  // Mock client to prevent crash, but operations will fail
  supabase = {
    from: () => ({
      select: () => Promise.resolve({ data: [], error: "Mock Client: No DB connection" }),
      insert: () => Promise.resolve({ data: [], error: "Mock Client: No DB connection" }),
      update: () => Promise.resolve({ data: [], error: "Mock Client: No DB connection" }),
      delete: () => Promise.resolve({ data: [], error: "Mock Client: No DB connection" }),
      eq: function () {
        return this;
      },
      single: function () {
        return this;
      },
      order: function () {
        return this;
      },
      gt: function () {
        return this;
      },
    }),
  };
}

module.exports = supabase;
