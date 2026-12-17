const express = require("express");
const app = express();
const mongoose = require("mongoose");
const path = require("path");
const bcrypt = require("bcryptjs");
const session = require("express-session");
const { MongoStore } = require("connect-mongo");
const User = require("./models/chat.js");

const PORT = process.env.PORT || 8080;
const MONGO_URL = process.env.MONGO_URL || process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/toh";
const SALT_ROUNDS = 10;
const ALLOWED_CLOTH_TYPES = new Set(["Men", "Women", "Kids", "Others"]);

let cachedConnectionPromise = global.__mongooseConnectionPromise || null;
let sessionMiddleware = null;

/**
 * Reuses a cached Mongoose connection across serverless invocations.
 */
async function connectDB() {
    if (process.env.VERCEL && !process.env.MONGO_URL && !process.env.MONGODB_URI) {
        throw new Error("MONGO_URL (or MONGODB_URI) environment variable is not configured.");
    }

    if (mongoose.connection.readyState === 1) {
        return mongoose;
    }

    if (!cachedConnectionPromise) {
        cachedConnectionPromise = mongoose
            .connect(MONGO_URL, { serverSelectionTimeoutMS: 20000 })
            .then((conn) => {
                console.log("Connection successful");
                return conn;
            })
            .catch((err) => {
                cachedConnectionPromise = null;
                global.__mongooseConnectionPromise = null;
                throw err;
            });
        global.__mongooseConnectionPromise = cachedConnectionPromise;
    }

    return cachedConnectionPromise;
}

app.set("trust proxy", 1);
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "ejs");

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

/**
 * Ensures MongoDB is connected before handling database-backed routes.
 */
async function ensureDB(req, res, next) {
    try {
        await connectDB();
        return next();
    } catch (err) {
        console.error("Database connection error:", err.message);
        return res
            .status(503)
            .send("Database connection unavailable. Please configure MONGO_URL / MONGODB_URI.");
    }
}

/**
 * Lazily initializes express-session backed by the active MongoDB client.
 */
function useSession(req, res, next) {
    if (!sessionMiddleware) {
        sessionMiddleware = session({
            secret: process.env.SESSION_SECRET || "threads-of-hope-session-secret",
            resave: false,
            saveUninitialized: false,
            store: MongoStore.create({
                client: mongoose.connection.getClient(),
                ttl: 7 * 24 * 60 * 60,
            }),
            cookie: {
                maxAge: 7 * 24 * 60 * 60 * 1000,
                httpOnly: true,
                sameSite: "lax",
                secure: Boolean(process.env.VERCEL),
            },
        });
    }
    return sessionMiddleware(req, res, next);
}

/**
 * Syncs the session user object from a Mongoose user document.
 */
function buildSessionUser(user) {
    return {
        _id: user._id.toString(),
        FirstName: user.FirstName,
        LastName: user.LastName,
        Location: user.Location,
        Donations: user.Donations,
        Rewards: user.Rewards,
        Story: user.Story,
    };
}

/**
 * Sends an HTML alert-and-redirect response.
 */
function sendAlertRedirect(res, statusCode, message, targetPath) {
    return res
        .status(statusCode)
        .send(`<script>alert(${JSON.stringify(message)}); window.location.href = ${JSON.stringify(targetPath)};</script>`);
}

/**
 * Middleware that ensures a user session is active.
 */
function requireAuth(req, res, next) {
    if (!req.session || !req.session.user) {
        return res.redirect("/login");
    }
    return next();
}

/**
 * Verifies a plaintext password against a stored bcrypt hash, upgrading legacy plaintext passwords on match.
 */
async function verifyAndUpgradePassword(user, plaintextPassword) {
    const stored = user.Password || "";
    const isBcryptHash = /^\$2[aby]\$\d{2}\$/.test(stored);
    if (isBcryptHash) {
        return bcrypt.compare(plaintextPassword, stored);
    }

    if (plaintextPassword === stored) {
        user.Password = await bcrypt.hash(plaintextPassword, SALT_ROUNDS);
        await user.save();
        return true;
    }

    return false;
}

// Route for Login
app.get("/login", ensureDB, useSession, (req, res) => {
    if (req.session && req.session.user) {
        return res.redirect("/dashboard");
    }
    res.render("login.ejs");
});

app.post("/login", ensureDB, useSession, async (req, res) => {
    const username = (req.body.username || "").trim();
    const password = req.body.password || "";

    if (!username || !password) {
        return sendAlertRedirect(res, 400, "Please enter both username and password.", "/login");
    }

    try {
        const user = await User.findOne({ Username: username });

        if (!user) {
            return sendAlertRedirect(res, 401, "User not found! Please register.", "/register");
        }

        const passwordMatches = await verifyAndUpgradePassword(user, password);
        if (!passwordMatches) {
            return sendAlertRedirect(res, 401, "Incorrect password! Please try again.", "/login");
        }

        req.session.user = buildSessionUser(user);
        return res.redirect("/dashboard");
    } catch (err) {
        console.error("Error during login:", err);
        return sendAlertRedirect(res, 500, "An error occurred during login. Please try again later.", "/login");
    }
});

// Registration routes
app.get("/register", ensureDB, useSession, (req, res) => {
    if (req.session && req.session.user) {
        return res.redirect("/dashboard");
    }
    res.render("register.ejs");
});

app.post("/register", ensureDB, useSession, async (req, res) => {
    const username = (req.body.username || "").trim();
    const password = req.body.password || "";
    const firstName = (req.body.firstName || "").trim();
    const lastName = (req.body.lastName || "").trim();

    if (!username || !password || !firstName || !lastName) {
        return sendAlertRedirect(res, 400, "All registration fields are required.", "/register");
    }

    try {
        const existingUser = await User.findOne({ Username: username });
        if (existingUser) {
            return sendAlertRedirect(res, 400, "User already exists! Please login instead.", "/login");
        }

        const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
        const newUser = new User({
            Username: username,
            Password: hashedPassword,
            FirstName: firstName,
            LastName: lastName,
            Location: "",
            Donations: 0,
            Rewards: 0,
            Story: "",
            DonationHistory: [],
        });

        const savedUser = await newUser.save();
        req.session.user = buildSessionUser(savedUser);

        return res.redirect("/dashboard");
    } catch (error) {
        console.error("Error during registration:", error);
        return sendAlertRedirect(res, 500, "An error occurred during registration. Please try again later.", "/register");
    }
});

// Dashboard route
app.get("/dashboard", ensureDB, useSession, requireAuth, async (req, res) => {
    try {
        const user = await User.findById(req.session.user._id);
        if (!user) {
            return req.session.destroy(() => res.redirect("/login"));
        }

        req.session.user = buildSessionUser(user);
        return res.render("dashboard.ejs", {
            FirstName: user.FirstName,
            LastName: user.LastName,
            Location: user.Location,
            Donations: user.Donations,
            Rewards: user.Rewards,
            Story: user.Story,
            DonationHistory: user.DonationHistory || [],
        });
    } catch (error) {
        console.error("Error loading dashboard:", error);
        return sendAlertRedirect(res, 500, "Unable to load dashboard. Please try again.", "/login");
    }
});

// Update Story Route
app.post("/dashboard/story", ensureDB, useSession, requireAuth, async (req, res) => {
    const story = (req.body.story || "").trim();

    if (!story) {
        return sendAlertRedirect(res, 400, "Please write a story before submitting.", "/dashboard");
    }

    try {
        const userId = req.session.user._id;
        const updatedUser = await User.findByIdAndUpdate(
            userId,
            { Story: story },
            { new: true }
        );

        if (!updatedUser) {
            return res.status(404).send("User not found.");
        }

        req.session.user = buildSessionUser(updatedUser);
        return sendAlertRedirect(res, 200, "Your story has been updated successfully!", "/dashboard");
    } catch (error) {
        console.error("Error updating story:", error);
        return sendAlertRedirect(res, 500, "An error occurred while updating your story. Please try again later.", "/dashboard");
    }
});

// Donate Now Routes
app.get("/donate", ensureDB, useSession, requireAuth, (req, res) => {
    res.render("donate.ejs", { user: req.session.user });
});

app.post("/donate", ensureDB, useSession, requireAuth, async (req, res) => {
    const clothType = (req.body.clothType || "").trim();
    const numberOfClothes = Number.parseInt(req.body.numberOfClothes, 10);
    const pickUpAddress = (req.body.pickUpAddress || "").trim();

    if (!ALLOWED_CLOTH_TYPES.has(clothType) || !Number.isInteger(numberOfClothes) || numberOfClothes < 1 || !pickUpAddress) {
        return sendAlertRedirect(res, 400, "Please provide valid donation details.", "/donate");
    }

    try {
        const userId = req.session.user._id;
        const updatedUser = await User.findById(userId);

        if (!updatedUser) {
            return res.status(404).send("User not found.");
        }

        updatedUser.Donations += 1;
        if (updatedUser.Donations % 2 === 0) {
            updatedUser.Rewards += 1;
        }
        updatedUser.Location = pickUpAddress;
        updatedUser.DonationHistory.push({
            clothType,
            numberOfClothes,
            pickUpAddress,
            deliveryFee: 50,
        });

        await updatedUser.save();
        req.session.user = buildSessionUser(updatedUser);

        return sendAlertRedirect(
            res,
            200,
            "Thank you for your donation! A delivery fee of ₹50 has been processed.",
            "/dashboard"
        );
    } catch (error) {
        console.error("Error processing donation:", error);
        return sendAlertRedirect(res, 500, "An error occurred. Please try again.", "/donate");
    }
});

// Logout route
app.get("/logout", ensureDB, useSession, (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.error("Error during logout:", err);
            return res.status(500).send("An error occurred during logout.");
        }
        res.redirect("/login");
    });
});

if (!process.env.VERCEL) {
    connectDB()
        .catch((err) => console.error("Database connection error:", err.message));
    app.listen(PORT, () => {
        console.log(`Server is listening on port ${PORT}`);
    });
}

module.exports = app;
