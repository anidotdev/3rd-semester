# Experiment 8 - Express and Mongoose CRUD

## Run

```bash
corepack pnpm install
node crud_operations.js
node server.js
```

## API Examples

Get all students:

```bash
curl http://localhost:3000/students
```

Get one student (replace `<id>` with a student id):

```bash
curl http://localhost:3000/students/<id>
```

Create a student:

```bash
curl -X POST http://localhost:3000/students -H "Content-Type: application/json" -d '{"name":"Animesh","age":21,"course":"CSE"}'
```

Update a student (replace `<id>` with a student id):

```bash
curl -X PUT http://localhost:3000/students/<id> -H "Content-Type: application/json" -d '{"age":22}'
```

Delete a student (replace `<id>` with a student id):

```bash
curl -X DELETE http://localhost:3000/students/<id>
```
