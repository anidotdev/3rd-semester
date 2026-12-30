// ===============================
// QUIZ QUESTIONS
// ===============================

const questions = [
    {
        question: "What does HTML stand for?",
        options: [
            "Hyper Text Markup Language",
            "High Text Machine Language",
            "Hyperlinks Text Mark Language",
            "Home Tool Markup Language"
        ],
        answer: 0
    },

    {
        question: "Which tag is used to create a paragraph?",
        options: [
            "<para>",
            "<p>",
            "<paragraph>",
            "<text>"
        ],
        answer: 1
    },

    {
        question: "Which HTML tag creates a hyperlink?",
        options: [
            "<link>",
            "<href>",
            "<a>",
            "<url>"
        ],
        answer: 2
    },

    {
        question: "Which tag is used to insert an image?",
        options: [
            "<image>",
            "<pic>",
            "<img>",
            "<src>"
        ],
        answer: 2
    },

    {
        question: "Which tag represents the largest heading?",
        options: [
            "<h6>",
            "<heading>",
            "<h1>",
            "<head>"
        ],
        answer: 2
    },

    {
        question: "What does CSS stand for?",
        options: [
            "Computer Style Sheets",
            "Cascading Style Sheets",
            "Creative Style System",
            "Colorful Style Sheets"
        ],
        answer: 1
    },

    {
        question: "Which CSS property changes text color?",
        options: [
            "text-color",
            "font-color",
            "color",
            "text-style"
        ],
        answer: 2
    },

    {
        question: "Which CSS property changes background color?",
        options: [
            "bgcolor",
            "background-color",
            "color-background",
            "background-style"
        ],
        answer: 1
    },

    {
        question: "Which symbol selects an ID in CSS?",
        options: [
            ".",
            "#",
            "@",
            "*"
        ],
        answer: 1
    },

    {
        question: "Which symbol selects a class in CSS?",
        options: [
            "#",
            ".",
            "@",
            "&"
        ],
        answer: 1
    }
];


// ===============================
// VARIABLES
// ===============================

let currentQuestion = 0;
let score = 0;
let selectedAnswer = null;

let studentName = "";
let studentRoll = "";


// ===============================
// GET HTML ELEMENTS
// ===============================

const studentForm = document.getElementById("studentForm");

const registration = document.getElementById("registration");
const quiz = document.getElementById("quiz");
const result = document.getElementById("result");

const question = document.getElementById("question");
const options = document.querySelectorAll(".option");

const displayName = document.getElementById("displayName");
const displayRoll = document.getElementById("displayRoll");

const nextBtn = document.getElementById("nextBtn");
const scoreDisplay = document.getElementById("score");
const resultName = document.getElementById("resultName");


// ===============================
// REGISTRATION
// ===============================

studentForm.addEventListener("submit", function(event) {

    // Stop page from refreshing
    event.preventDefault();

    studentName = document.getElementById("name").value;
    studentRoll = document.getElementById("roll").value;

    displayName.textContent = studentName;
    displayRoll.textContent = studentRoll;

    registration.style.display = "none";
    quiz.style.display = "block";

    loadQuestion();
});


// ===============================
// LOAD QUESTION
// ===============================

function loadQuestion() {

    selectedAnswer = null;

    const current = questions[currentQuestion];

    question.textContent =
        "Q" + (currentQuestion + 1) + ". " + current.question;

    options.forEach(function(button, index) {

        button.textContent = current.options[index];

        button.classList.remove("selected");

        button.disabled = false;
    });

    nextBtn.textContent =
        currentQuestion === questions.length - 1
        ? "Finish Quiz"
        : "Next";
}


// ===============================
// SELECT OPTION
// ===============================

function selectOption(index) {

    selectedAnswer = index;

    options.forEach(function(button) {
        button.classList.remove("selected");
    });

    options[index].classList.add("selected");
}


// ===============================
// NEXT QUESTION
// ===============================

function nextQuestion() {

    // Don't allow next without answer
    if (selectedAnswer === null) {

        alert("Please select an option first.");

        return;
    }

    // Check answer
    if (selectedAnswer === questions[currentQuestion].answer) {
        score++;
    }

    currentQuestion++;

    // Quiz completed
    if (currentQuestion >= questions.length) {

        showResult();

        return;
    }

    loadQuestion();
}


// ===============================
// SHOW RESULT
// ===============================

function showResult() {

    quiz.style.display = "none";
    result.style.display = "block";

    resultName.textContent = studentName;

    scoreDisplay.textContent =
        score + " / " + questions.length;

    // Send result to Node.js
    sendScoreToServer();
}


// ===============================
// SEND DATA TO NODE.JS
// ===============================

function sendScoreToServer() {

    fetch("/submit-score", {

        method: "POST",

        headers: {
            "Content-Type": "application/json"
        },

        body: JSON.stringify({
            name: studentName,
            roll: studentRoll,
            score: score
        })

    })
    .then(function(response) {
        return response.json();
    })
    .then(function(data) {

        console.log(data.message);

    })
    .catch(function(error) {

        console.log("Server error:", error);

    });
}


// ======================================================
// MOUSE EVENTS
// ======================================================

// Mouse enters an option
options.forEach(function(button) {

    button.addEventListener("mouseenter", function() {

        button.style.transform = "scale(1.02)";

    });

    // Mouse leaves an option
    button.addEventListener("mouseleave", function() {

        button.style.transform = "scale(1)";

    });

});


// ======================================================
// KEYBOARD EVENTS
// ======================================================

document.addEventListener("keydown", function(event) {

    // 1 = first option
    if (event.key === "1") {
        selectOption(0);
    }

    // 2 = second option
    else if (event.key === "2") {
        selectOption(1);
    }

    // 3 = third option
    else if (event.key === "3") {
        selectOption(2);
    }

    // 4 = fourth option
    else if (event.key === "4") {
        selectOption(3);
    }

    // Enter = Next
    else if (event.key === "Enter") {

        if (quiz.style.display !== "none") {
            nextQuestion();
        }

    }

    // Right arrow = Next
    else if (event.key === "ArrowRight") {

        if (quiz.style.display !== "none") {
            nextQuestion();
        }

    }

});


// ======================================================
// BUTTON CLICK EVENTS
// ======================================================

nextBtn.addEventListener("click", function() {

    nextQuestion();

});