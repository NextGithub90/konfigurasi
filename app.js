const express = require("express");
const session = require("express-session");
const path = require("path");
const dotenv = require("dotenv");
const app = express();

dotenv.config();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "ejs");

// Session Config
app.use(
  session({
    secret: process.env.SESSION_SECRET || "secret",
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false }, // Set to true if using HTTPS
  })
);

// Global Variables for Views
app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  res.locals.path = req.path;
  next();
});

// Routes
const authRoutes = require("./routes/authRoutes");
const productRoutes = require("./routes/productRoutes");
const transactionRoutes = require("./routes/transactionRoutes");
const settingController = require("./controllers/settingController");
const { requireAuth } = require("./controllers/authController");

app.use("/", authRoutes);
app.use("/products", productRoutes);
app.use("/transactions", transactionRoutes);
app.post("/settings/reset", requireAuth, settingController.reset);

// Dashboard Route (Protected)
app.get("/dashboard", requireAuth, async (req, res) => {
  const supabase = require("./config/supabase");

  try {
    // Fetch products
    const { data: products, error: prodError } = await supabase.from("products").select("*").order("created_at", { ascending: false });

    if (prodError) throw prodError;

    // Fetch stock_in data to calculate totals
    const { data: stockIn, error: stockError } = await supabase.from("stock_in").select("*");

    // Fetch stock_out count
    const { count: outCount, error: outError } = await supabase.from("stock_out").select("*", { count: "exact" });

    // Fetch stock_in count (transactions)
    const { count: inCount, error: inError } = await supabase.from("stock_in").select("*", { count: "exact" });

    // Calculate total available stock and per-product stock
    let totalStock = 0;
    const productsWithStock = products.map((p) => {
      const productStock = stockIn ? stockIn.filter((s) => s.product_id === p.id).reduce((sum, item) => sum + item.remaining_qty, 0) : 0;
      totalStock += productStock;
      return { ...p, total_stock: productStock };
    });

    res.render("dashboard", {
      title: "Dashboard",
      stats: {
        in: inCount || 0,
        stock: totalStock,
        out: outCount || 0,
      },
      products: productsWithStock,
    });
  } catch (error) {
    console.error(error);
    res.render("dashboard", {
      title: "Dashboard",
      stats: { in: 0, stock: 0, out: 0 },
      products: [],
    });
  }
});

// Home redirect
app.get("/", (req, res) => {
  if (req.session.user) {
    res.redirect("/dashboard");
  } else {
    res.redirect("/login");
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

module.exports = app;
