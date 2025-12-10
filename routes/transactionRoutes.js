const express = require('express');
const router = express.Router();
const transactionController = require('../controllers/transactionController');
const authController = require('../controllers/authController');

router.use(authController.requireAuth);

router.get('/in', transactionController.stockInPage);
router.post('/in', transactionController.stockIn);
router.get('/out', transactionController.stockOutPage);
router.post('/out', transactionController.stockOut);
router.get('/reports', transactionController.reports);

module.exports = router;
