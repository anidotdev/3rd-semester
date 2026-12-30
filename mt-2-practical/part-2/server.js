// Import express and mongoose.
const express = require('express');
const mongoose = require('mongoose');

// Create the Express app.
const app = express();

// Parse JSON request bodies.
app.use(express.json());

// Define the student schema.
const studentSchema = new mongoose.Schema({
  name: String,
  age: Number,
  course: String
});

// Use the students collection in studentDB.
const Student = mongoose.model('Student', studentSchema, 'students');

// Get all students.
app.get('/students', async (req, res) => {
  try {
    const students = await Student.find();
    res.json(students);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get one student by id.
app.get('/students/:id', async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) return res.status(404).json({ error: 'Student not found' });
    res.json(student);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create a new student.
app.post('/students', async (req, res) => {
  try {
    const student = await Student.create(req.body);
    res.status(201).json(student);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Update a student by id.
app.put('/students/:id', async (req, res) => {
  try {
    const student = await Student.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!student) return res.status(404).json({ error: 'Student not found' });
    res.json(student);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Delete a student by id.
app.delete('/students/:id', async (req, res) => {
  try {
    const student = await Student.findByIdAndDelete(req.params.id);
    if (!student) return res.status(404).json({ error: 'Student not found' });
    res.json(student);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Connect to MongoDB and start the server on port 3000.
mongoose.connect('mongodb://127.0.0.1:27017/studentDB')
  .then(() => app.listen(3000, () => console.log('Server running on http://localhost:3000')))
  .catch((err) => console.error('Error:', err.message));
