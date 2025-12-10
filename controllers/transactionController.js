const supabase = require("../config/supabase");

const transactionController = {
  stockInPage: async (req, res) => {
    try {
      const { data: products } = await supabase.from("products").select("*").order("name");

      // Fetch Stock In History
      const { data: stockInHistory, error } = await supabase.from("stock_in").select("*, products(code, name)").order("created_at", { ascending: false });

      res.render("stock_in", {
        products: products || [],
        history: stockInHistory || [],
        title: "Stok Masuk",
        moment: require("moment"),
      });
    } catch (error) {
      console.error(error);
      res.render("stock_in", { products: [], history: [], title: "Stok Masuk", error: "Database Connection Error" });
    }
  },

  stockIn: async (req, res) => {
    try {
      const { product_id, quantity, cost_price } = req.body;
      const qty = parseInt(quantity);

      await supabase.from("stock_in").insert([
        {
          product_id,
          quantity: qty,
          remaining_qty: qty,
          cost_price: cost_price || 0,
        },
      ]);

      res.redirect("/transactions/in");
    } catch (error) {
      console.error(error);
      res.redirect("/transactions/in?error=Failed");
    }
  },

  stockOutPage: async (req, res) => {
    try {
      const { data: products } = await supabase.from("products").select("*").order("name");

      // Fetch Stock Out History with Details
      // We need to fetch stock_out and manually join or use Supabase relations if set up perfectly.
      // Assuming relations: stock_out -> stock_out_details -> stock_in
      const { data: stockOutHistory, error } = await supabase
        .from("stock_out")
        .select(
          `
          *,
          products (code, name),
          stock_out_details (
            quantity,
            price_at_time,
            stock_in (
              created_at
            )
          )
        `
        )
        .order("created_at", { ascending: false });

      if (error) throw error;

      res.render("stock_out", {
        products: products || [],
        history: stockOutHistory || [],
        title: "Stok Keluar",
        moment: require("moment"),
      });
    } catch (error) {
      console.error(error);
      res.render("stock_out", { products: [], history: [], title: "Stok Keluar", error: "Database Connection Error" });
    }
  },

  stockOut: async (req, res) => {
    try {
      const { product_id, quantity, notes } = req.body;
      let qtyToTake = parseInt(quantity);

      // Fetch available batches ordered by time (FIFO)
      const { data: batches, error } = await supabase.from("stock_in").select("*").eq("product_id", product_id).gt("remaining_qty", 0).order("created_at", { ascending: true });

      if (error) throw error;

      // Calculate total available
      const totalAvailable = batches.reduce((sum, b) => sum + b.remaining_qty, 0);
      if (totalAvailable < qtyToTake) {
        return res.send('<script>alert("Stok tidak mencukupi!"); window.location.href="/transactions/out";</script>');
      }

      // Process FIFO
      const stockOutDetails = [];
      const originalQty = parseInt(quantity);
      let remainingToTake = originalQty;

      // 1. Insert Stock Out Record FIRST to get ID
      const { data: outRecord, error: outError } = await supabase
        .from("stock_out")
        .insert([
          {
            product_id,
            quantity: originalQty,
            notes,
          },
        ])
        .select()
        .single();

      if (outError) throw outError;
      const stockOutId = outRecord.id;

      // 2. Process Batches and Record Details
      for (let batch of batches) {
        if (remainingToTake <= 0) break;

        let take = Math.min(batch.remaining_qty, remainingToTake);

        // Update Stock In
        await supabase
          .from("stock_in")
          .update({ remaining_qty: batch.remaining_qty - take })
          .eq("id", batch.id);

        // Add to Details Array
        stockOutDetails.push({
          stock_out_id: stockOutId,
          stock_in_id: batch.id,
          quantity: take,
          price_at_time: batch.cost_price || 0,
        });

        remainingToTake -= take;
      }

      // 3. Insert Details in Bulk
      if (stockOutDetails.length > 0) {
        const { error: detailError } = await supabase.from("stock_out_details").insert(stockOutDetails);

        if (detailError) console.error("Error inserting details:", detailError);
      }

      res.redirect("/transactions/out");
    } catch (error) {
      console.error(error);
      res.redirect("/transactions/out?error=Error");
    }
  },

  reports: async (req, res) => {
    try {
      const { from, until, product_id } = req.query;
      let startDate = from ? new Date(from) : new Date(new Date().getFullYear(), new Date().getMonth(), 1); // Default to start of current month
      let endDate = until ? new Date(until) : new Date();

      // Adjust endDate to include the whole day
      const endDateQuery = new Date(endDate);
      endDateQuery.setHours(23, 59, 59, 999);

      // Fetch all products for the filter dropdown
      const { data: products } = await supabase.from("products").select("id, code, name").order("name");

      // Fetch Stock In
      let queryIn = supabase.from("stock_in").select("*, products(code, name)").gte("created_at", startDate.toISOString()).lte("created_at", endDateQuery.toISOString());

      if (product_id) {
        queryIn = queryIn.eq("product_id", product_id);
      }

      const { data: stockIn, error: errorIn } = await queryIn;
      if (errorIn) throw errorIn;

      // Fetch Stock Out
      let queryOut = supabase.from("stock_out").select("*, products(code, name)").gte("created_at", startDate.toISOString()).lte("created_at", endDateQuery.toISOString());

      if (product_id) {
        queryOut = queryOut.eq("product_id", product_id);
      }

      const { data: stockOut, error: errorOut } = await queryOut;
      if (errorOut) throw errorOut;

      // Combine and Format
      const transactions = [
        ...stockIn.map((item) => ({
          ...item,
          type: "Masuk",
          qty: item.quantity,
          date: item.created_at,
          product_code: item.products ? item.products.code : "N/A",
          product_name: item.products ? item.products.name : "N/A",
        })),
        ...stockOut.map((item) => ({
          ...item,
          type: "Keluar",
          qty: item.quantity,
          date: item.created_at,
          product_code: item.products ? item.products.code : "N/A",
          product_name: item.products ? item.products.name : "N/A",
        })),
      ].sort((a, b) => new Date(b.date) - new Date(a.date)); // Sort descending

      // Calculate Totals
      const totalMasuk = transactions.filter((t) => t.type === "Masuk").reduce((sum, t) => sum + t.qty, 0);
      const totalKeluar = transactions.filter((t) => t.type === "Keluar").reduce((sum, t) => sum + t.qty, 0);

      res.render("reports", {
        transactions,
        totalMasuk,
        totalKeluar,
        from: from || startDate.toISOString().split("T")[0],
        until: until || endDate.toISOString().split("T")[0],
        products: products || [],
        selectedProduct: product_id || "",
        title: "Laporan Stok",
        moment: require("moment"),
      });
    } catch (error) {
      console.error(error);
      res.render("reports", {
        transactions: [],
        totalMasuk: 0,
        totalKeluar: 0,
        from: "",
        until: "",
        products: [],
        selectedProduct: "",
        title: "Laporan Stok",
        error: "Error fetching reports",
      });
    }
  },
};

module.exports = transactionController;
