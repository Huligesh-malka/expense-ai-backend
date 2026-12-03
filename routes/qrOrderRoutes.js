
const express = require("express");

const router = express.Router();

const qrOrderController = require("../controllers/qrOrderController");

// Middleware
const authMiddleware = require("../middleware/auth");
const businessMiddleware = require("../middleware/businessMiddleware");

// ======================================================
// PUBLIC CUSTOMER ROUTES
// No login required
// ======================================================

// Customer scans QR and views menu
router.get(
    "/public/:token/menu",
    qrOrderController.getPublicMenu
);

// Customer places order
router.post(
    "/public/order",
    qrOrderController.createQROrder
);

// Customer retrieves their order after refresh
router.get(
    "/public/order/:trackingToken",
    qrOrderController.getPublicQROrder
);

// ======================================================
// OWNER ROUTES
// Login and business authentication required
// ======================================================

router.use(
    authMiddleware,
    businessMiddleware
);

// ======================================================
// QR
// ======================================================

router.get(
    "/qr",
    qrOrderController.getOrCreateQR
);

router.put(
    "/qr/status",
    qrOrderController.updateQRStatus
);

// ======================================================
// TABLES - LEGACY
// ======================================================

router.post(
    "/tables",
    qrOrderController.createTable
);

router.get(
    "/tables",
    qrOrderController.getTables
);

router.put(
    "/tables/:id",
    qrOrderController.updateTable
);

router.delete(
    "/tables/:id",
    qrOrderController.deleteTable
);

// ======================================================
// OWNER QR ORDERS
// ======================================================

router.get(
    "/orders",
    qrOrderController.getQROrders
);

router.get(
    "/orders/:id",
    qrOrderController.getQROrder
);

router.put(
    "/orders/:id/status",
    qrOrderController.updateQROrderStatus
);

router.put(
    "/orders/:id/payment",
    qrOrderController.updateQRPayment
);

module.exports = router;
