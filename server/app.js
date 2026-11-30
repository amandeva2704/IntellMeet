const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");
const authRoutes = require("./routes/authRoutes");
const meetingRoutes = require("./routes/meetingRoutes");
const taskRoutes = require("./routes/taskRoutes");
const workspaceRoutes = require("./routes/workspaceRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");

const app = express();

app.use(helmet());

const allowedOrigins = [
    "http://localhost:5173",
    "http://localhost:3000",
    "http://localhost:4173",
    "https://intell-meet-virid.vercel.app"
];

if (process.env.CLIENT_URL) {
    const customOrigins = process.env.CLIENT_URL.split(",").map(u => u.trim());
    allowedOrigins.push(...customOrigins);
}

app.use(cors({
    origin: function (origin, callback) {
        // Allow requests with no origin (e.g. mobile apps, curl, Postman)
        if (!origin) return callback(null, true);

        const isAllowed = allowedOrigins.includes(origin) ||
                          origin.endsWith(".vercel.app") ||
                          /^https?:\/\/localhost(:\d+)?$/.test(origin);

        if (isAllowed) {
            return callback(null, origin);
        }

        // Echo origin to avoid breaking cross-origin requests from preview deployments
        return callback(null, origin);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"]
}));

app.use(express.json());

app.use(express.urlencoded({ extended: true }));

app.use(cookieParser());

const mongoose = require("mongoose");

app.use(morgan("dev"));

app.use("/api/auth", authRoutes);
app.use("/api/meetings", meetingRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/workspaces", workspaceRoutes);
app.use("/api/analytics", analyticsRoutes);

const { getConnectionStatus } = require("./config/db");

app.get("/api/db-status", async (req, res) => {
    const stateMap = {
        0: "disconnected",
        1: "connected",
        2: "connecting",
        3: "disconnecting"
    };
    const state = mongoose.connection.readyState;
    const host = mongoose.connection.host || "none";
    const isCloud = Boolean(host && !host.includes("127.0.0.1") && !host.includes("localhost") && host !== "none");

    let usersCount = 0;
    let registeredEmails = [];
    try {
        if (state === 1) {
            usersCount = await mongoose.connection.db.collection("users").countDocuments();
            const sample = await mongoose.connection.db.collection("users").find({}, { projection: { email: 1 } }).limit(20).toArray();
            registeredEmails = sample.map(u => u.email);
        }
    } catch (e) {}

    const connStatus = getConnectionStatus ? getConnectionStatus() : {};

    res.json({
        success: true,
        connectionState: stateMap[state] || "unknown",
        readyState: state,
        host,
        databaseName: mongoose.connection.name || "none",
        isCloudAtlas: isCloud,
        isLocalFallback: !isCloud && state === 1,
        usersCount,
        registeredEmails,
        diagnostics: {
            configuredEnvKeys: {
                MONGO_URI: Boolean(process.env.MONGO_URI),
                MONGODB_URI: Boolean(process.env.MONGODB_URI),
                DATABASE_URL: Boolean(process.env.DATABASE_URL),
                MONGO_URL: Boolean(process.env.MONGO_URL),
                JWT_SECRET: Boolean(process.env.JWT_SECRET)
            },
            attemptedEnvKey: connStatus.attemptedUriKey || null,
            targetHost: connStatus.sanitizedTargetHost || null,
            atlasError: connStatus.atlasError || null
        },
        message: isCloud 
            ? "Connected to MongoDB Atlas Cloud. Data is permanently persistent."
            : "Running on temporary local database. User accounts will be lost when Render restarts unless a working MONGO_URI/MONGODB_URI is configured."
    });
});

app.get("/api/ice-servers", async (req, res) => {
    const iceServers = [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" },
        { urls: "stun:stun2.l.google.com:19302" },
        { urls: "stun:stun.cloudflare.com:3478" }
    ];

    // 1. Dynamic Metered TURN credentials if configured
    if (process.env.METERED_DOMAIN && process.env.METERED_API_KEY) {
        try {
            const domain = process.env.METERED_DOMAIN.trim().replace(/^https?:\/\//, "").replace(/\/+$/, "");
            const apiKey = process.env.METERED_API_KEY.trim();
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 3000);
            const response = await fetch(`https://${domain}/api/v1/turn/credentials?apiKey=${encodeURIComponent(apiKey)}`, {
                signal: controller.signal
            });
            clearTimeout(timeout);
            if (response.ok) {
                const meteredServers = await response.json();
                if (Array.isArray(meteredServers) && meteredServers.length > 0) {
                    return res.json({ success: true, iceServers: [...iceServers, ...meteredServers], hasTurn: true });
                }
            }
        } catch (err) {
            console.warn("Metered TURN credential fetch notice:", err.message);
        }
    }

    // 2. Static TURN server configuration if configured
    const rawTurnUrl = process.env.TURN_URLS || process.env.TURN_URL;
    if (rawTurnUrl) {
        const urls = rawTurnUrl.split(",").map((u) => u.trim()).filter(Boolean);
        if (urls.length > 0) {
            iceServers.push({
                urls,
                username: process.env.TURN_USERNAME || undefined,
                credential: process.env.TURN_CREDENTIAL || undefined
            });
            return res.json({ success: true, iceServers, hasTurn: true });
        }
    }

    res.json({ success: true, iceServers, hasTurn: false });
});

app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "Welcome to IntellMeet API",
        dbStatus: "/api/db-status"
    });
});


module.exports = app;