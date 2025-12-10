const express = require("express");
const router = express.Router();
const productController = require("../controllers/productController");
const authController = require("../controllers/authController");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const uploadDir = "public/uploads/";
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Use memory storage for Vercel/Cloud deployment
const storage = multer.memoryStorage();

const upload = multer({ storage: storage });

router.use(authController.requireAuth);

router.get("/", productController.list);
router.get("/add", productController.addPage);
router.post("/add", upload.single("image"), productController.add);
router.get("/edit/:id", productController.editPage);
router.post("/edit/:id", upload.single("image"), productController.update);
router.get("/delete/:id", productController.delete);
router.get("/qr/:code", productController.generateQR);

module.exports = router;
