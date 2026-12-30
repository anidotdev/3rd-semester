const http = require('http');

const PORT = 3000;

let data = 'Hello World..this is shreya singh ';

const server = http.createServer((req, res) => {

    console.log(`Request received: ${req.method} ${req.url}`);

    res.setHeader('Content-Type', 'text/plain');

    // GET route
    if (req.method === 'GET' && req.url === '/data') {

        res.statusCode = 200;
        res.end(data);
    }

    // POST route
    else if (req.method === 'POST' && req.url === '/data') {

        let body = '';

        req.on('data', chunk => {
            body += chunk;
        });

        req.on('end', () => {

            // Add new data to existing data
            data += '\n' + body;

            res.statusCode = 201;
            res.end('Data added: ' + body);
        });
    }

    // PUT route
    else if (req.method === 'PUT' && req.url === '/data') {

        let body = '';

        req.on('data', chunk => {
            body += chunk;
        });

        req.on('end', () => {

            // Add new data instead of replacing old data
            data += '\n' + body;

            res.statusCode = 200;
            res.end('Data added: ' + body);
        });
    }

    // DELETE route
    else if (req.method === 'DELETE' && req.url === '/data') {

        data = '';

        res.statusCode = 200;
        res.end('Data deleted');
    }

    // Route not found
    else {

        res.statusCode = 404;
        res.end('Route not found');
    }

});

server.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});