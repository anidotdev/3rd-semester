const express = require('express');

const app = express();
const PORT = 3000;

// Middleware
app.use(express.json());

// Student database (temporary in-memory storage)
let students = [
    {
        id: 1,
        name: "Rahul",
        rollNo: 101,
        branch: "CSE",
        year: 2
    },
    {
        id: 2,
        name: "Priya",
        rollNo: 102,
        branch: "CSE-DS",
        year: 2
    }
];

// Home route
app.get('/', (req, res) => {
    res.send("Welcome to Student Management API");
});

// GET all students
app.get('/students', (req, res) => {
    res.json(students);
});

// GET student by ID
app.get('/students/:id', (req, res) => {
    const student = students.find(
        s => s.id === parseInt(req.params.id)
    );

    if (!student) {
        return res.status(404).json({
            message: "Student not found"
        });
    }

    res.json(student);
});

// POST - Add a student
app.post('/students', (req, res) => {
    const { name, rollNo, branch, year } = req.body;

    if (!name || !rollNo || !branch || !year) {
        return res.status(400).json({
            message: "All fields are required"
        });
    }

    const newStudent = {
        id: students.length
            ? Math.max(...students.map(s => s.id)) + 1
            : 1,
        name,
        rollNo,
        branch,
        year
    };

    students.push(newStudent);

    res.status(201).json({
        message: "Student added successfully",
        student: newStudent
    });
});

// PUT - Update student
app.put('/students/:id', (req, res) => {
    const id = parseInt(req.params.id);

    const student = students.find(s => s.id === id);

    if (!student) {
        return res.status(404).json({
            message: "Student not found"
        });
    }

    const { name, rollNo, branch, year } = req.body;

    Object.assign(student, { name, rollNo, branch, year });

    res.json({
        message: "Student updated successfully",
        student
    });
});

// DELETE - Delete student
app.delete('/students/:id', (req, res) => {
    const id = parseInt(req.params.id);

    const index = students.findIndex(s => s.id === id);

    if (index === -1) {
        return res.status(404).json({
            message: "Student not found"
        });
    }

    students.splice(index, 1);

    res.json({
        message: "Student deleted successfully"
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});