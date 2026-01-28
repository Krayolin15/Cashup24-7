require('dotenv').config(); // MANDATORY: Must be Line 1 to load your .env file
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const fsSync = require('fs');
const cors = require('cors');
const { MongoClient, ObjectId } = require('mongodb');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = "Krayolin@2026";
const UPLOAD_DIR = path.join(__dirname, 'uploads');

// --- 🔐 MONGODB CONNECTION SETUP ---
const MONGO_URI = process.env.MONGO_URI;

// Safety check: stop the server if the .env file isn't working
if (!MONGO_URI) {
    console.error("❌ ERROR: MONGO_URI is missing from your .env file!");
    console.error("Make sure your .env file exists in the root folder and contains: MONGO_URI=mongodb+srv://...");
    process.exit(1);
}

const client = new MongoClient(MONGO_URI);
let applications;

async function connectDB() {
    try {
        await client.connect();
        const db = client.db('cashup247'); // This matches the DB name in your URI
        applications = db.collection('applications');
        console.log('✅ MongoDB Connected Successfully');
    } catch (err) {
        console.error('❌ MongoDB connection failed:', err);
        process.exit(1);
    }
}
connectDB();

// --- 📁 FOLDER INITIALIZATION ---
if (!fsSync.existsSync(UPLOAD_DIR)) {
    fsSync.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// --- ⚙️ MIDDLEWARE ---
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname));
app.use('/uploads', express.static(UPLOAD_DIR));

// --- 📤 MULTER (FILE UPLOAD) CONFIG ---
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, UPLOAD_DIR),
    filename: (req, file, cb) => {
        const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
        cb(null, unique + path.extname(file.originalname));
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: (req, file, cb) => {
        const allowed = /\.(pdf|jpg|jpeg|png|webp)$/i;
        cb(null, allowed.test(file.originalname));
    }
});

// --- 🛡️ ADMIN AUTH MIDDLEWARE ---
const auth = (req, res, next) => {
    if (req.query.pass === ADMIN_PASSWORD) return next();
    res.status(403).send("Forbidden: Invalid Admin Password");
};

// --- 🌐 ROUTES ---

// 1. Serve Homepage
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'cash.html'));
});

// 2. Serve Admin Page
app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin.html'));
});

// 3. Handle Loan Application
app.post(
    '/apply',
    upload.fields([
        { name: 'payslip', maxCount: 1 },
        { name: 'id_doc', maxCount: 1 },
        { name: 'bank_statement', maxCount: 1 }
    ]),
    async (req, res) => {
        try {
            if (!req.files?.payslip || !req.files?.id_doc || !req.files?.bank_statement) {
                return res.status(400).send("Missing required documents");
            }

            const entry = {
                ...req.body,
                payslip_path: req.files.payslip[0].filename,
                id_doc_path: req.files.id_doc[0].filename,
                bank_statement_path: req.files.bank_statement[0].filename,
                created_at: new Date()
            };

            await applications.insertOne(entry);
            res.status(200).send("Application Successful");
        } catch (err) {
            console.error("Apply Error:", err);
            res.status(500).send("Server Error saving application");
        }
    }
);

// 4. Fetch Applications (Admin Only)
app.get('/data', auth, async (req, res) => {
    try {
        const data = await applications.find({}).sort({ created_at: -1 }).toArray();
        const mapped = data.map(doc => ({
            id: doc._id.toString(),
            ...doc
        }));
        res.json(mapped);
    } catch (err) {
        res.status(500).send("Error reading from database");
    }
});

// 5. Delete Application (Admin Only)
app.delete('/delete/:id', auth, async (req, res) => {
    try {
        const record = await applications.findOne({ _id: new ObjectId(req.params.id) });
        if (!record) return res.status(404).send("Record not found");

        // Delete associated files from server
        const files = [record.payslip_path, record.id_doc_path, record.bank_statement_path];
        for (const f of files) {
            try {
                await fs.unlink(path.join(UPLOAD_DIR, f));
            } catch (fileErr) {
                console.warn(`Could not delete file ${f}:`, fileErr.message);
            }
        }

        await applications.deleteOne({ _id: new ObjectId(req.params.id) });
        res.sendStatus(200);
    } catch (err) {
        console.error("Delete Error:", err);
        res.status(500).send("Error deleting record");
    }
});

// --- 🚀 START SERVER ---
app.listen(PORT, () => {
    console.log(`🚀 Server running at http://localhost:${PORT}`);
});