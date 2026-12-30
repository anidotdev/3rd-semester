// Import mongoose.
const mongoose = require('mongoose');

// Define the student schema.
const studentSchema = new mongoose.Schema({ name: String, age: Number, course: String });

// Use the students collection in studentDB.
const Student = mongoose.model('Student', studentSchema, 'students');

// Run all CRUD operations.
async function main() {
  try {
    // Connect to MongoDB.
    await mongoose.connect('mongodb://127.0.0.1:27017/studentDB');

    // Clear the students collection.
    await Student.deleteMany({});

    // Insert 10 students with ages between 18 and 25.
    const ages = [18, 19, 20, 21, 22, 23, 24, 25, 18, 25];
    const students = ages.map((age, i) => ({ name: `Student ${i + 1}`, age, course: 'CSE' }));
    await Student.insertMany(students);

    // Print students older than 20.
    console.log('Students older than 20:', await Student.find({ age: { $gt: 20 } }));

    // Update one student's age using $set.
    await Student.updateOne({ name: 'Student 1' }, { $set: { age: 26 } });

    // Delete one student.
    await Student.deleteOne({ name: 'Student 2' });

    // Print the final list of students.
    console.log('Final student list:', await Student.find());
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    // Disconnect from MongoDB.
    await mongoose.disconnect();
  }
}

// Start the operations.
main();
