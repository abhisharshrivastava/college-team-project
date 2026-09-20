
const form = document.getElementById("projectForm");

const skillsSection =
    document.getElementById("skillsSection");

const studentsSection =
    document.getElementById("studentsSection");

const requiredSkills =
    document.getElementById("requiredSkills");

const studentsContainer =
    document.getElementById("studentsContainer");


form.addEventListener("submit", async (event) => {

    event.preventDefault();


    const projectName =
        document.getElementById("projectName").value;

    const projectDescription =
        document.getElementById("projectDescription").value;

    const skills =
        document.getElementById("skills").value;


    try {

        const response = await fetch("/api/find-team", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({

                projectName,
                projectDescription,
                skills

            })

        });


        const data = await response.json();


        if (!response.ok) {

            alert(data.message);

            return;

        }


        // Show required skills

        requiredSkills.innerHTML = "";


        data.requiredSkills.forEach(skill => {

            const span =
                document.createElement("span");

            span.className = "skill";

            span.textContent = skill;

            requiredSkills.appendChild(span);

        });


        skillsSection.style.display = "block";


        // Show matching students

        studentsContainer.innerHTML = "";


        if (data.students.length === 0) {

            studentsContainer.innerHTML =
                "<p>No matching students found.</p>";

        }


        data.students.forEach(student => {


            const card =
                document.createElement("div");

            card.className = "student-card";


            const achievements =
                student.achievements
                .map(
                    achievement =>
                    `<div class="achievement">
                        • ${achievement}
                    </div>`
                )
                .join("");


            const matchedSkills =
                student.matchedSkills
                .map(
                    skill =>
                    `<span class="skill">
                        ${skill}
                    </span>`
                )
                .join("");


            card.innerHTML = `

                <h3>${student.name}</h3>

                <p>
                    Match: ${student.matchPercentage}%
                </p>

                <div class="match">
                    Matching Skills:
                </div>

                ${matchedSkills}


                <div class="match">
                    Achievements:
                </div>

                ${achievements}


                <div class="invite-buttons">

                    <button
                        onclick="sendInvite(
                            ${student.id},
                            '${projectName}',
                            'phone'
                        )">
                        Invite by Phone
                    </button>


                    <button
                        class="email"
                        onclick="sendInvite(
                            ${student.id},
                            '${projectName}',
                            'email'
                        )">
                        Invite by Email
                    </button>

                </div>

            `;


            studentsContainer.appendChild(card);

        });


        studentsSection.style.display = "block";


    } catch (error) {

        console.error(error);

        alert(
            "Server se connection nahi ho paaya."
        );

    }

});



async function sendInvite(
    studentId,
    projectName,
    method
) {

    try {

        const response =
            await fetch("/api/invite", {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({

                    studentId,
                    projectName,
                    method

                })

            });


        const data =
            await response.json();


        alert(data.message);


    } catch (error) {

        console.error(error);

        alert("Invitation send nahi ho paayi.");

    }

}