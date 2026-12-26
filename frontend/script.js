
let selectedSkills = [];
let currentProjectId = null;
let activeProjectSearchId = null;

// ==========================================
// GET LOGGED-IN STUDENT
// ==========================================

function getLoggedInStudent() {
    const studentId = localStorage.getItem("studentId");

    if (studentId && Number.isInteger(Number(studentId))) {
        return { id: Number(studentId) };
    }

    for (const key of ["student", "loggedInStudent"]) {
        const savedStudent = localStorage.getItem(key);

        if (savedStudent) {
            try {
                const student = JSON.parse(savedStudent);

                if (student && student.id) {
                    return student;
                }
            } catch (error) {
                console.error(`Could not read ${key}:`, error);
            }
        }
    }

    return null;
}

// ==========================================
// COMMON HELPERS
// ==========================================

function hideAllSections() {
    const sections = [
        "homeSection",
        "invitationSection",
        "profileSection",
        "myProjectsSection",
        "findMembersSection",
        "settingsSection",
        "inboxSection"
    ];

    sections.forEach(id => {
        const section = document.getElementById(id);

        if (section) {
            section.style.setProperty("display", "none", "important");
        }
    });
}

function showSection(id) {
    hideAllSections();

    const section = document.getElementById(id);

    if (!section) {
        console.error(`Section not found: ${id}`);
        return false;
    }

    section.style.setProperty("display", "block", "important");

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

    return true;
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

async function readResponse(response) {
    try {
        return await response.json();
    } catch {
        throw new Error(`Server returned an invalid response (${response.status}).`);
    }
}

// ==========================================
// HOME
// ==========================================

function showHome() {
    showSection("homeSection");
}

// ==========================================
// SETTINGS
// ==========================================

async function showSettings() {
    showSection("settingsSection");

    const student =
        JSON.parse(localStorage.getItem("student") || "null") ||
        JSON.parse(localStorage.getItem("loggedInStudent") || "null");

    const studentId = student?.id || localStorage.getItem("studentId");

    showSettingsTab('settingsAppearance');

    if (!studentId) {
        alert("Please login first.");
        return;
    }

    const message = document.getElementById("settingsMessage");
    message.textContent = "Loading settings...";

    try {
        const response = await fetch(`/api/settings/${studentId}`);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to load settings");
        }

        const settings = data.settings || data;

        document.getElementById("theme").value = settings.theme || "dark";

        document.getElementById("notifyInvitations").checked =
            Boolean(Number(settings.notify_invitations));

        document.getElementById("notifyTeamUpdates").checked =
            Boolean(Number(settings.notify_team_updates));

        document.getElementById("notifyDeadlines").checked =
            Boolean(Number(settings.notify_deadlines));

        document.getElementById("profileVisibility").value =
            settings.profile_visibility || "college";

        document.getElementById("showEmail").checked =
            Boolean(Number(settings.show_email));

        document.getElementById("preferredDomains").value =
            settings.preferred_domains || "";

        document.getElementById("preferredTechnologies").value =
            settings.preferred_technologies || "";

        document.getElementById("preferredTeamSize").value =
            settings.preferred_team_size || 4;

        document.getElementById("experienceLevel").value =
            settings.experience_level || "beginner";

        document.getElementById("availability").value =
            settings.availability || "flexible";

        message.textContent = "";

    } catch (error) {
        console.error("Settings loading error:", error);
        message.textContent = "Could not load settings. Please try again.";
    }
}


// SAVE SETTINGS
async function saveSettings() {
    const student =
        JSON.parse(localStorage.getItem("student") || "null") ||
        JSON.parse(localStorage.getItem("loggedInStudent") || "null");

    const studentId = student?.id || localStorage.getItem("studentId");

    if (!studentId) {
        alert("Please login first.");
        return;
    }

    const settings = {
        theme: document.getElementById("theme").value,

        notify_invitations:
            document.getElementById("notifyInvitations").checked ? 1 : 0,

        notify_team_updates:
            document.getElementById("notifyTeamUpdates").checked ? 1 : 0,

        notify_deadlines:
            document.getElementById("notifyDeadlines").checked ? 1 : 0,

        profile_visibility:
            document.getElementById("profileVisibility").value,

        show_email:
            document.getElementById("showEmail").checked ? 1 : 0,

        preferred_domains:
            document.getElementById("preferredDomains").value,

        preferred_technologies:
            document.getElementById("preferredTechnologies").value,

        preferred_team_size:
            Number(document.getElementById("preferredTeamSize").value),

        experience_level:
            document.getElementById("experienceLevel").value,

        availability:
            document.getElementById("availability").value
    };

    const message = document.getElementById("settingsMessage");
    message.textContent = "Saving settings...";

    try {
        const response = await fetch(`/api/settings/${studentId}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(settings)
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to save settings");
        }

        message.textContent = "Settings saved successfully!";

    } catch (error) {
        console.error("Settings saving error:", error);
        message.textContent = "Could not save settings. Please try again.";
    }
}


// ==========================================
// RECOMMEND SKILLS
// ==========================================

async function recommendSkills() {
    const descriptionInput =
        document.getElementById("projectDescription");

    if (!descriptionInput) {
        alert("Project description field was not found.");
        return;
    }

    const description = descriptionInput.value.trim();

    if (!description) {
        alert("Please enter your project description.");
        return;
    }

    const text = description.toLowerCase();

    const skillDatabase = {
        "html": ["HTML"],
        "css": ["CSS"],
        "javascript": ["JavaScript"],
        "js": ["JavaScript"],
        "react": ["React"],
        "node.js": ["Node.js"],
        "node": ["Node.js"],
        "express": ["Express.js"],
        "mysql": ["MySQL"],
        "database": ["MySQL", "Database"],
        "sql": ["SQL"],
        "python": ["Python"],
        "machine learning": ["Python", "Machine Learning"],
        "artificial intelligence": ["Python", "Machine Learning", "AI"],
        "ai": ["Python", "Machine Learning", "AI"],
        "java": ["Java"],
        "android app": ["Java", "Android", "Kotlin"],
        "android": ["Java", "Android"],
        "kotlin": ["Kotlin"],
        "website": ["HTML", "CSS", "JavaScript"],
        "web": ["HTML", "CSS", "JavaScript"],
        "frontend": ["HTML", "CSS", "JavaScript"],
        "backend": ["Node.js", "Express.js", "MySQL"],
        "api": ["JavaScript", "Node.js", "API"],
        "cloud": ["Cloud Computing"],
        "cyber": ["Cyber Security"],
        "security": ["Cyber Security"],
        "blockchain": ["Blockchain"],
        "iot": ["IoT"],
        "data": ["Python", "SQL", "Data Analysis"]
    };

    const recommended = [];

    Object.keys(skillDatabase).forEach(keyword => {
        if (text.includes(keyword)) {
            skillDatabase[keyword].forEach(skill => {
                if (!recommended.includes(skill)) {
                    recommended.push(skill);
                }
            });
        }
    });

    displayRecommendedSkills(recommended);
}

// ==========================================
// DISPLAY RECOMMENDED SKILLS
// ==========================================

function displayRecommendedSkills(skills) {
    const container = document.getElementById("recommendedSkills");

    if (!container) {
        console.error("recommendedSkills element not found.");
        return;
    }

    container.innerHTML = "";

    if (!skills.length) {
        container.innerHTML =
            '<p class="empty">No skills detected. You can add skills manually.</p>';
        return;
    }

    skills.forEach(skill => {
        const div = document.createElement("div");
        div.className = "skill recommended";

        const label = document.createElement("span");
        label.textContent = skill;

        const addButton = document.createElement("button");
        addButton.type = "button";
        addButton.textContent = "+";
        addButton.setAttribute("aria-label", `Add ${skill}`);
        addButton.addEventListener("click", () => addSkill(skill));

        div.append(label, addButton);
        container.appendChild(div);
    });
}

// ==========================================
// ADD / REMOVE SKILLS
// ==========================================

function addSkill(skill) {
    const alreadyExists = selectedSkills.some(
        item => item.toLowerCase() === skill.toLowerCase()
    );

    if (alreadyExists) {
        return;
    }

    selectedSkills.push(skill);
    displaySelectedSkills();
}

function addCustomSkill() {
    const input = document.getElementById("customSkill");

    if (!input) {
        alert("Custom skill field was not found.");
        return;
    }

    const skill = input.value.trim();

    if (!skill) {
        alert("Enter a skill first.");
        return;
    }

    addSkill(skill);
    input.value = "";
}

function displaySelectedSkills() {
    const container = document.getElementById("selectedSkills");

    if (!container) {
        console.error("selectedSkills element not found.");
        return;
    }

    container.innerHTML = "";

    if (!selectedSkills.length) {
        container.innerHTML =
            '<p class="empty">No skills selected yet.</p>';
        return;
    }

    selectedSkills.forEach((skill, index) => {
        const div = document.createElement("div");
        div.className = "skill";

        const label = document.createElement("span");
        label.textContent = skill;

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.textContent = "×";
        removeButton.setAttribute("aria-label", `Remove ${skill}`);
        removeButton.addEventListener("click", () => removeSkill(index));

        div.append(label, removeButton);
        container.appendChild(div);
    });
}

function removeSkill(index) {
    selectedSkills.splice(index, 1);
    displaySelectedSkills();
}

// ==========================================
// CREATE PROJECT
// ==========================================

async function createProject() {
    const student = getLoggedInStudent();

    if (!student || !student.id) {
        alert("Please login first. Your student ID was not found.");
        return null;
    }

    const nameInput = document.getElementById("projectName");
    const descriptionInput = document.getElementById("projectDescription");
    const teamSizeInput = document.getElementById("teamSize");

    if (!nameInput || !descriptionInput || !teamSizeInput) {
        alert("One or more project form fields are missing.");
        return null;
    }

    const projectName = nameInput.value.trim();
    const description = descriptionInput.value.trim();
    const teamSize = Number.parseInt(teamSizeInput.value, 10);

    if (!projectName) {
        alert("Please enter project name.");
        return null;
    }

    if (!description) {
        alert("Please enter project description.");
        return null;
    }

    if (!Number.isInteger(teamSize) || teamSize < 1) {
        alert("Please enter a valid team size.");
        return null;
    }

    if (!selectedSkills.length) {
        alert("Please select at least one required skill.");
        return null;
    }

    try {
        const response = await fetch("/api/projects", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                student_id: student.id,
                project_name: projectName,
                description,
                required_skills: selectedSkills.join(", "),
                team_size: teamSize
            })
        });

        const data = await readResponse(response);

        if (!response.ok || !data.success) {
            alert(data.message || "Could not create project.");
            return null;
        }

        currentProjectId = data.projectId ?? data.project?.id ?? null;

        if (!currentProjectId) {
            alert("Project may have been created, but the server did not return its ID.");
            return null;
        }

        alert("Project created successfully!");
        return currentProjectId;
    } catch (error) {
        console.error("Create project error:", error);
        alert(error.message || "Could not create project.");
        return null;
    }
}

// ==========================================
// FIND MATCHING STUDENTS
// ==========================================

async function findStudents() {
    const nameInput = document.getElementById("projectName");

    if (!nameInput) {
        alert("Project name field was not found.");
        return;
    }

    const projectName = nameInput.value.trim();

    if (!projectName) {
        alert("Please enter project name.");
        return;
    }

    if (!selectedSkills.length) {
        alert("Please select at least one required skill.");
        return;
    }
    console.log("Selected skills:", selectedSkills);
console.log("Skills being saved:", selectedSkills.join(", "));

    const projectId = await createProject();

    if (!projectId) {
        return;
    }

    try {
        const response = await fetch(`/api/projects/${projectId}/matches`);
        const data = await readResponse(response);

        if (!response.ok || !data.success) {
            alert(data.message || "Could not find matching students.");
            return;
        }

        const matches = Array.isArray(data.matches) ? data.matches : [];

        const students = matches.map(student => {
            const matchCount = Number(student.matchCount) || 0;

            return {
                ...student,
                skills: typeof student.skills === "string"
                    ? student.skills.split(",").map(s => s.trim()).filter(Boolean)
                    : Array.isArray(student.skills) ? student.skills : [],
                achievements: typeof student.achievements === "string"
                    ? student.achievements.split(",").map(a => a.trim()).filter(Boolean)
                    : Array.isArray(student.achievements) ? student.achievements : [],
                matchPercentage: Math.min(
                    100,
                    Math.round((matchCount / selectedSkills.length) * 100)
                )
            };
        });

        displayStudents(students, projectName);
    } catch (error) {
        console.error("Find students error:", error);
        alert(error.message || "Could not find students.");
    }
}

// ==========================================
// DISPLAY MATCHING STUDENTS
// ==========================================

function displayStudents(students, projectName) {
    const container = document.getElementById("studentResults");

    if (!container) {
        alert("Student results section was not found.");
        return;
    }

    container.innerHTML = "";

    if (!students.length) {
        container.innerHTML =
            "<p>No students found with matching skills.</p>";
        return;
    }

    students.forEach(student => {
        const card = document.createElement("div");
        card.className = "student-card";

        const skillsHTML = student.skills.length
            ? student.skills.map(skill =>
                `<span class="student-skill">${escapeHTML(skill)}</span>`
            ).join("")
            : "No skills listed";

        const achievementsHTML = student.achievements.length
            ? student.achievements.map(escapeHTML).join("<br>")
            : "No achievements listed";

        card.innerHTML = `
            <h3>${escapeHTML(student.name)}</h3>
            <p class="branch">
                ${escapeHTML(student.branch || "N/A")}
                • Year ${escapeHTML(student.year || "N/A")}
            </p>
            <div class="match">${student.matchPercentage}% Skill Match</div>
            <h4>Skills</h4>
            <div class="student-skills">${skillsHTML}</div>
            <h4>Achievements</h4>
            <div class="achievement">${achievementsHTML}</div>
        `;

        const inviteButton = document.createElement("button");
        inviteButton.className = "invite-btn";
        inviteButton.textContent = "Send Invitation";
        inviteButton.addEventListener("click", () => sendInvite(student.id));

        card.appendChild(inviteButton);
        container.appendChild(card);
    });

    const studentSection = document.getElementById("studentSection");

    if (studentSection) {
        studentSection.scrollIntoView({ behavior: "smooth" });
    }
}

// ==========================================
// SEND INVITATION
// ==========================================

async function sendInvite(receiverId) {
    const student = getLoggedInStudent();

    if (!student || !student.id) {
        alert("Please login first.");
        return;
    }

    if (!currentProjectId) {
        alert("Please create a project first.");
        return;
    }

    try {
        const response = await fetch("/api/invitations", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                project_id: currentProjectId,
                sender_id: student.id,
                receiver_id: receiverId
            })
        });

        const data = await readResponse(response);

        alert(data.message || (
            data.success ? "Invitation sent." : "Could not send invitation."
        ));
    } catch (error) {
        console.error("Invitation error:", error);
        alert(error.message || "Could not send invitation.");
    }
}

// ==========================================
// SHOW / LOAD INVITATIONS
// ==========================================

function showInvitations() {
    if (showSection("invitationSection")) {
        loadInvitations();
    }
}

async function loadInvitations() {
    const student = getLoggedInStudent();
    const container = document.getElementById("invitationResults");

    if (!student || !student.id) {
        if (container) {
            container.innerHTML = "<p>Please login first.</p>";
        }
        return;
    }

    if (container) {
        container.innerHTML = "<p>Loading invitations...</p>";
    }

    try {
        const response = await fetch(`/api/invitations/${student.id}`);
        const data = await readResponse(response);

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Could not load invitations.");
        }

        displayInvitations(data.invitations || []);
    } catch (error) {
        console.error("Invitation error:", error);

        if (container) {
            container.innerHTML = `<p>${escapeHTML(error.message)}</p>`;
        }
    }
}


function displayInvitations(invitations) {
    const container = document.getElementById("invitationResults");

    if (!container) return;

    container.innerHTML = "";

    if (!invitations.length) {
        container.innerHTML = "<p>No invitations yet.</p>";
        return;
    }

    invitations.forEach(invitation => {
        const card = document.createElement("div");
        card.className = "student-card";

        const picture = invitation.sender_profile_picture || "";

        card.innerHTML = `
            <h3>Project Details</h3>

            <h2>${escapeHTML(invitation.project_name || "Untitled Project")}</h2>

            <p><strong>Description:</strong>
                ${escapeHTML(invitation.description || "Not provided")}
            </p>

            <p><strong>Required Skills:</strong>
                ${escapeHTML(invitation.required_skills || "Not specified")}
            </p>

            <p><strong>Team Size:</strong>
                ${escapeHTML(String(invitation.team_size ?? "Not specified"))}
            </p>

            <hr>

            <h3>Sender Details</h3>

            <div style="display:flex; align-items:center; gap:15px; margin:15px 0;">

                <img
                    src="${picture ? escapeHTML(picture) : ""}"
                    alt="Sender profile picture"
                    style="width:65px; height:65px; border-radius:50%; object-fit:cover; display:${picture ? "block" : "none"};"
                >

                <div style="width:65px; height:65px; border-radius:50%; background:#e5e7eb; display:${picture ? "none" : "flex"}; align-items:center; justify-content:center; font-size:28px;">
                    👤
                </div>

                <div>
                    <p><strong>Name:</strong> ${escapeHTML(invitation.sender_name || "Unknown")}</p>
                    <p><strong>Branch:</strong> ${escapeHTML(invitation.sender_branch || "Not specified")}</p>
                    <p><strong>Year:</strong> ${escapeHTML(String(invitation.sender_year ?? "Not specified"))}</p>
                    <p><strong>Email:</strong> ${escapeHTML(invitation.sender_email || "Not available")}</p>
                </div>

            </div>

            <p><strong>Status:</strong> ${escapeHTML(invitation.status || "Unknown")}</p>
        `;

        const profileButton = document.createElement("button");
        profileButton.type = "button";
        profileButton.textContent = "View Sender's Profile";
        profileButton.addEventListener("click", () => {
            viewStudentProfile(invitation.sender_id);
        });

        card.appendChild(profileButton);

        if (invitation.status === "Pending") {
            const actions = document.createElement("div");

            ["Accepted", "Rejected"].forEach(status => {
                const button = document.createElement("button");
                button.className = "invite-btn";
                button.textContent = status === "Accepted" ? "Accept" : "Reject";

                button.addEventListener("click", () =>
                    updateInvitation(invitation.id, status)
                );

                actions.appendChild(button);
            });

            card.appendChild(actions);
        }

        container.appendChild(card);
    });
}


// ==========================================
// ACCEPT / REJECT INVITATION
// ==========================================

async function updateInvitation(invitationId, status) {
    try {
        const response = await fetch(`/api/invitations/${invitationId}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ status })
        });

        const data = await readResponse(response);

        alert(data.message || (
            data.success ? "Invitation updated." : "Could not update invitation."
        ));

        if (response.ok && data.success) {
            await loadInvitations();
        }
    } catch (error) {
        console.error("Update invitation error:", error);
        alert(error.message || "Could not update invitation.");
    }
}

// ==========================================
// FIND MEMBERS BY SKILL
// ==========================================

async function findMembersBySkill() {
    const input = document.getElementById("memberSkillSearch");

    if (!input) {
        alert("Member skill search field was not found.");
        return;
    }

    const search = input.value.trim().toLowerCase();

    if (!search) {
        alert("Please enter a skill.");
        return;
    }

    try {
        const response = await fetch("/api/students");
        const data = await readResponse(response);

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Could not load students.");
        }

        const currentStudent = getLoggedInStudent();

        const matches = (data.students || []).filter(student => {
            if (
                currentStudent &&
                Number(student.id) === Number(currentStudent.id)
            ) {
                return false;
            }

           const searchTerms = search
    .split(",")
    .map(skill => skill.trim())
    .filter(Boolean);

const studentSkills = String(student.skills || "").toLowerCase();

return searchTerms.some(skill => studentSkills.includes(skill));
        });

        displayMemberResults(matches);
    } catch (error) {
        console.error("Find members error:", error);
        alert(error.message || "Could not find members.");
    }
}

async function findMembersByName() {
    const input = document.getElementById("memberNameSearch");

    if (!input) {
        alert("Member name search field was not found.");
        return;
    }

    const search = input.value.trim().toLowerCase();

    if (!search) {
        alert("Please enter a student name.");
        return;
    }

    try {
        const response = await fetch("/api/students");
        const data = await readResponse(response);

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Could not load students.");
        }

        const currentStudent = getLoggedInStudent();

        const matches = (data.students || []).filter(student => {

            // Exclude the currently logged-in student
            if (
                currentStudent &&
                Number(student.id) === Number(currentStudent.id)
            ) {
                return false;
            }

            // Match student name
            const studentName = String(student.name || "").toLowerCase();

            return studentName.includes(search);
        });

        displayMemberResults(matches);

    } catch (error) {
        console.error("Find members by name error:", error);
        alert(error.message || "Could not find students.");
    }
}

// ==========================================
// DISPLAY FIND MEMBERS RESULTS
// ==========================================

function displayMemberResults(students) {
    const container = document.getElementById("memberResults");

    if (!container) {
        alert("Member results section was not found.");
        return;
    }

    container.innerHTML = "";

    if (!students.length) {
        container.innerHTML = "<p>No students found with this skill.</p>";
        return;
    }

    students.forEach(student => {
        const card = document.createElement("div");
        card.className = "student-card";

        // Profile picture
        const profileImage = document.createElement("img");
        profileImage.className = "student-profile-pic";
        profileImage.alt = "Student profile picture";

        if (student.profile_picture) {
            profileImage.src = student.profile_picture;
        } else {
            profileImage.src =
                "data:image/svg+xml," +
                encodeURIComponent(`
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
                        <rect width="100" height="100" rx="50" fill="#e5e7eb"/>
                        <circle cx="50" cy="36" r="18" fill="#777"/>
                        <path d="M18 90c0-22 14-32 32-32s32 10 32 32" fill="#777"/>
                    </svg>
                `);
        }

        card.appendChild(profileImage);

        // Student details
        const details = document.createElement("div");
        details.innerHTML = `
            <h3>${escapeHTML(student.name)}</h3>

            <p>
                ${escapeHTML(student.branch || "N/A")}
                • Year ${escapeHTML(student.year || "N/A")}
            </p>

            <p><strong>Skills:</strong>
                ${escapeHTML(student.skills || "None")}
            </p>

            <p><strong>Achievements:</strong>
                ${escapeHTML(student.achievements || "None")}
            </p>
        `;

        card.appendChild(details);

        // View Profile button
        const viewButton = document.createElement("button");
        viewButton.className = "view-profile-btn";
        viewButton.textContent = "View Profile";

        viewButton.addEventListener("click", () => {
            viewStudentProfile(student.id);
        });

        card.appendChild(viewButton);

        // Invite button
     const inviteButton = document.createElement("button");
inviteButton.className = "invite-btn";
inviteButton.textContent = "Invite";

inviteButton.addEventListener("click", () => {
    sendProjectInvitation(student.id);
});

card.appendChild(inviteButton);

        container.appendChild(card);
    });
}


function prepareInvite(receiverId) {
    if (!currentProjectId) {
        alert("Please create a project first from Home before inviting a member.");
        showHome();
        return;
    }

    sendInvite(receiverId);
}

// ==========================================
// SHOW FIND MEMBERS
// ==========================================

function showFindMembers() {
    showSection("findMembersSection");
}

// ==========================================
// PROFILE
// ==========================================

async function showProfile() {
    // Open the Settings page
    if (!showSection("settingsSection")) return;

    // Display the Profile tab inside Settings
    showSettingsTab("settingsProfile");

    const profileContent = document.getElementById("profileContent");

    if (!profileContent) return;

    const student = getLoggedInStudent();

    if (!student || !student.id) {
        profileContent.innerHTML = "<p>Please login first.</p>";
        return;
    }

    profileContent.innerHTML = "<p>Loading profile...</p>";

    try {
       const token = localStorage.getItem("token");

const response = await fetch(`/api/student/${student.id}`, {
    headers: {
        "Authorization": `Bearer ${token}`
    }
});
        const data = await readResponse(response);

        if (!response.ok || !data.success || !data.student) {
            throw new Error(data.message || "Could not load profile.");
        }

        const s = data.student;
        console.log("Student email:", s.email);

        const savedPicture = localStorage.getItem(
            `profilePicture_${student.id}`
        ) || "";

        profileContent.innerHTML = `
            <div class="wa-profile">

                <div class="wa-profile-header">
                    <h2>My Profile</h2>
                    <p>Manage your personal information</p>
                </div>

                <div class="wa-avatar-section">
                    <div class="wa-avatar-wrapper">

                        <div class="wa-avatar-placeholder"
                             id="profilePicturePlaceholder"
                             style="display:${savedPicture ? "none" : "flex"};">
                            <span>👤</span>
                        </div>

                        <img
                            id="profilePicturePreview"
                            src="${savedPicture}"
                            alt="Profile picture"
                            class="wa-avatar"
                            style="display:${savedPicture ? "block" : "none"};"
                        >

                        <label for="profilePictureInput"
                               class="wa-camera-button"
                               title="Change profile picture">
                            📷
                        </label>

                        <input
                            type="file"
                            id="profilePictureInput"
                            accept="image/*"
                            onchange="handleProfilePictureChange(event)"
                            hidden
                        >
                    </div>

                    <h3>${escapeHTML(s.name || "Your Name")}</h3>
                    <p>${escapeHTML(s.email || "")}</p>
                    <span class="wa-profile-badge">Student</span>
                </div>

                <div class="wa-details">

                    <h3>Personal Information</h3>

                    <div class="wa-field">
                        <label for="editName">Full Name</label>
                        <input type="text" id="editName"
                            value="${escapeHTML(s.name || "")}">
                    </div>

                    <div class="wa-field">
                        <label for="editEmail">Email Address</label>
                        <input type="email" id="editEmail"
                            value="${escapeHTML(s.email || "")}">
                    </div>

                    <div class="wa-field">
                        <label for="editBranch">Branch</label>
                        <input type="text" id="editBranch"
                            value="${escapeHTML(s.branch || "")}">
                    </div>

                    <div class="wa-field">
                        <label for="editYear">Academic Year</label>
                        <input type="text" id="editYear"
                            value="${escapeHTML(s.year || "")}">
                    </div>

                    <div class="wa-field">
                        <label for="editSkills">Skills</label>
                        <textarea id="editSkills">${escapeHTML(s.skills || "")}</textarea>
                    </div>

                    <div class="wa-field">
                        <label for="editAchievements">Achievements</label>
                        <textarea id="editAchievements">${escapeHTML(s.achievements || "")}</textarea>
                    </div>

                    <button type="button"
                            class="wa-save-button"
                            onclick="saveProfile()">
                        Save Changes
                    </button>

                </div>
            </div>
        `;

    } catch (error) {
        console.error("Profile error:", error);
        profileContent.innerHTML =
            `<p>${escapeHTML(error.message || "Could not load profile.")}</p>`;
    }
}

// ==========================================
// SAVE PROFILE
// ==========================================

async function saveProfile() {
    const student = getLoggedInStudent();

    if (!student || !student.id) {
        alert("Please login first.");
        return;
    }

    const getValue = id =>
        document.getElementById(id)?.value.trim() ?? "";

  const updatedProfile = {
    name: getValue("editName"),
    email: getValue("editEmail"),
    branch: getValue("editBranch"),
    year: getValue("editYear"),
    skills: getValue("editSkills"),
    achievements: getValue("editAchievements"),
    profile_picture:
        localStorage.getItem(`profilePicture_${student.id}`) || ""
};
    if (!updatedProfile.name || !updatedProfile.email) {
        alert("Name and email are required.");
        return;
    }

    try {
        const response = await fetch(`/api/student/${student.id}`, {
            method: "PUT",
           headers: {
    "Content-Type": "application/json",
    "Authorization": `Bearer ${localStorage.getItem("token") || ""}`
},
            body: JSON.stringify(updatedProfile)
        });

        const data = await readResponse(response);

        if (!response.ok || !data.success) {
            alert(data.message || "Failed to update profile.");
            return;
        }

        const updatedStudent = {
            ...student,
            ...(data.student || updatedProfile),
            id: student.id
        };

        localStorage.setItem("student", JSON.stringify(updatedStudent));
        localStorage.setItem("loggedInStudent", JSON.stringify(updatedStudent));
        localStorage.setItem("studentId", String(student.id));

        alert("Profile updated successfully!");
        await showProfile();
    } catch (error) {
        console.error("Save profile error:", error);
        alert(error.message || "Could not update profile.");
    }
}

// ==========================================
// MY PROJECTS
// ==========================================



async function showMyProjects() {
    if (!showSection("myProjectsSection")) {
        return;
    }

    const results = document.getElementById("myProjectsResults");

    if (!results) return;

    const student = getLoggedInStudent();

    if (!student || !student.id) {
        results.innerHTML = "<p>Please login first.</p>";
        return;
    }

    results.innerHTML = "<p>Loading your projects...</p>";

    try {
        const response = await fetch(`/api/projects/student/${student.id}`);
        const data = await readResponse(response);

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Could not load projects.");
        }

        const projects = Array.isArray(data.projects) ? data.projects : [];

        if (!projects.length) {
            results.innerHTML =
                "<p>You haven't joined or created any projects yet.</p>";
            return;
        }

        results.innerHTML = "";

        projects.forEach(project => {
            const card = document.createElement("div");
            card.className = "project-card";

            card.innerHTML = `
                <h3>${escapeHTML(project.project_name)}</h3>
                <p><strong>Description:</strong> ${escapeHTML(project.description || "")}</p>
                <p><strong>Required Skills:</strong> ${escapeHTML(project.required_skills || "Not specified")}</p>
                <p><strong>Team Size:</strong> ${escapeHTML(project.team_size ?? "Not specified")}</p>
                <p><strong>Your Role:</strong> ${escapeHTML(project.role || "Team Member")}</p>
            `;

            const viewButton = document.createElement("button");
            viewButton.type = "button";
            viewButton.textContent = "View Team Members";
            viewButton.onclick = () => viewProjectMembers(project.id);
            card.appendChild(viewButton);

            // Restore Edit Project button
            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.textContent = "Edit Project Details";
            editButton.onclick = () => editProject(project.id);
            card.appendChild(editButton);

            // Find Members for this project
            const findButton = document.createElement("button");
            findButton.type = "button";
            findButton.textContent = "Find Members";
            findButton.onclick = () => {
                openProjectMemberSearch(
                    project.id,
                    project.required_skills || ""
                );
            };
            card.appendChild(findButton);

            results.appendChild(card);
        });

    } catch (error) {
        console.error("My Projects error:", error);
        results.innerHTML =
            `<p>${escapeHTML(error.message || "Unable to load projects.")}</p>`;
    }
}



// ==========================================
// EDIT PROJECT DETAILS
// ==========================================


async function editProject(projectId) {
    const student = getLoggedInStudent();

    if (!student || !student.id) {
        alert("Please login first.");
        return;
    }

    // Prevent opening duplicate edit windows
    document.getElementById("editProjectModal")?.remove();

    try {
        const response = await fetch(`/api/projects/${projectId}`);
        const data = await readResponse(response);

        if (!response.ok || !data.success || !data.project) {
            throw new Error(data.message || "Could not load project.");
        }

        const project = data.project;

        const overlay = document.createElement("div");
        overlay.id = "editProjectModal";
        overlay.className = "edit-modal-overlay";

        overlay.innerHTML = `
            <div class="edit-modal" role="dialog"
                 aria-modal="true" aria-labelledby="editProjectTitle">

                <div class="edit-modal-header">
                    <div>
                        <p class="edit-modal-eyebrow">MY PROJECTS</p>
                        <h2 id="editProjectTitle">Edit Project</h2>
                        <p class="edit-modal-subtitle">
                            Update your project details below.
                        </p>
                    </div>
                    <button type="button" class="edit-modal-close"
                            id="closeEditProject" aria-label="Close">
                        &times;
                    </button>
                </div>

                <form id="editProjectForm">
                    <div class="edit-form-field">
                        <label for="editProjectName">Project name</label>
                        <input id="editProjectName" name="project_name"
                               type="text" required maxlength="150">
                    </div>

                    <div class="edit-form-field">
                        <label for="editProjectDescription">Description</label>
                        <textarea id="editProjectDescription"
                                  name="description" rows="4"
                                  required></textarea>
                    </div>

                    <div class="edit-form-field">
                        <label for="editProjectSkills">Required skills</label>
                        <input id="editProjectSkills" name="required_skills"
                               type="text" required
                               placeholder="HTML, CSS, JavaScript">
                        <small>Separate skills with commas.</small>
                    </div>

                    <div class="edit-form-field">
                        <label for="editProjectTeamSize">Total team size</label>
                        <input id="editProjectTeamSize" name="team_size"
                               type="number" min="1" step="1" required>
                        <small>Include yourself in the total.</small>
                    </div>

                    <p id="editProjectError" class="edit-form-error"
                       role="alert"></p>

                    <div class="edit-modal-actions">
                        <button type="button" class="edit-cancel-btn"
                                id="cancelEditProject">
                            Cancel
                        </button>
                        <button type="submit" class="edit-save-btn"
                                id="saveEditProject">
                            Save Changes
                        </button>
                    </div>
                </form>
            </div>
        `;

        document.body.appendChild(overlay);

        // Fill fields using the existing project details
        document.getElementById("editProjectName").value =
            project.project_name || "";

        document.getElementById("editProjectDescription").value =
            project.description || "";

        document.getElementById("editProjectSkills").value =
            project.required_skills || "";

        document.getElementById("editProjectTeamSize").value =
            project.team_size ?? 4;

        const closeModal = () => overlay.remove();

        document.getElementById("closeEditProject")
            .addEventListener("click", closeModal);

        document.getElementById("cancelEditProject")
            .addEventListener("click", closeModal);

        overlay.addEventListener("click", event => {
            if (event.target === overlay) closeModal();
        });

        document.addEventListener("keydown", function escapeHandler(event) {
            if (event.key === "Escape") {
                closeModal();
                document.removeEventListener("keydown", escapeHandler);
            }
        }, { once: true });

        document.getElementById("editProjectName").focus();

        document.getElementById("editProjectForm")
            .addEventListener("submit", async event => {
                event.preventDefault();

                const name = document.getElementById("editProjectName")
                    .value.trim();

                const description =
                    document.getElementById("editProjectDescription")
                    .value.trim();

                const skills = document.getElementById("editProjectSkills")
                    .value.trim();

                const teamSize = Number(
                    document.getElementById("editProjectTeamSize").value
                );

                const errorBox =
                    document.getElementById("editProjectError");

                const saveButton =
                    document.getElementById("saveEditProject");

                errorBox.textContent = "";

                if (!name || !description || !skills) {
                    errorBox.textContent =
                        "Please complete all fields.";
                    return;
                }

                if (!Number.isInteger(teamSize) || teamSize < 1) {
                    errorBox.textContent =
                        "Enter a valid team size.";
                    return;
                }

                saveButton.disabled = true;
                saveButton.textContent = "Saving...";

                try {
                    const updateResponse = await fetch(
                        `/api/projects/${projectId}`,
                        {
                            method: "PUT",
                            headers: {
                                "Content-Type": "application/json"
                            },
                            body: JSON.stringify({
                                student_id: student.id,
                                project_name: name,
                                description,
                                required_skills: skills,
                                team_size: teamSize
                            })
                        }
                    );

                    const result = await readResponse(updateResponse);

                    if (!updateResponse.ok || !result.success) {
                        throw new Error(
                            result.message || "Could not save changes."
                        );
                    }

                    closeModal();
                    alert("Project updated successfully!");
                    await showMyProjects();

                } catch (error) {
                    errorBox.textContent =
                        error.message || "Could not save changes.";
                    saveButton.disabled = false;
                    saveButton.textContent = "Save Changes";
                }
            });

    } catch (error) {
        console.error("Edit project error:", error);
        alert(error.message || "Could not open project editor.");
    }
}

// ==========================================
// VIEW PROJECT TEAM MEMBERS
// ==========================================

async function viewProjectMembers(projectId) {
    const results = document.getElementById("myProjectsResults");

    if (!results) {
        return;
    }

    results.innerHTML = "<p>Loading team members...</p>";

    try {
        const response = await fetch(`/api/projects/${projectId}/members`);
        const data = await readResponse(response);

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load team members.");
        }

        const members = Array.isArray(data.members) ? data.members : [];

        const heading = document.createElement("h2");
        heading.textContent = "Project Team";
        results.replaceChildren(heading);

        const count = document.createElement("p");
        count.textContent =
            `Team Members: ${members.length} / ${data.team_size ?? "?"}`;
        results.appendChild(count);

        if (!members.length) {
            const empty = document.createElement("p");
            empty.textContent = "No team members found.";
            results.appendChild(empty);
        }

        members.forEach(member => {
            const card = document.createElement("div");
            card.className = "team-member";

            card.innerHTML = `
                <h3>${escapeHTML(member.name)}</h3>
                <p><strong>Email:</strong> ${escapeHTML(member.email)}</p>
                <p><strong>Branch:</strong> ${escapeHTML(member.branch || "Not specified")}</p>
                <p><strong>Year:</strong> ${escapeHTML(member.year || "Not specified")}</p>
                <p><strong>Skills:</strong> ${escapeHTML(member.skills || "Not specified")}</p>
            `;

            results.appendChild(card);
        });

        const backButton = document.createElement("button");
        backButton.type = "button";
        backButton.textContent = "← Back to My Projects";
        backButton.addEventListener("click", showMyProjects);
        results.appendChild(backButton);
    } catch (error) {
        console.error("Team members error:", error);
        results.innerHTML =
            `<p>${escapeHTML(error.message || "Unable to load team members.")}</p>`;
    }
}

// ==========================================
// PAGE LOAD
// ==========================================

document.addEventListener("DOMContentLoaded", () => {
    console.log("College Team Finder script loaded.");

    displaySelectedSkills();
    showHome();
});
function logout() {
    localStorage.removeItem("studentId");
    localStorage.removeItem("student");
    localStorage.removeItem("loggedInStudent");
    localStorage.removeItem("currentProjectId");

    sessionStorage.clear();

    window.location.href = "login.html";
}
function hasMatchingSkill(studentSkills, searchSkill) {
    const skills = (studentSkills || "")
        .split(",")
        .map(skill => skill.trim().toLowerCase());

    return skills.includes(searchSkill.trim().toLowerCase());
}

function showSettingsTab(tabId) {
    document.querySelectorAll(".settings-panel").forEach(panel => {
        panel.style.display = "none";
    });

    document.getElementById(tabId).style.display = "block";
}


function setActiveNav(selectedLink) {
    document.querySelectorAll(".main-navigation .nav-link")
        .forEach(link => link.classList.remove("active"));

    selectedLink.classList.add("active");
}



async function viewStudentProfile(studentId) {
    if (!studentId) {
        alert("Student profile not found.");
        return;
    }

    try {
        const response = await fetch(`/api/student/${studentId}`);
        const data = await readResponse(response);

        if (!response.ok || !data.success || !data.student) {
            throw new Error(data.message || "Could not load student profile.");
        }

        const s = data.student;

        // Remove an already-open profile viewer
        document.getElementById("studentProfileModal")?.remove();

        const modal = document.createElement("div");
        modal.id = "studentProfileModal";

        modal.style.cssText = `
            position: fixed;
            inset: 0;
            background: rgba(0,0,0,0.65);
            display: flex;
            justify-content: center;
            align-items: center;
            z-index: 99999;
            padding: 20px;
            overflow-y: auto;
        `;

        const content = document.createElement("div");

        content.style.cssText = `
            background: white;
            color: #222;
            width: 100%;
            max-width: 550px;
            padding: 30px;
            border-radius: 18px;
            position: relative;
            max-height: 90vh;
            overflow-y: auto;
        `;

        const picture = s.profile_picture || "";

        content.innerHTML = `
            <button id="closeStudentProfile"
                style="position:absolute; right:18px; top:15px;
                border:none; background:none; font-size:25px;
                cursor:pointer;">
                &times;
            </button>

            <div style="text-align:center; margin-bottom:25px;">

                <img
                    src="${picture ? escapeHTML(picture) : ""}"
                    alt="Student profile picture"
                    style="width:110px; height:110px;
                    border-radius:50%; object-fit:cover;
                    display:${picture ? "block" : "none"};
                    margin:10px auto;"
                >

                <div style="width:110px; height:110px;
                    border-radius:50%; background:#e5e7eb;
                    display:${picture ? "none" : "flex"};
                    align-items:center; justify-content:center;
                    font-size:45px; margin:10px auto;">
                    👤
                </div>

                <h2>${escapeHTML(s.name || "Student")}</h2>

                <p>${escapeHTML(s.branch || "Branch not specified")}
    · Year ${escapeHTML(String(s.year ?? "Not specified"))}
</p>

<p style="margin-top:10px; color:#555;">
    <strong>Email:</strong>
    ${escapeHTML(s.email || "Email not available")}
</p>
            </div>

            <hr>

            <h3>Skills</h3>
            <p>${escapeHTML(s.skills || "No skills added yet.")}</p>

            <h3>Achievements</h3>
            <p>${escapeHTML(s.achievements || "No achievements added yet.")}</p>
        `;

        modal.appendChild(content);
        document.body.appendChild(modal);

        document.getElementById("closeStudentProfile")
            .addEventListener("click", () => modal.remove());

        modal.addEventListener("click", event => {
            if (event.target === modal) {
                modal.remove();
            }
        });

    } catch (error) {
        console.error("Student profile error:", error);
        alert(error.message || "Could not open student profile.");
    }
}


function openProjectMemberSearch(projectId, requiredSkills) {
    // Remember which project is being searched
    activeProjectSearchId = projectId;

    // Open the existing Find Members section
    showSection("findMembersSection");

    const input = document.getElementById("memberSkillSearch");

    if (input) {
        input.value = requiredSkills || "";
    }

    // Search automatically
    findMembersBySkill();
}


async function sendProjectInvitation(receiverId) {
    const student = getLoggedInStudent();

    if (!student || !student.id) {
        alert("Please login first.");
        return;
    }

    if (!activeProjectSearchId) {
        alert("Please open Find Members from a project first.");
        return;
    }

    try {
        const response = await fetch("/api/invitations", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                project_id: activeProjectSearchId,
                sender_id: student.id,
                receiver_id: receiverId
            })
        });

        const data = await readResponse(response);

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Could not send invitation.");
        }

        alert("Invitation sent successfully!");

    } catch (error) {
        console.error("Invitation error:", error);
        alert(error.message || "Could not send invitation.");
    }
}


async function loadInbox() {
    const inbox = document.getElementById("inboxProjects");

    if (!inbox) return;

    const student = getLoggedInStudent();

    if (!student || !student.id) {
        inbox.innerHTML = "<p>Please login first.</p>";
        return;
    }

    inbox.innerHTML = "<p>Loading conversations...</p>";

    try {
        const response = await fetch(`/api/projects/student/${student.id}`);
        const data = await readResponse(response);

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Could not load conversations.");
        }

        const projects = Array.isArray(data.projects) ? data.projects : [];

        if (projects.length === 0) {
            inbox.innerHTML = "<p>You are not part of any project yet.</p>";
            return;
        }

        inbox.innerHTML = "";

        projects.forEach(project => {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = `Open ${project.project_name} Chat`;
            button.onclick = () => openProjectChat(project.id, project.project_name);

            const card = document.createElement("div");
            card.className = "project-card";
            card.appendChild(button);

            inbox.appendChild(card);
        });

    } catch (error) {
        console.error("Inbox error:", error);
        inbox.innerHTML = `<p>${escapeHTML(error.message || "Unable to load inbox.")}</p>`;
    }
}


let activeChatProjectId = null;

async function openProjectChat(projectId, projectName) {
    activeChatProjectId = projectId;

    const chat = document.getElementById("projectChat");
    const title = document.getElementById("chatProjectName");

    if (chat) chat.style.display = "block";
    if (title) title.textContent = projectName + " - Group Chat";

    await loadChatMessages();

    // Bring the chat into view
    chat?.scrollIntoView({ behavior: "smooth" });
}


async function loadChatMessages() {
    const messagesBox = document.getElementById("chatMessages");
    const student = getLoggedInStudent();

    if (!messagesBox || !student || !activeChatProjectId) return;

    messagesBox.innerHTML = "<p>Loading messages...</p>";

    try {
        const response = await fetch(
            `/api/projects/${activeChatProjectId}/messages?student_id=${student.id}`
        );

        const data = await readResponse(response);

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Could not load messages.");
        }

        messagesBox.innerHTML = "";

        if (!data.messages || data.messages.length === 0) {
            messagesBox.innerHTML = "<p>No messages yet. Start the conversation!</p>";
            return;
        }

        data.messages.forEach(msg => {
            const messageDiv = document.createElement("div");
            messageDiv.className = "chat-message";

            const sender = document.createElement("strong");
            sender.textContent = msg.sender_name + ": ";

            const content = document.createElement("span");
            content.textContent = msg.message;

            const time = document.createElement("small");
            time.textContent = " " + new Date(msg.created_at).toLocaleString();

            messageDiv.append(sender, content, time);
            messagesBox.appendChild(messageDiv);
        });

        messagesBox.scrollTop = messagesBox.scrollHeight;

    } catch (error) {
        console.error("Chat loading error:", error);
        messagesBox.textContent = error.message || "Unable to load messages.";
    }
}


async function sendChatMessage() {
    const input = document.getElementById("chatMessageInput");
    const student = getLoggedInStudent();

    if (!student || !student.id || !activeChatProjectId) {
        alert("Please open a project chat first.");
        return;
    }

    const message = input.value.trim();

    if (!message) {
        alert("Please type a message first.");
        return;
    }

    try {
        const response = await fetch(
            `/api/projects/${activeChatProjectId}/messages`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    sender_id: student.id,
                    message: message
                })
            }
        );

        const data = await readResponse(response);

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Message could not be sent.");
        }

        input.value = "";
        await loadChatMessages();

    } catch (error) {
        console.error("Send message error:", error);
        alert(error.message || "Unable to send message.");
    }
}

async function changePassword() {
    const student =
        JSON.parse(localStorage.getItem("student") || "null") ||
        JSON.parse(localStorage.getItem("loggedInStudent") || "null");

    const studentId = student?.id || localStorage.getItem("studentId");

    const currentPassword =
        document.getElementById("currentPassword").value;

    const newPassword =
        document.getElementById("newPassword").value;

    const confirmPassword =
        document.getElementById("confirmNewPassword").value;

    const message = document.getElementById("passwordMessage");

    if (!currentPassword || !newPassword || !confirmPassword) {
        message.textContent = "Please fill in all fields.";
        return;
    }

    if (newPassword !== confirmPassword) {
        message.textContent = "New passwords do not match.";
        return;
    }

    if (newPassword.length < 8) {
        message.textContent = "Password must be at least 8 characters.";
        return;
    }

    try {
        const response = await fetch("/api/change-password", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                studentId,
                currentPassword,
                newPassword
            })
        });

        const data = await response.json();

        message.textContent = data.message;

        if (response.ok) {
            document.getElementById("currentPassword").value = "";
            document.getElementById("newPassword").value = "";
            document.getElementById("confirmNewPassword").value = "";
        }

    } catch (error) {
        console.error(error);
        message.textContent = "Something went wrong. Please try again.";
    }
}

function togglePassword(inputId, button) {
    const input = document.getElementById(inputId);

    if (input.type === "password") {
        input.type = "text";
        button.textContent = "🙈";
    } else {
        input.type = "password";
        button.textContent = "👁";
    }
}

function setupPasswordEyes() {
    document.querySelectorAll('input[type="password"]').forEach(input => {

        if (input.parentElement.classList.contains("password-wrapper")) {
            return;
        }

        const wrapper = document.createElement("div");
        wrapper.className = "password-wrapper";

        input.parentNode.insertBefore(wrapper, input);
        wrapper.appendChild(input);

        const button = document.createElement("button");
        button.type = "button";
        button.className = "password-eye";
        button.textContent = "👁";
        button.setAttribute("aria-label", "Show password");

        button.addEventListener("click", () => {
            const show = input.type === "password";

            input.type = show ? "text" : "password";
            button.textContent = show ? "🙈" : "👁";
            button.setAttribute(
                "aria-label",
                show ? "Hide password" : "Show password"
            );
        });

        wrapper.appendChild(button);
    });
}

// Run immediately
setupPasswordEyes();

// Run after page loading
document.addEventListener("DOMContentLoaded", setupPasswordEyes);

// Detect password fields added later
const passwordObserver = new MutationObserver(setupPasswordEyes);

passwordObserver.observe(document.body, {
    childList: true,
    subtree: true
});