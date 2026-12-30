const express = require('express');
const mongoose = require('mongoose');

const app = express();
app.use(express.json());

const studentSchema = new mongoose.Schema({ name: String, age: Number, course: String });

const Student = mongoose.model('Student', studentSchema, 'students');

app.get('/students', async (req, res) => {
  try {
    res.json(await Student.find());
  } catch (err) {
    res.status(500).send(err.message);
  }
});

app.get('/students/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).send('Invalid student id');
    const student = await Student.findById(req.params.id);
    if (!student) return res.status(404).send('Student not found');
    res.json(student);
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// Create a new student.
app.post('/students', async (req, res) => {
  try {
    res.status(201).json(await Student.create(req.body));
  } catch (err) {
    res.status(400).send(err.message);
  }
});

// Update a student by id.
app.put('/students/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).send('Invalid student id');
    const student = await Student.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!student) return res.status(404).send('Student not found');
    res.json(student);
  } catch (err) {
    res.status(400).send(err.message);
  }
});

// Delete a student by id.
app.delete('/students/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).send('Invalid student id');
    const student = await Student.findByIdAndDelete(req.params.id);
    if (!student) return res.status(404).send('Student not found');
    res.json(student);
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// Connect to MongoDB and start the server on port 3000.
mongoose.connect('mongodb://127.0.0.1:27017/studentDB')
  .then(() => app.listen(3000, () => console.log('Server running on http://localhost:3000')))
  .catch((err) => console.error('Error:', err.message));
