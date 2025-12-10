const supabase = require("../config/supabase");
const QRCode = require("qrcode");
const fs = require("fs");
const path = require("path");

const productController = {
  list: async (req, res) => {
    try {
      // Using the view if it exists, otherwise manual join logic could be here
      // Assuming view 'product_stock' exists or just querying products and stock_in
      // For simplicity, let's query products and sum stock manually if view doesn't exist,
      // but let's try to query products first.

      const { data: products, error } = await supabase.from("products").select("*").order("created_at", { ascending: false });

      if (error) throw error;

      // Calculate stock for each product
      const productsWithStock = await Promise.all(
        products.map(async (p) => {
          const { data: stockData } = await supabase.from("stock_in").select("remaining_qty").eq("product_id", p.id);

          const totalStock = stockData ? stockData.reduce((sum, item) => sum + item.remaining_qty, 0) : 0;
          return { ...p, total_stock: totalStock };
        })
      );

      res.render("products", { products: productsWithStock, title: "Daftar Produk" });
    } catch (error) {
      console.error(error);
      res.render("products", { products: [], title: "Daftar Produk", error: "Error fetching products" });
    }
  },

  addPage: (req, res) => {
    res.render("product_add", { title: "Tambah Produk" });
  },

  add: async (req, res) => {
    try {
      const { code, name, type } = req.body;
      let imageUrl = null;

      if (req.file) {
        const file = req.file;
        const fileExt = path.extname(file.originalname);
        const fileName = `${Date.now()}${fileExt}`;

        const { data, error } = await supabase.storage.from("products").upload(fileName, file.buffer, {
          contentType: file.mimetype,
          upsert: false,
        });

        if (error) throw error;

        // Get Public URL
        const { data: publicUrlData } = supabase.storage.from("products").getPublicUrl(fileName);

        imageUrl = publicUrlData.publicUrl;
      }

      const { data, error } = await supabase
        .from("products")
        .insert([{ code, name, type, image_url: imageUrl }])
        .select();

      if (error) throw error;

      res.redirect("/products");
    } catch (error) {
      console.error(error);
      res.redirect("/products/add?error=Failed");
    }
  },

  delete: async (req, res) => {
    try {
      const { id } = req.params;
      await supabase.from("products").delete().eq("id", id);
      res.redirect("/products");
    } catch (error) {
      console.error(error);
      res.redirect("/products");
    }
  },

  editPage: async (req, res) => {
    try {
      const { id } = req.params;
      const { data: product, error } = await supabase.from("products").select("*").eq("id", id).single();

      if (error || !product) {
        return res.redirect("/products");
      }

      res.render("edit_product", { title: "Edit Produk", product });
    } catch (error) {
      console.error(error);
      res.redirect("/products");
    }
  },

  update: async (req, res) => {
    try {
      const { id } = req.params;
      const { code, name, type } = req.body;

      const updates = {
        code,
        name,
        type,
      };

      if (req.file) {
        const file = req.file;
        const fileExt = path.extname(file.originalname);
        const fileName = `${Date.now()}${fileExt}`;

        const { data, error } = await supabase.storage.from("products").upload(fileName, file.buffer, {
          contentType: file.mimetype,
          upsert: false,
        });

        if (error) throw error;

        // Get Public URL
        const { data: publicUrlData } = supabase.storage.from("products").getPublicUrl(fileName);

        updates.image_url = publicUrlData.publicUrl;
      }

      const { error } = await supabase.from("products").update(updates).eq("id", id);

      if (error) throw error;

      res.redirect("/products");
    } catch (error) {
      console.error(error);
      res.redirect(`/products/edit/${req.params.id}?error=UpdateFailed`);
    }
  },

  generateQR: async (req, res) => {
    try {
      const { code } = req.params;
      const url = await QRCode.toDataURL(code);
      res.json({ url });
    } catch (error) {
      res.status(500).send("Error generating QR");
    }
  },
};

module.exports = productController;
