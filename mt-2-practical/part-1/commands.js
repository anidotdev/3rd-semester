// Select the studentDB database.
db = db.getSiblingDB('studentDB');

// Create the students collection only if it does not exist.
if (!db.getCollectionNames().includes('students')) {
  db.createCollection('students');
}

// Insert one student document.
db.students.insertOne({ rollNo: 101, name: 'Animesh Gautam', branch: 'CSE', semester: 3 });

// Print all collections in the database.
printjson(db.getCollectionNames());

// Print all documents in the students collection.
printjson(db.students.find().toArray());
