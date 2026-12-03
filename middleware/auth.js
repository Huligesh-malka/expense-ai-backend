
const jwt = require("jsonwebtoken");
const {
    logSecurityEvent
} = require("./securityLogger");

// =====================================
// AUTHENTICATION MIDDLEWARE
// =====================================

module.exports = async (req, res, next) => {
    try {
        // Check JWT secret configuration
        if (!process.env.JWT_SECRET) {
            console.error("JWT_SECRET is missing");

            return res.status(500).json({
                success: false,
                message: "Authentication service unavailable"
            });
        }

        // Get authorization header
        const authHeader = req.header("Authorization");

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            await logSecurityEvent({
                req,
                eventType: "MISSING_OR_INVALID_AUTH_TOKEN",
                severity: "medium",
                statusCode: 401
            });

            return res.status(401).json({
                success: false,
                message: "Authentication required"
            });
        }

        // Extract token
        const token = authHeader.substring(7).trim();

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Authentication token missing"
            });
        }

        // Verify JWT
        const verified = jwt.verify(
            token,
            process.env.JWT_SECRET,
            {
                algorithms: ["HS256"]
            }
        );

        // Validate user ID
        if (
            !verified ||
            !Number.isSafeInteger(Number(verified.id)) ||
            Number(verified.id) <= 0
        ) {
            await logSecurityEvent({
                req,
                eventType: "INVALID_AUTH_PAYLOAD",
                severity: "high",
                statusCode: 401
            });

            return res.status(401).json({
                success: false,
                message: "Invalid authentication token"
            });
        }

        // Trust only verified user ID
        req.user = {
            id: Number(verified.id)
        };

        return next();

    } catch (err) {
        console.error("Authentication Error:", err.message);

        try {
            await logSecurityEvent({
                req,
                eventType: "INVALID_AUTH_TOKEN",
                severity: "medium",
                statusCode: 401,
                details: {
                    reason: err.name || "JWT verification failed"
                }
            });
        } catch (logError) {
            console.error("Security logging failed:", logError.message);
        }

        return res.status(401).json({
            success: false,
            message: "Invalid or expired token"
        });
    }
};
