const supabase = require("../config/supabase");
const fs = require("fs");
const path = require("path");

const settingController = {
  reset: async (req, res) => {
    try {
      // Delete all data from related tables
      // Order matters due to foreign keys

      // 1. Delete Stock Out
      const { error: errorOut } = await supabase.from("stock_out").delete().neq("id", "00000000-0000-0000-0000-000000000000"); // Delete all
      if (errorOut) throw errorOut;

      // 2. Delete Stock In
      const { error: errorIn } = await supabase.from("stock_in").delete().neq("id", "00000000-0000-0000-0000-000000000000");
      if (errorIn) throw errorIn;

      // 3. Delete Products
      const { error: errorProd } = await supabase.from("products").delete().neq("id", "00000000-0000-0000-0000-000000000000");
      if (errorProd) throw errorProd;

      // 4. Delete Uploaded Images
      const uploadsDir = path.join(__dirname, "../public/uploads");
      if (fs.existsSync(uploadsDir)) {
        const files = fs.readdirSync(uploadsDir);
        for (const file of files) {
          if (file !== ".gitkeep") {
            fs.unlinkSync(path.join(uploadsDir, file));
          }
        }
      }

      // If you had other settings, reset them here

      res.redirect("/dashboard?msg=ResetSuccess");
    } catch (error) {
      console.error(error);
      res.redirect("/dashboard?error=ResetFailed");
    }
  },
};

module.exports = settingController;
