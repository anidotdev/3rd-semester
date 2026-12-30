// Import mongoose.
const mongoose = require('mongoose');

// Define the student schema.
const studentSchema = new mongoose.Schema({
  name: String,
  age: Number,
  course: String
});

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
    const students = [
      { name: 'Student 1', age: 18, course: 'CSE' },
      { name: 'Student 2', age: 19, course: 'ECE' },
      { name: 'Student 3', age: 20, course: 'ME' },
      { name: 'Student 4', age: 21, course: 'CSE' },
      { name: 'Student 5', age: 22, course: 'IT' },
      { name: 'Student 6', age: 23, course: 'ECE' },
      { name: 'Student 7', age: 24, course: 'CSE' },
      { name: 'Student 8', age: 25, course: 'ME' },
      { name: 'Student 9', age: 18, course: 'IT' },
      { name: 'Student 10', age: 25, course: 'CSE' }
    ];
    await Student.insertMany(students);

    // Print students older than 20.
    const older = await Student.find({ age: { $gt: 20 } });
    console.log('Students older than 20:', older);

    // Update one student's age using $set.
    await Student.updateOne({ name: 'Student 1' }, { $set: { age: 26 } });
    console.log('Updated Student 1 age to 26');

    // Delete one student.
    await Student.deleteOne({ name: 'Student 2' });
    console.log('Deleted Student 2');

    // Print the final list of students.
    const finalList = await Student.find();
    console.log('Final student list:', finalList);
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    // Disconnect from MongoDB.
    await mongoose.disconnect();
  }
}

// Start the operations.
main();
