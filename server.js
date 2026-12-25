const express = require("express");
const { createClient } = require("@supabase/supabase-js");
const dotenv = require("dotenv");
const bcrypt = require("bcryptjs");
const session = require("express-session");
const path = require("path");

dotenv.config();

const requiredEnvironment = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "SESSION_SECRET"];
for (const name of requiredEnvironment) {
    if (!process.env[name]) {
        throw new Error(`${name} is missing from .env`);
    }
}

let supabaseUrl;
try {
    supabaseUrl = new URL(process.env.SUPABASE_URL);
} catch {
    throw new Error("SUPABASE_URL must be a valid Supabase project URL.");
}
if (!["http:", "https:"].includes(supabaseUrl.protocol)) {
    throw new Error("SUPABASE_URL must use HTTP or HTTPS.");
}
if (/your[_-]project(?:[_-](?:id|ref))?/i.test(supabaseUrl.hostname)) {
    throw new Error("SUPABASE_URL is still a placeholder. Set it to your project URL from Supabase Project Settings > API, then restart the server.");
}

const supabase = createClient(
    supabaseUrl.toString(),
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
);
const app = express();
app.set("trust proxy", 1);
const recordTables = {
    carbon: "carbon_records",
    electricity: "electricity_records",
    water: "water_records",
    waste: "waste_records"
};

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
    name: "eco_tracker_sid",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 1000 * 60 * 60 * 2
    }
}));
app.use(express.static(path.join(__dirname, "templetes")));

function requireLogin(req, res, next) {
    if (!req.session.userId) {
        return res.status(401).json({ message: "Please log in first." });
    }
    next();
}

async function requireAdmin(req, res, next) {
    if (!req.session.userId) {
        return res.status(401).json({ message: "Please log in first." });
    }
    const { data, error } = await supabase
        .from("users")
        .select("role")
        .eq("id", req.session.userId)
        .maybeSingle();
    if (error) {
        console.error("Admin authorization error:", error);
        return res.status(500).json({ message: "Unable to verify administrator access." });
    }
    if (!data || data.role !== "admin") {
        return res.status(403).json({ message: "Administrator access required." });
    }
    next();
}

function sendDatabaseError(res, context, error) {
    console.error(`${context}:`, error);
    return res.status(500).json({ message: `${context} failed.` });
}

function numberField(value, label, optional = false) {
    if (value === "" || value === null || value === undefined) {
        if (optional) return 0;
        throw new Error(`${label} is required.`);
    }
    const number = Number(value);
    if (!Number.isFinite(number) || number < 0) {
        throw new Error(`${label} must be a non-negative number.`);
    }
    return number;
}

function validDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function handleValidation(res, error) {
    return res.status(400).json({ message: error.message });
}

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "templetes", "index.html"));
});

app.post("/api/register", async (req, res) => {
    const name = String(req.body.name || req.body.User_Name || "").trim();
    const email = String(req.body.email || req.body.Email || "").trim().toLowerCase();
    const password = req.body.password || req.body.Password;
    const phone = String(req.body.phone || req.body.Phone_No || "").trim() || null;
    const location = String(req.body.location || "").trim() || null;
    if (!name || !email || !password) {
        return res.status(400).json({ message: "Name, email, and password are required." });
    }
    if (typeof password !== "string" || password.length < 6) {
        return res.status(400).json({ message: "Password must contain at least 6 characters." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ message: "Enter a valid email address." });
    }

    try {
        const passwordHash = await bcrypt.hash(password, 12);
        const { data, error } = await supabase
            .from("users")
            .insert({ name, email, password_hash: passwordHash, phone, location })
            .select("id")
            .single();
        if (error?.code === "23505") {
            return res.status(409).json({ message: "An account with this email already exists." });
        }
        if (error) return sendDatabaseError(res, "Registration", error);
        res.status(201).json({ message: "Registration successful.", userId: data.id });
    } catch (error) {
        console.error("Registration error:", error);
        res.status(500).json({ message: "Registration failed." });
    }
});

app.post("/api/login", async (req, res) => {
    const email = String(req.body.email || req.body.Email || "").trim().toLowerCase();
    const password = req.body.password || req.body.Password;
    if (!email || typeof password !== "string" || !password) {
        return res.status(400).json({ message: "Email and password are required." });
    }
    try {
        const { data: user, error } = await supabase
            .from("users")
            .select("id, name, email, password_hash, role")
            .eq("email", email)
            .maybeSingle();
        if (error) return sendDatabaseError(res, "Login", error);
        if (!user || !(await bcrypt.compare(password, user.password_hash))) {
            return res.status(401).json({ message: "Invalid email or password." });
        }

        req.session.regenerate((sessionError) => {
            if (sessionError) {
                console.error("Session creation error:", sessionError);
                return res.status(500).json({ message: "Unable to start your session." });
            }
            req.session.userId = user.id;
            req.session.save((saveError) => {
                if (saveError) {
                    console.error("Session save error:", saveError);
                    return res.status(500).json({ message: "Unable to save your session." });
                }
                res.json({
                    message: "Login successful.",
                    user: { User_ID: user.id, User_Name: user.name, Email: user.email, Role: user.role }
                });
            });
        });
    } catch (error) {
        console.error("Login error:", error);
        res.status(500).json({ message: "Login failed." });
    }
});

app.get("/api/me", requireLogin, async (req, res) => {
    const { data, error } = await supabase
        .from("users")
        .select("id, name, email, phone, location, role, created_at")
        .eq("id", req.session.userId)
        .maybeSingle();
    if (error) return sendDatabaseError(res, "User lookup", error);
    if (!data) return res.status(404).json({ message: "User account not found." });
    res.json({ user: {
        User_ID: data.id,
        User_Name: data.name,
        Email: data.email,
        Phone_No: data.phone,
        Location: data.location,
        Role: data.role,
        Created_At: data.created_at
    } });
});

app.post("/api/logout", requireLogin, (req, res, next) => {
    req.session.destroy((error) => {
        if (error) return next(error);
        res.clearCookie("eco_tracker_sid");
        res.json({ message: "Logged out successfully." });
    });
});

app.put("/api/profile", requireLogin, async (req, res) => {
    const name = String(req.body.name || req.body.User_Name || "").trim();
    const email = String(req.body.email || req.body.Email || "").trim().toLowerCase();
    const phone = String(req.body.phone || req.body.Phone_No || "").trim() || null;
    const location = String(req.body.location || req.body.Location || "").trim() || null;
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ message: "Enter a name and a valid email address." });
    }
    const { data, error } = await supabase
        .from("users")
        .update({ name, email, phone, location })
        .eq("id", req.session.userId)
        .select("id")
        .maybeSingle();
    if (error?.code === "23505") {
        return res.status(409).json({ message: "That email is already registered." });
    }
    if (error) return sendDatabaseError(res, "Profile update", error);
    if (!data) return res.status(404).json({ message: "User account not found." });
    res.json({ message: "Profile updated successfully." });
});

app.post("/api/carbon", requireLogin, async (req, res) => {
    try {
        if (!String(req.body.transport_type || "").trim() || !validDate(req.body.record_date)) {
            throw new Error("Transport type and a valid record date are required.");
        }
        const transportEmission = numberField(req.body.transport_emission, "Transport emission", true);
        const electricityEmission = numberField(req.body.electricity_emission, "Electricity emission", true);
        const lpgEmission = numberField(req.body.lpg_emission, "LPG emission", true);
        const foodEmission = numberField(req.body.food_emission, "Food emission", true);
        const totalEmission = transportEmission + electricityEmission + lpgEmission + foodEmission;
        const record = {
            user_id: req.session.userId,
            transport_type: req.body.transport_type || null,
            distance_travelled: numberField(req.body.distance_travelled, "Distance travelled", true),
            transport_emission: transportEmission,
            electricity_units: numberField(req.body.electricity_units, "Electricity units", true),
            electricity_emission: electricityEmission,
            lpg_usage: numberField(req.body.lpg_usage, "LPG usage", true),
            lpg_emission: lpgEmission,
            food_type: req.body.food_type || null,
            food_emission: foodEmission,
            total_emission: totalEmission,
            record_date: req.body.record_date
        };
        const { data, error } = await supabase.from(recordTables.carbon).insert(record).select().single();
        if (error) return sendDatabaseError(res, "Carbon record save", error);
        res.status(201).json({ message: "Record saved successfully.", record: data });
    } catch (error) {
        return handleValidation(res, error);
    }
});

app.post("/api/electricity", requireLogin, async (req, res) => {
    try {
        const appliance = String(req.body.appliance_name || "").trim();
        if (!appliance || !validDate(req.body.record_date)) throw new Error("Appliance name and a valid record date are required.");
        const record = {
            user_id: req.session.userId,
            appliance_name: appliance,
            usage_hours: numberField(req.body.usage_hours, "Usage hours"),
            units_consumed: numberField(req.body.units_consumed, "Units consumed"),
            carbon_emission: numberField(req.body.carbon_emission, "Carbon emission", true),
            record_date: req.body.record_date
        };
        const { data, error } = await supabase.from(recordTables.electricity).insert(record).select().single();
        if (error) return sendDatabaseError(res, "Electricity record save", error);
        res.status(201).json({ message: "Record saved successfully.", record: data });
    } catch (error) {
        return handleValidation(res, error);
    }
});

app.post("/api/water", requireLogin, async (req, res) => {
    try {
        const activity = String(req.body.activity_type || "").trim();
        if (!activity || !validDate(req.body.record_date)) throw new Error("Activity and a valid record date are required.");
        const record = {
            user_id: req.session.userId,
            activity_type: activity,
            water_consumed: numberField(req.body.water_consumed, "Water consumed"),
            record_date: req.body.record_date
        };
        const { data, error } = await supabase.from(recordTables.water).insert(record).select().single();
        if (error) return sendDatabaseError(res, "Water record save", error);
        res.status(201).json({ message: "Record saved successfully.", record: data });
    } catch (error) {
        return handleValidation(res, error);
    }
});

app.post("/api/waste", requireLogin, async (req, res) => {
    try {
        const wasteType = String(req.body.waste_type || "").trim();
        const disposal = String(req.body.disposal_method || "").trim();
        if (!wasteType || !disposal || !validDate(req.body.record_date)) {
            throw new Error("Waste type, disposal method, and a valid record date are required.");
        }
        const quantity = numberField(req.body.quantity, "Quantity");
        const recycled = numberField(req.body.recycled_quantity, "Recycled quantity", true);
        if (recycled > quantity) throw new Error("Recycled quantity cannot exceed total waste.");
        const record = {
            user_id: req.session.userId,
            waste_type: wasteType,
            quantity,
            recycled_quantity: recycled,
            disposal_method: disposal,
            record_date: req.body.record_date
        };
        const { data, error } = await supabase.from(recordTables.waste).insert(record).select().single();
        if (error) return sendDatabaseError(res, "Waste record save", error);
        res.status(201).json({ message: "Record saved successfully.", record: data });
    } catch (error) {
        return handleValidation(res, error);
    }
});

async function getUserRecords(userId) {
    const results = await Promise.all(Object.entries(recordTables).map(async ([category, table]) => {
        const { data, error } = await supabase.from(table).select("*").eq("user_id", userId);
        if (error) throw error;
        return { category, rows: data || [] };
    }));
    return Object.fromEntries(results.map(({ category, rows }) => [category, rows]));
}

app.get("/api/dashboard", requireLogin, async (req, res) => {
    try {
        const records = await getUserRecords(req.session.userId);
        const sum = (rows, key) => rows.reduce((total, row) => total + Number(row[key] || 0), 0);
        res.json({
            totalCarbon: sum(records.carbon, "total_emission") + sum(records.electricity, "carbon_emission"),
            totalElectricity: sum(records.electricity, "units_consumed"),
            totalWater: sum(records.water, "water_consumed"),
            totalWaste: sum(records.waste, "quantity"),
            totalRecycled: sum(records.waste, "recycled_quantity")
        });
    } catch (error) {
        return sendDatabaseError(res, "Dashboard load", error);
    }
});

app.get("/api/history", requireLogin, async (req, res) => {
    try {
        const records = await getUserRecords(req.session.userId);
        const entries = [];
        const append = (category, rows, details, value) => rows.forEach((row) => entries.push({
            Category: category,
            Record_ID: row.id,
            Details: details(row),
            Value: value(row),
            Record_Date: row.record_date
        }));
        append("Carbon", records.carbon, (r) => `${r.total_emission} kg CO₂ emissions`, (r) => `${r.total_emission} kg CO₂`);
        append("Electricity", records.electricity, (r) => `${r.appliance_name} - ${r.usage_hours} hours`, (r) => `${r.units_consumed} kWh`);
        append("Water", records.water, (r) => `${r.activity_type} - ${r.water_consumed} litres`, (r) => `${r.water_consumed} L`);
        append("Waste", records.waste, (r) => `${r.waste_type} - ${r.quantity} kg`, (r) => `${r.quantity} kg`);
        entries.sort((a, b) => b.Record_Date.localeCompare(a.Record_Date));
        res.json({ records: entries });
    } catch (error) {
        return sendDatabaseError(res, "History load", error);
    }
});

app.get("/api/admin/summary", requireAdmin, async (req, res) => {
    try {
        const countRows = async (table) => {
            const { count, error } = await supabase.from(table).select("id", { count: "exact", head: true });
            if (error) throw error;
            return count || 0;
        };
        const [totalUsers, carbonRecords, electricityRecords, waterRecords, wasteRecords] =
            await Promise.all(["users", ...Object.values(recordTables)].map(countRows));
        res.json({
            totalUsers,
            carbonRecords,
            electricityRecords,
            waterRecords,
            wasteRecords,
            totalRecords: carbonRecords + electricityRecords + waterRecords + wasteRecords
        });
    } catch (error) {
        return sendDatabaseError(res, "Admin summary", error);
    }
});

app.get("/api/admin/users", requireAdmin, async (req, res) => {
    const { data, error } = await supabase
        .from("users")
        .select("id, name, email, phone, location, role")
        .order("created_at", { ascending: false });
    if (error) return sendDatabaseError(res, "Admin user list", error);
    res.json({ users: data.map((user) => ({
        User_ID: user.id,
        User_Name: user.name,
        Email: user.email,
        Phone_No: user.phone,
        Location: user.location,
        Role: user.role
    })) });
});

app.get("/api/admin/records", requireAdmin, async (req, res) => {
    try {
        const idsAndNames = new Map();
        const { data: users, error: usersError } = await supabase.from("users").select("id, name");
        if (usersError) throw usersError;
        users.forEach((user) => idsAndNames.set(user.id, user.name));
        const categories = await Promise.all(Object.entries(recordTables).map(async ([category, table]) => {
            const { data, error } = await supabase.from(table).select("*").order("record_date", { ascending: false });
            if (error) throw error;
            return (data || []).map((row) => ({
                Category: category[0].toUpperCase() + category.slice(1),
                Record_ID: row.id,
                User_Name: idsAndNames.get(row.user_id) || "Unknown user",
                Value: category === "carbon" ? `${row.total_emission} kg CO₂`
                    : category === "electricity" ? `${row.units_consumed} kWh`
                        : category === "water" ? `${row.water_consumed} L`
                            : `${row.quantity} kg`,
                Record_Date: row.record_date
            }));
        }));
        res.json({ records: categories.flat().sort((a, b) => b.Record_Date.localeCompare(a.Record_Date)) });
    } catch (error) {
        return sendDatabaseError(res, "Admin record list", error);
    }
});

app.use((error, req, res, next) => {
    console.error("Request error:", error);
    res.status(500).json({ message: "An unexpected server error occurred." });
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
    console.log(`Eco Tracker server is running at http://localhost:${port}`);
});
