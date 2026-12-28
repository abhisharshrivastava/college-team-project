const express = require("express");
const mysql = require("mysql2/promise");
const path = require("path");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

require("dotenv").config({
    path: path.join(__dirname, "../.env")
});

const app = express();
const PORT = process.env.PORT || 3000;


function authenticateToken(req, res, next) {
    const authHeader = req.headers["authorization"];

    const token = authHeader && authHeader.split(" ")[1];

    if (!token) {
        return res.status(401).json({
            success: false,
            message: "Access denied. Please log in."
        });
    }

    jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
        if (err) {
            return res.status(403).json({
                success: false,
                message: "Invalid or expired token."
            });
        }

        req.studentId = decoded.studentId;
        next();
    });
}


app.get("/test-chat", (req, res) => {
    res.send("CHAT ROUTES ARE WORKING");
});

// ==========================================
// MIDDLEWARE
// ==========================================

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// Serve frontend files

app.use(express.static(path.join(__dirname, "../frontend"), {
    index: false
}));



app.get("/", (req, res) => {
    res.sendFile(
        path.join(__dirname, "../frontend/register.html")
    );
});


// ==========================================
// MYSQL CONNECTION
// ==========================================

const db = mysql.createPool({
    host: process.env.DB_HOST,
    port: 4000,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,

    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,

    ssl: {
        minVersion: "TLSv1.2"
    }
});

// Test MySQL connection

async function connectDatabase() {
    try {
        const connection = await db.getConnection();

        console.log("MySQL connected successfully!");

        connection.release();

        return true;

    } catch (error) {
        console.error(
            "MySQL connection failed:",
            error.message
        );

        return false;
    }
}



// ==========================================
// HOME PAGE
// ==========================================

app.get("/", (req, res) => {

    res.sendFile(
        path.join(__dirname, "../frontend/index.html")
    );

});


// ==========================================
// REGISTER
// ==========================================



app.post("/api/register", async (req, res) => {
    try {
        const {
            name,
            email,
            branch,
            year,
            skills,
            achievements,
            password
        } = req.body;

        // Step 1: Validate required fields
        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Name, email and password are required"
            });
        }

        // Step 2: Check whether email already exists
        const [existing] = await db.query(
            "SELECT id FROM students WHERE email = ?",
            [email]
        );

        if (existing.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        // Step 3: Hash the password using bcrypt
        const hashedPassword = await bcrypt.hash(password, 12);

        // Step 4: Insert student details into MySQL
        const [result] = await db.query(
            `INSERT INTO students
            (name, email, branch, year, skills, achievements, password_hash)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                name,
                email,
                branch,
                year,
                skills || "",
                achievements || "",
                hashedPassword
            ]
        );

        // Step 5: Send success response
        res.json({
            success: true,
            message: "Registration successful",
            studentId: result.insertId
        });

    } catch (error) {
        console.error("Register error:", error);

        res.status(500).json({
            success: false,
            message: "Server error during registration"
        });
    }
});




// ==========================================
// LOGIN
// ==========================================



app.post("/api/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                success: false,
                message: "Server authentication is not configured"
            });
        }

        // Find student without retrieving password hash
        const [rows] = await db.query(
            `SELECT id, name, email, branch, year,
                    skills, achievements, profile_picture,
                    password_hash
             FROM students
             WHERE email = ?`,
            [email]
        );

        if (rows.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const student = rows[0];

        // Verify password
        const passwordMatch = await bcrypt.compare(
            password,
            student.password_hash
        );

        if (!passwordMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        // Generate JWT token
        const token = jwt.sign(
            { studentId: student.id },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        // Never send password hash to frontend
        delete student.password_hash;

        return res.json({
            success: true,
            message: "Login successful",
            token: token,
            student: student
        });

    } catch (error) {
        console.error("Login error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error during login"
        });
    }
});


app.post("/api/change-password", async (req, res) => {
    try {
        const { studentId, currentPassword, newPassword } = req.body;

        if (!studentId || !currentPassword || !newPassword) {
            return res.status(400).json({
                message: "All fields are required."
            });
        }

        if (Buffer.byteLength(newPassword, "utf8") < 8 ||
            Buffer.byteLength(newPassword, "utf8") > 72) {
            return res.status(400).json({
                message: "New password must be 8–72 bytes long."
            });
        }

        const [students] = await db.query(
            "SELECT id, password_hash FROM students WHERE id = ?",
            [studentId]
        );

        if (students.length === 0) {
            return res.status(404).json({
                message: "Student not found."
            });
        }

        const isValid = await bcrypt.compare(
            currentPassword,
            students[0].password_hash
        );

        if (!isValid) {
            return res.status(401).json({
                message: "Current password is incorrect."
            });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 12);

        await db.query(
            "UPDATE students SET password_hash = ? WHERE id = ?",
            [hashedPassword, studentId]
        );

        return res.json({
            message: "Password updated successfully."
        });

    } catch (error) {
        console.error("Change password error:", error);

        return res.status(500).json({
            message: "Unable to update password."
        });
    }
});


// ==========================================
// GET STUDENT PROFILE
// ==========================================


app.get("/api/student/:id", async (req, res) => {
    try {
        const studentId = req.params.id;

        const [rows] = await db.query(
            `SELECT
                id,
                name,
                email,
                branch,
                year,
                skills,
                achievements,
                profile_picture
             FROM students
             WHERE id = ?`,
            [studentId]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Student not found"
            });
        }

        res.json({
            success: true,
            student: rows[0]
        });

    } catch (error) {
        console.error("Profile error:", error);

        res.status(500).json({
            success: false,
            message: "Server error"
        });
    }
});


// ==========================================
// UPDATE PROFILE
// ==========================================



app.put("/api/student/:id", authenticateToken, async (req, res) => {
    try {
        const studentId = req.params.id;

        // Ensure students can update only their own profile
        if (String(req.studentId) !== String(studentId)) {
            return res.status(403).json({
                success: false,
                message: "You can only update your own profile."
            });
        }

        const {
            name,
            email,
            branch,
            year,
            skills,
            achievements,
            profile_picture
        } = req.body;

        if (!name || !email) {
            return res.status(400).json({
                success: false,
                message: "Name and email are required."
            });
        }

        const [result] = await db.query(
            `UPDATE students
             SET name = ?,
                 email = ?,
                 branch = ?,
                 year = ?,
                 skills = ?,
                 achievements = ?,
                 profile_picture = ?
             WHERE id = ?`,
            [
                name,
                email,
                branch,
                year,
                skills,
                achievements,
                profile_picture || null,
                req.studentId
            ]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Student not found."
            });
        }

        return res.json({
            success: true,
            message: "Profile updated successfully."
        });

    } catch (error) {
        console.error("Profile update error:", error);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "This email is already registered."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Could not update profile."
        });
    }
});



// ==========================================
// CREATE PROJECT
// ==========================================

app.post("/api/projects", async (req, res) => {

    try {

        const {
            student_id,
            project_name,
            description,
            required_skills,
            team_size
        } = req.body;

        // Validate required fields
        if (
            !student_id ||
            !project_name ||
            !project_name.trim() ||
            !description ||
            !team_size
        ) {
            return res.json({
                success: false,
                message: "Project details are required"
            });
        }

        // Remove unnecessary spaces
        const cleanProjectName = project_name.trim();

        // Check whether project name already exists
        const [existingProject] = await db.query(
            `SELECT id, project_name
             FROM projects
             WHERE LOWER(TRIM(project_name)) = LOWER(?)
             LIMIT 1`,
            [cleanProjectName]
        );

        // If duplicate exists, stop creation
        if (existingProject.length > 0) {
            return res.json({
                success: false,
                duplicate: true,
                message: "This project name already exists. Please choose a different name."
            });
        }

        // Create new project
        const [result] = await db.query(
            `INSERT INTO projects
            (student_id, project_name, description, required_skills, team_size)
            VALUES (?, ?, ?, ?, ?)`,
            [
                student_id,
                cleanProjectName,
                description,
                required_skills || "",
                team_size
            ]
        );

        // Add creator as first team member
        await db.query(
            `INSERT INTO project_members
            (project_id, student_id)
            VALUES (?, ?)`,
            [result.insertId, student_id]
        );

        res.json({
            success: true,
            message: "Project created successfully",
            projectId: result.insertId
        });

    } catch (error) {

        console.error("Project error:", error);

        res.status(500).json({
            success: false,
            message: "Could not create project"
        });

    }

});



/* ==========================================
   GET ONE PROJECT — LOAD DETAILS FOR EDITING
========================================== */

app.get("/api/projects/:projectId", async (req, res) => {
    try {
        const { projectId } = req.params;

        const [rows] = await db.query(
            "SELECT * FROM projects WHERE id = ?",
            [projectId]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Project not found."
            });
        }

        res.json({
            success: true,
            project: rows[0]
        });

    } catch (error) {
        console.error("Load project error:", error);

        res.status(500).json({
            success: false,
            message: "Could not load project details."
        });
    }
});


/* ==========================================
   UPDATE PROJECT — ONLY THE CREATOR CAN EDIT
========================================== */

app.put("/api/projects/:projectId", async (req, res) => {
    try {
        const { projectId } = req.params;

        const {
            student_id,
            project_name,
            description,
            required_skills,
            team_size
        } = req.body;

        if (
            !student_id ||
            !project_name?.trim() ||
            !description?.trim() ||
            !Number.isInteger(Number(team_size)) ||
            Number(team_size) < 1
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide valid project details."
            });
        }

        // Check that the project exists and belongs to this creator
        const [projects] = await db.query(
            `SELECT id, student_id
             FROM projects
             WHERE id = ?`,
            [projectId]
        );

        if (projects.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Project not found."
            });
        }

        if (
            Number(projects[0].student_id) !==
            Number(student_id)
        ) {
            return res.status(403).json({
                success: false,
                message: "Only the project creator can edit this project."
            });
        }

        // Do not allow team size to become smaller than the current team
        const [members] = await db.query(
            `SELECT COUNT(*) AS total
             FROM project_members
             WHERE project_id = ?`,
            [projectId]
        );

        if (Number(team_size) < Number(members[0].total)) {
            return res.status(400).json({
                success: false,
                message: `Team size cannot be less than the ${members[0].total} existing team member(s).`
            });
        }

        await db.query(
            `UPDATE projects
             SET project_name = ?,
                 description = ?,
                 required_skills = ?,
                 team_size = ?
             WHERE id = ?`,
            [
                project_name.trim(),
                description.trim(),
                (required_skills || "").trim(),
                Number(team_size),
                projectId
            ]
        );

        res.json({
            success: true,
            message: "Project updated successfully."
        });

    } catch (error) {
        console.error("Update project error:", error);

        res.status(500).json({
            success: false,
            message: "Could not update project details."
        });
    }
});

// ==========================================
// GET ALL STUDENTS
// ==========================================

app.get("/api/students", async (req, res) => {

    try {

        const [rows] = await db.query(
            `SELECT
                id,
                name,
                email,
                branch,
                year,
                skills,
                achievements,
                 profile_picture
             FROM students`
        );


        res.json({
            success: true,
            students: rows
        });


    } catch (error) {

        console.error(
            "Students error:",
            error
        );

        res.status(500).json({
            success: false,
            message: "Could not load students"
        });

    }

});


// ==========================================
// MATCH STUDENTS TO PROJECT
// ==========================================



app.get("/api/projects/:projectId/matches", async (req, res) => {
    try {
        const projectId = req.params.projectId;

        // Get project details
        const [projectRows] = await db.query(
            "SELECT * FROM projects WHERE id = ?",
            [projectId]
        );

        if (projectRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Project not found"
            });
        }

        const project = projectRows[0];

        // Get students except the project creator
        const [students] = await db.query(
            `SELECT id, name, email, branch, year, skills, achievements
             FROM students
             WHERE id != ?`,
            [project.student_id]
        );

        // Normalize skill names and common aliases
        const normalizeSkill = (skill) => {
            const value = skill
                .trim()
                .toLowerCase()
                .replace(/[.,;]+$/g, "")
                .replace(/\s+/g, " ");

            const aliases = {
                "js": "javascript",
                "java script": "javascript",
                "cpp": "c++",
                "c plus plus": "c++",
                "node": "node.js",
                "mysql database": "mysql"
            };

            return aliases[value] || value;
        };

        // Support commas, semicolons, and new lines
        const requiredSkills = [
            ...new Set(
                (project.required_skills || "")
                    .split(/[,;\n]+/)
                    .map(normalizeSkill)
                    .filter(Boolean)
            )
        ];

        const matches = students
            .map((student) => {
                const studentSkills = (student.skills || "")
                    .split(/[,;\n]+/)
                    .map(normalizeSkill)
                    .filter(Boolean);

                const matchingSkills = requiredSkills.filter(
                    skill => studentSkills.includes(skill)
                );

                return {
                    ...student,
                    matchingSkills,
                    matchCount: matchingSkills.length,
                    matchPercentage: requiredSkills.length
                        ? Math.round(
                            (matchingSkills.length /
                                requiredSkills.length) * 100
                        )
                        : 0
                };
            })
            .filter(student => student.matchCount > 0)
            .sort((a, b) => b.matchCount - a.matchCount);

        return res.json({
            success: true,
            matches
        });

    } catch (error) {
        console.error("Matching error:", error);

        return res.status(500).json({
            success: false,
            message: "Could not find matching students"
        });
    }
});

// ==========================================
// SEND INVITATION
// ==========================================

app.post("/api/invitations", async (req, res) => {

    try {

        const {
            project_id,
            sender_id,
            receiver_id
        } = req.body;


        if (
            !project_id ||
            !sender_id ||
            !receiver_id
        ) {

            return res.json({
                success: false,
                message: "Invitation information is incomplete"
            });

        }


        // Check duplicate invitation
        const [existing] = await db.query(
            `SELECT id
             FROM invitations
             WHERE project_id = ?
             AND sender_id = ?
             AND receiver_id = ?`,
            [
                project_id,
                sender_id,
                receiver_id
            ]
        );


        if (existing.length > 0) {

            return res.json({
                success: false,
                message: "Invitation already sent"
            });

        }


        await db.query(
            `INSERT INTO invitations
            (project_id, sender_id, receiver_id, status)
            VALUES (?, ?, ?, 'Pending')`,
            [
                project_id,
                sender_id,
                receiver_id
            ]
        );


        res.json({
            success: true,
            message: "Invitation sent successfully"
        });


    } catch (error) {

        console.error(
            "Invitation error:",
            error
        );

        res.status(500).json({
            success: false,
            message: "Could not send invitation"
        });

    }

});


// ==========================================
// GET INVITATIONS
// ==========================================

app.get("/api/invitations/:studentId", async (req, res) => {

    try {

        const studentId = req.params.studentId;


       
const [rows] = await db.query(
    `SELECT
        invitations.id,
        invitations.status,
        invitations.created_at,

        projects.project_name,
        projects.description,
        projects.required_skills,
        projects.team_size,

        students.name AS sender_name,
        students.email AS sender_email,
        students.profile_picture AS sender_profile_picture

    FROM invitations

    JOIN projects
        ON invitations.project_id = projects.id

    JOIN students
        ON invitations.sender_id = students.id

    WHERE invitations.receiver_id = ?

    ORDER BY invitations.created_at DESC`,
    [studentId]
);



        res.json({
            success: true,
            invitations: rows
        });


    } catch (error) {

        console.error(
            "Invitation loading error:",
            error
        );

        res.status(500).json({
            success: false,
            message: "Could not load invitations"
        });

    }

});


// ==========================================
// ACCEPT / REJECT INVITATION
// ==========================================

app.put("/api/invitations/:id", async (req, res) => {

    try {

        const invitationId = req.params.id;

        const {
            status
        } = req.body;


        // Only these two statuses are allowed
        if (
            !["Accepted", "Rejected"].includes(status)
        ) {

            return res.json({
                success: false,
                message: "Invalid invitation status"
            });

        }


        // Find invitation
        const [invitations] = await db.query(
            `SELECT
                project_id,
                receiver_id
             FROM invitations
             WHERE id = ?`,
            [invitationId]
        );


        if (invitations.length === 0) {

            return res.status(404).json({
                success: false,
                message: "Invitation not found"
            });

        }


        const invitation = invitations[0];


        // Update invitation status
        await db.query(
            `UPDATE invitations
             SET status = ?
             WHERE id = ?`,
            [
                status,
                invitationId
            ]
        );


        // ======================================
        // IF ACCEPTED -> ADD TO PROJECT TEAM
        // ======================================

        // ======================================
// IF ACCEPTED -> CHECK TEAM SIZE
// ======================================

if (status === "Accepted") {

    // Get project's team size
    const [projectRows] = await db.query(
        `SELECT team_size
         FROM projects
         WHERE id = ?`,
        [invitation.project_id]
    );

    if (projectRows.length === 0) {

        return res.status(404).json({
            success: false,
            message: "Project not found"
        });

    }

    const teamSize = projectRows[0].team_size;


    // Count current team members
    const [memberRows] = await db.query(
        `SELECT COUNT(*) AS count
         FROM project_members
         WHERE project_id = ?`,
        [invitation.project_id]
    );

    const currentMembers = memberRows[0].count;


    // Check if team is already full
    if (currentMembers >= teamSize) {

        return res.json({
            success: false,
            message: "Team is already full"
        });

    }


    // Add accepted student to team
    await db.query(
        `INSERT IGNORE INTO project_members
        (project_id, student_id)
        VALUES (?, ?)`,
        [
            invitation.project_id,
            invitation.receiver_id
        ]
    );

}


        res.json({
            success: true,
            message:
                `Invitation ${status.toLowerCase()}`
        });


    } catch (error) {

        console.error(
            "Invitation update error:",
            error
        );

        res.status(500).json({
            success: false,
            message: "Could not update invitation"
        });

    }

});


// ==========================================
// GET PROJECT TEAM MEMBERS
// ==========================================

app.get(
    "/api/projects/:projectId/members",
    async (req, res) => {

        try {

            const projectId = req.params.projectId;


            // Get project team size
            const [projectRows] = await db.query(
                `SELECT team_size, student_id
                 FROM projects
                 WHERE id = ?`,
                [projectId]
            );


            if (projectRows.length === 0) {

                return res.status(404).json({
                    success: false,
                    message: "Project not found"
                });

            }


            const project = projectRows[0];


            // Get team members
            const [members] = await db.query(
                `SELECT
                    project_members.id,
                    project_members.project_id,
                    project_members.student_id,
                    project_members.joined_at,
                    students.name,
                    students.email,
                    students.branch,
                    students.year,
                    students.skills,
                    students.achievements
                 FROM project_members
                 JOIN students
                    ON project_members.student_id = students.id
                 WHERE project_members.project_id = ?
                 ORDER BY project_members.joined_at ASC`,
                [projectId]
            );


            const currentMembers = members.length;
            const teamSize = project.team_size;

            const teamFormed = currentMembers >= teamSize;


            res.json({
                success: true,
                members: members,
                current_members: currentMembers,
                team_size: teamSize,
                team_formed: teamFormed
            });


        } catch (error) {

            console.error(
                "Team members error:",
                error
            );

            res.status(500).json({
                success: false,
                message: "Could not load team members"
            });

        }

    }
);

// ==========================================
// SERVE INVITATIONS PAGE
// ==========================================

app.get("/invitations.html", (req, res) => {

    res.sendFile(
        path.join(
            __dirname,
            "../frontend/invitations.html"
        )
    );

});

// ===============================
// GET PROJECTS OF A STUDENT
// ===============================
app.get("/api/projects/student/:studentId", async (req, res) => {
    try {
        const studentId = req.params.studentId;

        const [projects] = await db.query(
            `
            SELECT 
                p.id,
                p.project_name,
                p.description,
                p.required_skills,
                p.team_size,
                p.created_at,
                CASE
                    WHEN p.student_id = ? THEN 'Creator'
                    ELSE 'Member'
                END AS role
            FROM projects p
            INNER JOIN project_members pm
                ON p.id = pm.project_id
            WHERE pm.student_id = ?
            ORDER BY p.created_at DESC
            `,
            [studentId, studentId]
        );

        res.json({
            success: true,
            projects: projects
        });

    } catch (error) {
        console.error("Error fetching student projects:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch projects"
        });
    }
});

// ==========================================
// START SERVER
// ==========================================


// ==========================================
// STUDENT SETTINGS APIs
// ==========================================

// Default settings
const defaultSettings = {
    theme: "dark",
    notify_invitations: 1,
    notify_team_updates: 1,
    notify_deadlines: 1,
    profile_visibility: "college",
    show_email: 0,
    preferred_domains: "",
    preferred_technologies: "",
    preferred_team_size: 4,
    experience_level: "beginner",
    availability: "flexible"
};

// GET SETTINGS
app.get("/api/settings/:studentId", async (req, res) => {
    try {
        const studentId = Number(req.params.studentId);

        if (!Number.isInteger(studentId) || studentId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid student ID"
            });
        }

        // Confirm student exists
        const [students] = await db.query(
            "SELECT id FROM students WHERE id = ?",
            [studentId]
        );

        if (students.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Student not found"
            });
        }

        // Create default settings if they don't exist
        await db.query(
            "INSERT IGNORE INTO student_settings (student_id) VALUES (?)",
            [studentId]
        );

        const [rows] = await db.query(
            `SELECT theme, notify_invitations, notify_team_updates,
                    notify_deadlines, profile_visibility, show_email,
                    preferred_domains, preferred_technologies,
                    preferred_team_size, experience_level, availability
             FROM student_settings
             WHERE student_id = ?`,
            [studentId]
        );

        res.json({
            success: true,
            settings: rows[0]
        });

    } catch (error) {
        console.error("Get settings error:", error);
        res.status(500).json({
            success: false,
            message: "Could not load settings"
        });
    }
});


// INITIALIZE SETTINGS
app.post("/api/settings/:studentId", async (req, res) => {
    try {
        const studentId = Number(req.params.studentId);

        if (!Number.isInteger(studentId) || studentId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid student ID"
            });
        }

        const [students] = await db.query(
            "SELECT id FROM students WHERE id = ?",
            [studentId]
        );

        if (students.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Student not found"
            });
        }

        await db.query(
            "INSERT IGNORE INTO student_settings (student_id) VALUES (?)",
            [studentId]
        );

        res.json({
            success: true,
            message: "Settings initialized"
        });

    } catch (error) {
        console.error("Initialize settings error:", error);
        res.status(500).json({
            success: false,
            message: "Could not initialize settings"
        });
    }
});


// UPDATE SETTINGS
app.put("/api/settings/:studentId", async (req, res) => {
    try {
        const studentId = Number(req.params.studentId);

        if (!Number.isInteger(studentId) || studentId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid student ID"
            });
        }

        const {
            theme,
            notify_invitations,
            notify_team_updates,
            notify_deadlines,
            profile_visibility,
            show_email,
            preferred_domains,
            preferred_technologies,
            preferred_team_size,
            experience_level,
            availability
        } = req.body;

        // Validate allowed values
        if (!["dark", "light"].includes(theme)) {
            return res.status(400).json({
                success: false,
                message: "Invalid theme"
            });
        }

        if (!["college", "private", "public"].includes(profile_visibility)) {
            return res.status(400).json({
                success: false,
                message: "Invalid profile visibility"
            });
        }

        if (!["beginner", "intermediate", "advanced"].includes(experience_level)) {
            return res.status(400).json({
                success: false,
                message: "Invalid experience level"
            });
        }

        if (!["flexible", "weekdays", "weekends"].includes(availability)) {
            return res.status(400).json({
                success: false,
                message: "Invalid availability"
            });
        }

        const teamSize = Number(preferred_team_size);

        if (!Number.isInteger(teamSize) || teamSize < 1 || teamSize > 20) {
            return res.status(400).json({
                success: false,
                message: "Team size must be between 1 and 20"
            });
        }

        const isBoolean = value =>
            value === 0 || value === 1 ||
            value === true || value === false;

        const notifications = [
            notify_invitations,
            notify_team_updates,
            notify_deadlines,
            show_email
        ];

        if (!notifications.every(isBoolean)) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification or privacy setting"
            });
        }

        const [students] = await db.query(
            "SELECT id FROM students WHERE id = ?",
            [studentId]
        );

        if (students.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Student not found"
            });
        }

        await db.query(
            `INSERT INTO student_settings (
                student_id, theme,
                notify_invitations, notify_team_updates,
                notify_deadlines, profile_visibility,
                show_email, preferred_domains,
                preferred_technologies, preferred_team_size,
                experience_level, availability
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                theme = VALUES(theme),
                notify_invitations = VALUES(notify_invitations),
                notify_team_updates = VALUES(notify_team_updates),
                notify_deadlines = VALUES(notify_deadlines),
                profile_visibility = VALUES(profile_visibility),
                show_email = VALUES(show_email),
                preferred_domains = VALUES(preferred_domains),
                preferred_technologies = VALUES(preferred_technologies),
                preferred_team_size = VALUES(preferred_team_size),
                experience_level = VALUES(experience_level),
                availability = VALUES(availability)`,
            [
                studentId,
                theme,
                Number(notify_invitations),
                Number(notify_team_updates),
                Number(notify_deadlines),
                profile_visibility,
                Number(show_email),
                String(preferred_domains || ""),
                String(preferred_technologies || ""),
                teamSize,
                experience_level,
                availability
            ]
        );

        res.json({
            success: true,
            message: "Settings saved successfully"
        });

    } catch (error) {
        console.error("Update settings error:", error);
        res.status(500).json({
            success: false,
            message: "Could not save settings"
        });
    }
});



// GET: Fetch messages for a project
app.get("/api/projects/:projectId/messages", async (req, res) => {
    try {
        const { projectId } = req.params;
        const { student_id } = req.query;

        if (!student_id) {
            return res.status(400).json({
                success: false,
                message: "Student ID is required"
            });
        }

        // Check whether the student belongs to this project
        const [membership] = await db.query(
            "SELECT id FROM project_members WHERE project_id = ? AND student_id = ?",
            [projectId, student_id]
        );

        if (membership.length === 0) {
            return res.status(403).json({
                success: false,
                message: "You are not a member of this project"
            });
        }

        const [messages] = await db.query(
            `SELECT messages.id, messages.message, messages.created_at,
                    students.id AS sender_id, students.name AS sender_name
             FROM messages
             JOIN students ON messages.sender_id = students.id
             WHERE messages.project_id = ?
             ORDER BY messages.created_at ASC`,
            [projectId]
        );

        res.json({ success: true, messages });

    } catch (error) {
        console.error("Fetch messages error:", error);
        res.status(500).json({
            success: false,
            message: "Could not fetch messages"
        });
    }
});


// POST: Send a message in a project
app.post("/api/projects/:projectId/messages", async (req, res) => {
    try {
        const { projectId } = req.params;
        const { sender_id, message } = req.body;

        if (!sender_id || !message || !message.trim()) {
            return res.status(400).json({
                success: false,
                message: "Sender ID and message are required"
            });
        }

        // Check whether the sender belongs to this project
        const [membership] = await db.query(
            "SELECT id FROM project_members WHERE project_id = ? AND student_id = ?",
            [projectId, sender_id]
        );

        if (membership.length === 0) {
            return res.status(403).json({
                success: false,
                message: "You are not a member of this project"
            });
        }

        const [result] = await db.query(
            "INSERT INTO messages (project_id, sender_id, message) VALUES (?, ?, ?)",
            [projectId, sender_id, message.trim()]
        );

        res.json({
            success: true,
            message: "Message sent successfully",
            message_id: result.insertId
        });

    } catch (error) {
        console.error("Send message error:", error);
        res.status(500).json({
            success: false,
            message: "Could not send message"
        });
    }
});

console.log(
    "REGISTERED ROUTES:",
    (app._router?.stack || app.router?.stack || [])
        .filter(layer => layer.route)
        .map(layer => ({
            path: layer.route.path,
            methods: Object.keys(layer.route.methods)
        }))
);


async function startServer() {
    const connected = await connectDatabase();

    if (!connected) {
        console.error("Server not started because database connection failed.");
        process.exit(1);
    }

    app.listen(PORT, () => {
        console.log(
            `Server running at http://localhost:${PORT}`
        );
    });
}

startServer();
