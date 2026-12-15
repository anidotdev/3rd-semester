const express = require('express');
const app = express();
const PORT = 3000;

app.use(express.json());

const students = [
  { id: 1, name: 'Alice', age: 20, course: 'Computer Science' },
  { id: 2, name: 'Bob', age: 22, course: 'Mathematics' },
  { id: 3, name: 'Charlie', age: 21, course: 'Physics' }
];

app.get('/students', (req, res) => {
  res.json(students);
});

app.get('/students/:id', (req, res) => {
  const student = students.find(s => s.id === parseInt(req.params.id));
  if (!student) return res.status(404).json({ message: 'Student not found' });
  res.json(student);
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
