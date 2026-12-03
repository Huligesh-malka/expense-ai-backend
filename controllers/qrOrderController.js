const db = require("../config/db");
const crypto = require("crypto");

// ============================================================
// QR ORDERING CONTROLLER
// ============================================================
//
// GENERAL BUSINESS QR ORDERING
//
// Customer:
// Scan QR
//    ↓
// View Products
//    ↓
// Add to Cart
//    ↓
// Place Order
//    ↓
// Owner Dashboard
//    ↓
// Owner Accepts
//    ↓
// Customer Pays Owner Directly
//    ↓
// Owner Confirms Payment
//    ↓
// Stock Deducted
//    ↓
// Sale / Bill
//
// IMPORTANT:
// - No table is required.
// - QR belongs to the business.
// - restaurant_tables are NOT used for QR ordering.
// - Stock is deducted ONLY after payment confirmation.
// ============================================================


// ============================================================
// HELPERS
// ============================================================

const generateToken = () => {
    return crypto.randomBytes(32).toString("hex");
};


const generateOrderNumber = () => {
    const time = Date.now();
    const random = Math.floor(1000 + Math.random() * 9000);

    return `QR${time}${random}`;
};


const getFrontendUrl = () => {
    return (process.env.FRONTEND_URL || "")
        .replace(/\/+$/, "");
};


// ============================================================
// GET / CREATE BUSINESS QR
// OWNER ONLY
// ============================================================

exports.getOrCreateQR = async (req, res) => {
    try {

        const businessId = req.businessId;

        if (!businessId) {
            return res.status(400).json({
                success: false,
                message: "Business not found"
            });
        }


        let [rows] = await db.query(
            `
            SELECT
                id,
                business_id,
                qr_token,
                status,
                created_at
            FROM qr_menus
            WHERE business_id = ?
            LIMIT 1
            `,
            [businessId]
        );


        // --------------------------------------------------------
        // CREATE QR IF BUSINESS DOES NOT HAVE ONE
        // --------------------------------------------------------

        if (rows.length === 0) {

            const token = generateToken();

            await db.query(
                `
                INSERT INTO qr_menus
                (
                    business_id,
                    qr_token,
                    status
                )
                VALUES (?, ?, 'active')
                `,
                [
                    businessId,
                    token
                ]
            );


            [rows] = await db.query(
                `
                SELECT
                    id,
                    business_id,
                    qr_token,
                    status,
                    created_at
                FROM qr_menus
                WHERE business_id = ?
                LIMIT 1
                `,
                [businessId]
            );
        }


        const qr = rows[0];

        const frontendUrl = getFrontendUrl();


        res.json({
            success: true,

            data: {
                id: qr.id,
                business_id: qr.business_id,
                qr_token: qr.qr_token,
                status: qr.status,
                created_at: qr.created_at,

                qr_url: frontendUrl
                    ? `${frontendUrl}/qr/${qr.qr_token}`
                    : null
            }
        });

    } catch (err) {

        console.error(
            "Get/Create QR Error:",
            err
        );

        res.status(500).json({
            success: false,
            message:
                err.message ||
                "Failed to create QR"
        });
    }
};


// ============================================================
// UPDATE QR STATUS
// OWNER ONLY
// ============================================================

exports.updateQRStatus = async (req, res) => {
    try {

        const businessId = req.businessId;
        const { status } = req.body;


        if (!businessId) {
            return res.status(400).json({
                success: false,
                message: "Business not found"
            });
        }


        if (
            !["active", "inactive"].includes(status)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid QR status"
            });
        }


        const [result] = await db.query(
            `
            UPDATE qr_menus
            SET status = ?
            WHERE business_id = ?
            `,
            [
                status,
                businessId
            ]
        );


        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "QR menu not found"
            });
        }


        res.json({
            success: true,
            message: `QR ordering ${status}`
        });

    } catch (err) {

        console.error(
            "Update QR Status Error:",
            err
        );

        res.status(500).json({
            success: false,
            message:
                err.message ||
                "Failed to update QR status"
        });
    }
};


// ============================================================
// LEGACY TABLE FUNCTIONS
//
// Kept only so existing routes do not break.
//
// QR ORDERING DOES NOT USE THESE FUNCTIONS.
// ============================================================


// ============================================================
// CREATE TABLE
// LEGACY
// ============================================================

exports.createTable = async (req, res) => {

    try {

        const businessId = req.businessId;

        const {
            table_number,
            table_name
        } = req.body;


        if (!businessId) {
            return res.status(400).json({
                success: false,
                message: "Business not found"
            });
        }


        if (!table_number) {
            return res.status(400).json({
                success: false,
                message: "Table number is required"
            });
        }


        const [existing] = await db.query(
            `
            SELECT id
            FROM restaurant_tables
            WHERE business_id = ?
            AND table_number = ?
            `,
            [
                businessId,
                table_number
            ]
        );


        if (existing.length > 0) {
            return res.status(400).json({
                success: false,
                message: "Table already exists"
            });
        }


        const [result] = await db.query(
            `
            INSERT INTO restaurant_tables
            (
                business_id,
                table_number,
                table_name
            )
            VALUES (?, ?, ?)
            `,
            [
                businessId,
                table_number,
                table_name || null
            ]
        );


        const [table] = await db.query(
            `
            SELECT *
            FROM restaurant_tables
            WHERE id = ?
            AND business_id = ?
            `,
            [
                result.insertId,
                businessId
            ]
        );


        res.status(201).json({
            success: true,
            message: "Table created successfully",
            data: table[0]
        });

    } catch (err) {

        console.error(
            "Create Table Error:",
            err
        );

        res.status(500).json({
            success: false,
            message: err.message
        });
    }
};


// ============================================================
// GET TABLES
// LEGACY
// ============================================================

exports.getTables = async (req, res) => {

    try {

        const businessId = req.businessId;


        const [tables] = await db.query(
            `
            SELECT
                id,
                table_number,
                table_name,
                status,
                created_at
            FROM restaurant_tables
            WHERE business_id = ?
            ORDER BY table_number ASC
            `,
            [businessId]
        );


        res.json({
            success: true,
            total: tables.length,
            data: tables
        });

    } catch (err) {

        console.error(
            "Get Tables Error:",
            err
        );

        res.status(500).json({
            success: false,
            message: err.message
        });
    }
};


// ============================================================
// UPDATE TABLE
// LEGACY
// ============================================================

exports.updateTable = async (req, res) => {

    try {

        const businessId = req.businessId;
        const { id } = req.params;

        const {
            table_number,
            table_name,
            status
        } = req.body;


        const [existing] = await db.query(
            `
            SELECT *
            FROM restaurant_tables
            WHERE id = ?
            AND business_id = ?
            `,
            [
                id,
                businessId
            ]
        );


        if (existing.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Table not found"
            });
        }


        await db.query(
            `
            UPDATE restaurant_tables
            SET
                table_number = ?,
                table_name = ?,
                status = ?
            WHERE id = ?
            AND business_id = ?
            `,
            [
                table_number ||
                    existing[0].table_number,

                table_name ??
                    existing[0].table_name,

                status ||
                    existing[0].status,

                id,
                businessId
            ]
        );


        res.json({
            success: true,
            message: "Table updated successfully"
        });

    } catch (err) {

        console.error(
            "Update Table Error:",
            err
        );

        res.status(500).json({
            success: false,
            message: err.message
        });
    }
};


// ============================================================
// DELETE TABLE
// LEGACY
// ============================================================

exports.deleteTable = async (req, res) => {

    try {

        const businessId = req.businessId;
        const { id } = req.params;


        const [result] = await db.query(
            `
            DELETE FROM restaurant_tables
            WHERE id = ?
            AND business_id = ?
            `,
            [
                id,
                businessId
            ]
        );


        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Table not found"
            });
        }


        res.json({
            success: true,
            message: "Table deleted successfully"
        });

    } catch (err) {

        console.error(
            "Delete Table Error:",
            err
        );

        res.status(500).json({
            success: false,
            message: err.message
        });
    }
};


// ============================================================
// PUBLIC QR MENU
//
// CUSTOMER
//
// GET:
// /qr/:token
//
// Customer sees:
// Business
// Products
// Prices
//
// NO TABLE
// ============================================================

exports.getPublicMenu = async (req, res) => {

    try {

        const { token } = req.params;


        if (!token) {
            return res.status(400).json({
                success: false,
                message: "QR token is required"
            });
        }


        // --------------------------------------------------------
        // GET BUSINESS FROM QR
        // --------------------------------------------------------

        const [qrRows] = await db.query(
            `
            SELECT
                q.id,
                q.business_id,
                q.qr_token,
                q.status AS qr_status,

                b.business_name,
                b.owner_name,
                b.phone AS business_phone,
                b.email AS business_email,
                b.address,
                b.city,
                b.state,
                b.pincode,
                b.logo

            FROM qr_menus q

            INNER JOIN businesses b
                ON b.id = q.business_id

            WHERE q.qr_token = ?
            AND q.status = 'active'

            LIMIT 1
            `,
            [token]
        );


        if (qrRows.length === 0) {
            return res.status(404).json({
                success: false,
                message:
                    "QR code not found or inactive"
            });
        }


        const qr = qrRows[0];


        // --------------------------------------------------------
        // GET PRODUCTS
        // --------------------------------------------------------

        const [products] = await db.query(
            `
            SELECT
                id,
                category,
                product_name,
                product_code,

                selling_price,
                price_per,
                price_unit,

                tax,
                image,
                description,

                stock,
                status

            FROM products

            WHERE business_id = ?
            AND status = 'active'

            ORDER BY
                category ASC,
                product_name ASC
            `,
            [qr.business_id]
        );


        res.json({

            success: true,

            business: {

                id:
                    qr.business_id,

                business_name:
                    qr.business_name,

                owner_name:
                    qr.owner_name,

                phone:
                    qr.business_phone,

                email:
                    qr.business_email,

                address:
                    qr.address,

                city:
                    qr.city,

                state:
                    qr.state,

                pincode:
                    qr.pincode,

                logo:
                    qr.logo
            },


            products
        });


    } catch (err) {

        console.error(
            "Public QR Menu Error:",
            err
        );


        res.status(500).json({
            success: false,
            message:
                err.message ||
                "Failed to load QR menu"
        });
    }
};


// ============================================================
// CREATE QR ORDER
//
// CUSTOMER PUBLIC API
//
// NO TABLE
//
// Request:
//
// {
//   qr_token: "...",
//   customer_name: "...",
//   customer_phone: "...",
//   notes: "...",
//   items: [
//      {
//          product_id: 10,
//          quantity: 2
//      }
//   ]
// }
//
// ============================================================

exports.createQROrder = async (req, res) => {

    const connection =
        await db.getConnection();


    try {

        await connection.beginTransaction();


        const {
            qr_token,
            customer_name,
            customer_phone,
            notes,
            items
        } = req.body;


        // --------------------------------------------------------
        // VALIDATION
        // --------------------------------------------------------

        if (!qr_token) {
            throw new Error(
                "QR token is required"
            );
        }


        if (
            !Array.isArray(items) ||
            items.length === 0
        ) {
            throw new Error(
                "Please add at least one product"
            );
        }


        // --------------------------------------------------------
        // VERIFY QR
        // --------------------------------------------------------

        const [qrRows] =
            await connection.query(
                `
                SELECT
                    id,
                    business_id

                FROM qr_menus

                WHERE qr_token = ?
                AND status = 'active'

                LIMIT 1
                `,
                [qr_token]
            );


        if (qrRows.length === 0) {
            throw new Error(
                "Invalid or inactive QR code"
            );
        }


        const businessId =
            qrRows[0].business_id;


        // --------------------------------------------------------
        // CALCULATE ORDER
        // --------------------------------------------------------

        let subtotal = 0;
        let taxTotal = 0;

        const orderItems = [];


        for (const item of items) {

            const productId =
                Number(item.product_id);

            const quantity =
                Number(item.quantity);


            if (
                !productId ||
                !Number.isFinite(quantity) ||
                quantity <= 0
            ) {
                throw new Error(
                    "Invalid product or quantity"
                );
            }


            // ----------------------------------------------------
            // GET PRODUCT FROM DATABASE
            //
            // Never trust price from frontend.
            // ----------------------------------------------------

            const [productRows] =
                await connection.query(
                    `
                    SELECT
                        id,
                        product_name,
                        selling_price,
                        price_per,
                        price_unit,
                        stock,
                        tax,
                        status,
                        qr_enabled

                    FROM products

                    WHERE id = ?
                    AND business_id = ?
                    AND status = 'active'
                    

                    FOR UPDATE
                    `,
                    [
                        productId,
                        businessId
                    ]
                );


            if (productRows.length === 0) {

                throw new Error(
                    `Product ${productId} is not available in QR ordering`
                );
            }


            const product =
                productRows[0];


            // ----------------------------------------------------
            // STOCK CHECK
            //
            // IMPORTANT:
            // Stock is NOT deducted when customer places order.
            //
            // Stock is deducted when the owner accepts the order.
            // ----------------------------------------------------

            if (
                Number(product.stock) <
                quantity
            ) {

                throw new Error(
                    `${product.product_name} - Only ${product.stock} ${product.price_unit || "pcs"} available`
                );
            }


            // ----------------------------------------------------
            // PRICE
            // ----------------------------------------------------

            const pricePerUnit =
                Number(
                    product.selling_price
                ) /
                Number(
                    product.price_per || 1
                );


            const baseTotal =
                quantity *
                pricePerUnit;


            // ----------------------------------------------------
            // TAX
            // ----------------------------------------------------

            const taxRate =
                Number(product.tax || 0);


            const taxAmount =
                baseTotal *
                (taxRate / 100);


            const itemTotal =
                baseTotal +
                taxAmount;


            subtotal += baseTotal;

            taxTotal += taxAmount;


            orderItems.push({

                product_id:
                    product.id,

                product_name:
                    product.product_name,

                quantity,

                unit:
                    product.price_unit ||
                    "pcs",

                unit_price:
                    Number(
                        pricePerUnit.toFixed(2)
                    ),

                tax_rate:
                    taxRate,

                tax_amount:
                    Number(
                        taxAmount.toFixed(2)
                    ),

                total:
                    Number(
                        itemTotal.toFixed(2)
                    ),

                notes:
                    item.notes || null
            });
        }


        // A product can appear on multiple cart lines. Validate the combined
        // quantity too, otherwise separate lines could exceed available stock.
        const requestedByProduct = new Map();
        for (const item of orderItems) {
            requestedByProduct.set(
                Number(item.product_id),
                (requestedByProduct.get(Number(item.product_id)) || 0) + Number(item.quantity)
            );
        }
        for (const [productId, requestedQuantity] of requestedByProduct) {
            const [stockRows] = await connection.query(
                `SELECT product_name, stock, price_unit
                 FROM products
                 WHERE id = ? AND business_id = ?
                 FOR UPDATE`,
                [productId, businessId]
            );
            if (!stockRows.length || Number(stockRows[0].stock) < requestedQuantity) {
                const productName = stockRows[0]?.product_name || "Product";
                const available = stockRows[0]?.stock ?? 0;
                const unit = stockRows[0]?.price_unit || "pcs";
                throw new Error(`${productName} - only ${available} ${unit} available for ${requestedQuantity} requested`);
            }
        }

        subtotal =
            Number(
                subtotal.toFixed(2)
            );


        taxTotal =
            Number(
                taxTotal.toFixed(2)
            );


        const totalAmount =
            Number(
                (
                    subtotal +
                    taxTotal
                ).toFixed(2)
            );


        // --------------------------------------------------------
        // ORDER NUMBER
        // --------------------------------------------------------

        const orderNo =
            generateOrderNumber();
        const trackingToken = 
            generateToken();


        // --------------------------------------------------------
        // CREATE ORDER
        //
        // table_id = NULL
        // --------------------------------------------------------

        const [orderResult] =
            await connection.query(
                `
                INSERT INTO qr_orders
                (
                    business_id,
                    table_id,
                    order_no,

                    customer_name,
                    customer_phone,

                    subtotal,
                    discount,
                    tax,
                    total_amount,

                    order_status,
                    payment_status,

                    stock_deducted,
                    notes
                )

                VALUES
                (
                    ?,
                    NULL,
                    ?,
                    ?,
                    ?,
                    ?,
                    0,
                    ?,
                    ?,
                    'new',
                    'pending',
                    FALSE,
                    ?
                )
                `,
                [

                    businessId,

                    orderNo,

                    customer_name ||
                        null,

                    customer_phone ||
                        null,

                    subtotal,

                    taxTotal,

                    totalAmount,

                    notes ||
                        null
                ]
            );


        const orderId =
            orderResult.insertId;


        // --------------------------------------------------------
        // INSERT ORDER ITEMS
        // --------------------------------------------------------

        for (
            const item of orderItems
        ) {

            await connection.query(
                `
                INSERT INTO qr_order_items
                (
                    order_id,
                    product_id,
                    product_name,

                    quantity,
                    unit,

                    unit_price,

                    tax_rate,
                    tax_amount,

                    total,
                    notes
                )

                VALUES
                (
                    ?,
                    ?,
                    ?,
                    ?,
                    ?,
                    ?,
                    ?,
                    ?,
                    ?,
                    ?
                )
                `,
                [

                    orderId,

                    item.product_id,

                    item.product_name,

                    item.quantity,

                    item.unit,

                    item.unit_price,

                    item.tax_rate,

                    item.tax_amount,

                    item.total,

                    item.notes
                ]
            );
        }


        await connection.commit();


        // --------------------------------------------------------
        // RESPONSE
        // --------------------------------------------------------

        res.status(201).json({

            success: true,

            message:
                "Order placed successfully",

            data: {

                order_id:
                    orderId,

                order_no:
                    orderNo,

                subtotal:
                    subtotal,

                tax:
                    taxTotal,

                total_amount:
                    totalAmount,

                order_status:
                    "new",

                payment_status:
                    "pending"
            }
        });


    } catch (err) {

        await connection.rollback();


        console.error(
            "Create QR Order Error:",
            err
        );


        res.status(400).json({

            success: false,

            message:
                err.message ||
                "Failed to place QR order"
        });


    } finally {

        connection.release();
    }
};


// ============================================================
// OWNER - GET QR ORDERS
//
// OWNER DASHBOARD
//
// No restaurant/table JOIN.
// ============================================================

exports.getQROrders = async (req, res) => {

    try {

        const businessId =
            req.businessId;


        if (!businessId) {
            return res.status(400).json({
                success: false,
                message: "Business not found"
            });
        }


        const {
            status
        } = req.query;


        let query = `
            SELECT

                q.id,

                q.order_no,

                q.business_id,

                q.customer_name,

                q.customer_phone,

                q.subtotal,

                q.discount,

                q.tax,

                q.total_amount,

                q.order_status,

                q.payment_method,

                q.payment_status,

                q.stock_deducted,

                q.notes,

                q.created_at,

                q.updated_at

            FROM qr_orders q

            WHERE q.business_id = ?
        `;


        const params =
            [businessId];


        if (status) {

            query += `
                AND q.order_status = ?
            `;

            params.push(status);
        }


        query += `
            ORDER BY
                q.created_at DESC
        `;


        const [orders] =
            await db.query(
                query,
                params
            );


        // --------------------------------------------------------
        // GET ORDER ITEMS
        // --------------------------------------------------------

        for (
            const order of orders
        ) {

            const [items] =
                await db.query(
                    `
                    SELECT

                        id,

                        product_id,

                        product_name,

                        quantity,

                        unit,

                        unit_price,

                        tax_rate,

                        tax_amount,

                        total,

                        notes

                    FROM qr_order_items

                    WHERE order_id = ?

                    ORDER BY id ASC
                    `,
                    [order.id]
                );


            order.items =
                items;
        }


        res.json({

            success: true,

            total:
                orders.length,

            data:
                orders
        });


    } catch (err) {

        console.error(
            "Get QR Orders Error:",
            err
        );


        res.status(500).json({

            success: false,

            message:
                err.message ||
                "Failed to get QR orders"
        });
    }
};


// ============================================================
// OWNER - GET SINGLE QR ORDER
// ============================================================

exports.getQROrder = async (req, res) => {

    try {

        const businessId =
            req.businessId;

        const { id } =
            req.params;


        const [orders] =
            await db.query(
                `
                SELECT
                    q.*

                FROM qr_orders q

                WHERE q.id = ?

                AND q.business_id = ?

                LIMIT 1
                `,
                [
                    id,
                    businessId
                ]
            );


        if (orders.length === 0) {

            return res.status(404).json({

                success: false,

                message:
                    "QR order not found"
            });
        }


        const order =
            orders[0];


        const [items] =
            await db.query(
                `
                SELECT *

                FROM qr_order_items

                WHERE order_id = ?

                ORDER BY id ASC
                `,
                [id]
            );


        order.items =
            items;


        res.json({

            success: true,

            data:
                order
        });


    } catch (err) {

        console.error(
            "Get QR Order Error:",
            err
        );


        res.status(500).json({

            success: false,

            message:
                err.message ||
                "Failed to get QR order"
        });
    }
};


// ============================================================
// OWNER - UPDATE QR ORDER STATUS
//
// STATUS:
//
// new
// accepted
// processing
// ready
// completed
// rejected
// cancelled
//
// IMPORTANT:
// ACCEPTED DOES NOT DEDUCT STOCK.
//
// PAYMENT MUST BE CONFIRMED FIRST.
// ============================================================

exports.updateQROrderStatus = async (
    req,
    res
) => {

    const connection =
        await db.getConnection();


    try {

        await connection.beginTransaction();


        const businessId =
            req.businessId;

        const { id } =
            req.params;

        const { status } =
            req.body;


        const validStatuses = [

            "new",

            "accepted",

            "processing",

            "ready",

            "completed",

            "rejected",

            "cancelled"
        ];


        if (
            !validStatuses.includes(
                status
            )
        ) {

            await connection.rollback();


            return res.status(400).json({

                success: false,

                message:
                    "Invalid order status"
            });
        }


        // --------------------------------------------------------
        // GET ORDER
        // --------------------------------------------------------

        const [orders] =
            await connection.query(
                `
                SELECT *

                FROM qr_orders

                WHERE id = ?

                AND business_id = ?

                FOR UPDATE
                `,
                [
                    id,
                    businessId
                ]
            );


        if (orders.length === 0) {

            await connection.rollback();


            return res.status(404).json({

                success: false,

                message:
                    "QR order not found"
            });
        }


        const order =
            orders[0];


        // --------------------------------------------------------
        // COMPLETED ORDER CANNOT BE CHANGED
        // --------------------------------------------------------

        if (
            order.order_status ===
                "completed" &&
            status !==
                "completed"
        ) {

            throw new Error(
                "Completed order cannot be changed"
            );
        }


        // --------------------------------------------------------
        // ACCEPT ORDER: reserve stock by decrementing it atomically.
        // The order row is locked above, preventing duplicate accepts.
        // --------------------------------------------------------
        if (status === "accepted") {
            if (order.order_status !== "new") {
                throw new Error("Only new orders can be accepted");
            }

            const [items] = await connection.query(
                `SELECT product_id, product_name, quantity
                 FROM qr_order_items
                 WHERE order_id = ?
                 ORDER BY product_id ASC`,
                [id]
            );

            if (!items.length) throw new Error("Order has no items");

            // Aggregate duplicate lines for the same product before stock checks.
            const required = new Map();
            for (const item of items) {
                const productId = Number(item.product_id);
                const quantity = Number(item.quantity);
                if (!productId || !Number.isFinite(quantity) || quantity <= 0) {
                    throw new Error(`Invalid quantity for ${item.product_name || "product"}`);
                }
                const entry = required.get(productId) || {
                    product_name: item.product_name,
                    quantity: 0
                };
                entry.quantity += quantity;
                required.set(productId, entry);
            }

            // Lock product rows in a stable order to reduce deadlock risk.
            for (const [productId, item] of [...required.entries()].sort((a, b) => a[0] - b[0])) {
                const [productRows] = await connection.query(
                    `SELECT id, product_name, stock, status
                     FROM products
                     WHERE id = ? AND business_id = ?
                     FOR UPDATE`,
                    [productId, businessId]
                );

                if (!productRows.length) {
                    throw new Error(`${item.product_name} no longer exists`);
                }

                const product = productRows[0];
                if (product.status !== "active") {
                    throw new Error(`${product.product_name} is inactive`);
                }
                if (Number(product.stock) < item.quantity) {
                    throw new Error(
                        `${product.product_name} - only ${product.stock} available; ${item.quantity} required`
                    );
                }

                const [updated] = await connection.query(
                    `UPDATE products
                     SET stock = stock - ?
                     WHERE id = ? AND business_id = ? AND stock >= ?`,
                    [item.quantity, productId, businessId, item.quantity]
                );
                if (updated.affectedRows !== 1) {
                    throw new Error(`Stock changed for ${product.product_name}. Please retry.`);
                }
            }

            await connection.query(
                `UPDATE qr_orders
                 SET order_status = 'accepted', stock_deducted = TRUE
                 WHERE id = ? AND business_id = ?`,
                [id, businessId]
            );

            await connection.commit();
            return res.json({
                success: true,
                message: "Order accepted and stock updated. Customer can now pay.",
                order_status: "accepted",
                payment_status: order.payment_status,
                stock_deducted: true
            });
        }

        // --------------------------------------------------------
        // REJECT / CANCEL: restore stock exactly once if it was deducted.
        // Once preparation has started, use a dedicated return/refund flow.
        // --------------------------------------------------------
        if (status === "rejected" || status === "cancelled") {
            if (["processing", "ready", "completed"].includes(order.order_status)) {
                throw new Error("Preparation has started. Use the return/refund workflow.");
            }

            if (order.stock_deducted) {
                const [items] = await connection.query(
                    `SELECT product_id, quantity
                     FROM qr_order_items
                     WHERE order_id = ?
                     ORDER BY product_id ASC`,
                    [id]
                );

                const required = new Map();
                for (const item of items) {
                    const productId = Number(item.product_id);
                    required.set(productId, (required.get(productId) || 0) + Number(item.quantity));
                }

                for (const [productId, quantity] of [...required.entries()].sort((a, b) => a[0] - b[0])) {
                    await connection.query(
                        `UPDATE products
                         SET stock = stock + ?
                         WHERE id = ? AND business_id = ?`,
                        [quantity, productId, businessId]
                    );
                }
            }

            await connection.query(
                `UPDATE qr_orders
                 SET order_status = ?, stock_deducted = FALSE
                 WHERE id = ? AND business_id = ?`,
                [status, id, businessId]
            );

            await connection.commit();
            return res.json({
                success: true,
                message: `Order ${status}; stock restored when applicable. If payment was received, handle the refund separately.`,
                order_status: status,
                stock_deducted: false
            });
        }

        // --------------------------------------------------------
        // PROCESSING / READY / COMPLETED
        //
        // Payment must be confirmed first.
        // --------------------------------------------------------

        if (
            status === "processing" ||
            status === "ready" ||
            status === "completed"
        ) {

            if (
                order.payment_status !==
                    "paid"
            ) {

                throw new Error(
                    "Payment must be confirmed before processing the order"
                );
            }
        }


        await connection.query(
            `
            UPDATE qr_orders

            SET
                order_status = ?

            WHERE id = ?

            AND business_id = ?
            `,
            [
                status,
                id,
                businessId
            ]
        );


        await connection.commit();


        res.json({

            success: true,

            message:
                "QR order status updated",

            order_status:
                status
        });


    } catch (err) {

        await connection.rollback();


        console.error(
            "Update QR Order Status Error:",
            err
        );


        res.status(400).json({

            success: false,

            message:
                err.message ||
                "Failed to update QR order"
        });


    } finally {

        connection.release();
    }
};


// ============================================================
// OWNER - UPDATE PAYMENT
//
// CURRENT PAYMENT FLOW:
//
// Owner accepts order
//        ↓
// Customer pays owner directly
//        ↓
// Owner confirms payment
//        ↓
// Stock deducted
//
// IMPORTANT:
// This endpoint is OWNER CONFIRMATION.
//
// It does NOT verify a UPI transaction automatically.
//
// Later you can integrate payment verification.
// ============================================================

exports.updateQRPayment = async (
    req,
    res
) => {

    const connection =
        await db.getConnection();


    try {

        await connection.beginTransaction();


        const businessId =
            req.businessId;

        const { id } =
            req.params;


        const {
            payment_method,
            payment_status
        } = req.body;


        const validPaymentStatuses = [

            "pending",

            "paid",

            "failed"
        ];


        if (
            !validPaymentStatuses.includes(
                payment_status
            )
        ) {

            await connection.rollback();


            return res.status(400).json({

                success: false,

                message:
                    "Invalid payment status"
            });
        }


        // --------------------------------------------------------
        // GET ORDER
        // --------------------------------------------------------

        const [orders] =
            await connection.query(
                `
                SELECT *

                FROM qr_orders

                WHERE id = ?

                AND business_id = ?

                FOR UPDATE
                `,
                [
                    id,
                    businessId
                ]
            );


        if (orders.length === 0) {

            await connection.rollback();


            return res.status(404).json({

                success: false,

                message:
                    "QR order not found"
            });
        }


        const order =
            orders[0];


        // --------------------------------------------------------
        // PAYMENT PENDING
        // --------------------------------------------------------

        if (
            payment_status ===
                "pending"
        ) {

            await connection.query(
                `
                UPDATE qr_orders

                SET

                    payment_method = ?,

                    payment_status = 'pending'

                WHERE id = ?

                AND business_id = ?
                `,
                [
                    payment_method ||
                        null,

                    id,

                    businessId
                ]
            );


            await connection.commit();


            return res.json({

                success: true,

                message:
                    "Payment set to pending",

                payment_status:
                    "pending"
            });
        }


        // --------------------------------------------------------
        // PAYMENT FAILED
        // --------------------------------------------------------

        if (
            payment_status ===
                "failed"
        ) {

            await connection.query(
                `
                UPDATE qr_orders

                SET

                    payment_method = ?,

                    payment_status = 'failed'

                WHERE id = ?

                AND business_id = ?
                `,
                [
                    payment_method ||
                        null,

                    id,

                    businessId
                ]
            );


            await connection.commit();


            return res.json({

                success: true,

                message:
                    "Payment marked as failed",

                payment_status:
                    "failed"
            });
        }


        // --------------------------------------------------------
        // PAYMENT PAID
        // --------------------------------------------------------

        if (
            payment_status ===
                "paid"
        ) {

            // ----------------------------------------------------
            // OWNER MUST ACCEPT FIRST
            // ----------------------------------------------------

            if (
                order.order_status !==
                    "accepted"
            ) {

                throw new Error(
                    "Owner must accept the order before payment confirmation"
                );
            }


            // ----------------------------------------------------
            // ALREADY PAID
            // ----------------------------------------------------

            if (
                order.payment_status ===
                    "paid"
            ) {

                await connection.commit();


                return res.json({

                    success: true,

                    message:
                        "Payment is already confirmed",

                    payment_status:
                        "paid",

                    stock_deducted:
                        Boolean(
                            order.stock_deducted
                        )
                });
            }


            // Stock is deducted when the owner accepts the order.
            // Payment confirmation must never deduct stock a second time.
            if (!order.stock_deducted) {
                throw new Error("Stock was not reserved for this order. Please re-check the order status.");
            }

            // ----------------------------------------------------
            // MARK PAYMENT PAID
            // ----------------------------------------------------

            await connection.query(
                `
                UPDATE qr_orders

                SET

                    payment_method = ?,

                    payment_status = 'paid',

                    stock_deducted = TRUE

                WHERE id = ?

                AND business_id = ?
                `,
                [
                    payment_method ||
                        "UPI",

                    id,

                    businessId
                ]
            );


            await connection.commit();


            return res.json({

                success: true,

                message:
                    "Payment confirmed and stock updated",

                payment_status:
                    "paid",

                stock_deducted:
                    true,

                order_id:
                    order.id,

                order_no:
                    order.order_no,

                total_amount:
                    order.total_amount
            });
        }


    } catch (err) {

        await connection.rollback();


        console.error(
            "Update QR Payment Error:",
            err
        );


        res.status(400).json({

            success: false,

            message:
                err.message ||
                "Failed to update payment"
        });


    } finally {

        connection.release();
    }
};


// ============================================================
// PUBLIC - GET QR ORDER BY TRACKING TOKEN
// CUSTOMER CAN CHECK ORDER AFTER PAGE REFRESH
// ============================================================

exports.getPublicQROrder = async (req, res) => {
    try {
        const { trackingToken } = req.params;

        if (!trackingToken) {
            return res.status(400).json({
                success: false,
                message: "Tracking token is required"
            });
        }

        const [orders] = await db.query(
            `
            SELECT
                id,
                order_no,
                customer_name,
                subtotal,
                discount,
                tax,
                total_amount,
                order_status,
                payment_status,
                created_at
            FROM qr_orders
            WHERE tracking_token = ?
            LIMIT 1
            `,
            [trackingToken]
        );

        if (orders.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Order not found"
            });
        }

        const order = orders[0];

        const [items] = await db.query(
            `
            SELECT
                product_name,
                quantity,
                unit,
                unit_price,
                tax_rate,
                tax_amount,
                total
            FROM qr_order_items
            WHERE order_id = ?
            ORDER BY id ASC
            `,
            [order.id]
        );

        return res.json({
            success: true,
            data: {
                ...order,
                items
            }
        });

    } catch (err) {
        console.error("Get Public QR Order Error:", err);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve order"
        });
    }
};