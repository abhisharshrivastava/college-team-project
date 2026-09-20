
const express = require("express");
const path = require("path");

const students = require("./students");

const app = express();

const PORT = 3000;

// JSON receive karne ke liye
app.use(express.json());

// Frontend serve karna
app.use(express.static(path.join(__dirname, "..", "frontend")));


// Home page
app.get("/", (req, res) => {
    res.sendFile(
        path.join(__dirname, "..", "frontend", "index.html")
    );
});


// ------------------------------------
// FIND MATCHING STUDENTS
// ------------------------------------

app.post("/api/find-team", (req, res) => {

    const {
        projectName,
        projectDescription,
        skills
    } = req.body;

    if (!projectName || !projectDescription || !skills) {

        return res.status(400).json({
            message: "Please fill all project details."
        });

    }


    // Convert skills into array

    const requiredSkills = skills
        .split(",")
        .map(skill => skill.trim().toLowerCase())
        .filter(skill => skill !== "");


    // Find matching students

    const matches = students.map(student => {

        const matchedSkills = student.skills.filter(skill =>
            requiredSkills.includes(skill.toLowerCase())
        );

        const matchPercentage =
            (matchedSkills.length / requiredSkills.length) * 100;


        return {
            ...student,
            matchedSkills,
            matchPercentage: Math.round(matchPercentage)
        };

    });


    // Only students having at least one matching skill

    const filteredStudents = matches
        .filter(student => student.matchedSkills.length > 0)
        .sort((a, b) =>
            b.matchPercentage - a.matchPercentage
        );


    res.json({
        projectName,
        requiredSkills,
        students: filteredStudents
    });

});


// ------------------------------------
// SEND INVITATION
// ------------------------------------

app.post("/api/invite", (req, res) => {

    const {
        studentId,
        projectName,
        method
    } = req.body;


    const student = students.find(
        student => student.id === studentId
    );


    if (!student) {

        return res.status(404).json({
            message: "Student not found."
        });

    }


    // Demo response

    console.log("Invitation:");

    console.log("Student:", student.name);
    console.log("Project:", projectName);
    console.log("Method:", method);


    res.json({
        message:
            `Invitation prepared for ${student.name} via ${method}.`
    });

});


app.listen(PORT, () => {

    console.log(
        `Server running at http://localhost:${PORT}`
    );

});