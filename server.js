const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const rooms = {};

app.use(express.static(path.join(__dirname, '/')));

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

io.on('connection', (socket) => {
    console.log(`User connected: ${socket.id}`);

    // Join or create a room
    socket.on('joinRoom', ({ roomId, playerName }) => {
        let room = rooms[roomId];
        if (!room) {
            // Create new room
            room = {
                players: {},
                choices: {},
                gameStarted: false,
                playerCount: 0
            };
            rooms[roomId] = room;
        }

        if (room.playerCount < 2) {
            room.players[socket.id] = playerName;
            room.playerCount++;
            socket.join(roomId);
            socket.roomId = roomId;

            const playerIds = Object.keys(room.players);
            const playerNames = Object.values(room.players);

            io.to(roomId).emit('playerJoined', {
                players: playerNames,
                message: `${playerName} has joined the room.`
            });

            if (room.playerCount === 2) {
                room.gameStarted = true;
                io.to(roomId).emit('startGame', { players: playerNames, message: "Game started!" });
            }
        } else {
            socket.emit('roomFull', { message: 'This room is full.' });
        }
    });

    // Handle player choice
    socket.on('makeChoice', (data) => {
        const { roomId, choice } = data;
        const room = rooms[roomId];

        if (room && room.gameStarted) {
            room.choices[socket.id] = choice;

            // Check if both players have made their choice
            const playerIds = Object.keys(room.players);
            if (Object.keys(room.choices).length === 2) {
                const [player1Id, player2Id] = playerIds;
                const player1Choice = room.choices[player1Id];
                const player2Choice = room.choices[player2Id];

                let result;
                if (player1Choice === player2Choice) {
                    result = "It's a tie!";
                } else if (
                    (player1Choice === "rock" && player2Choice === "scissors") ||
                    (player1Choice === "paper" && player2Choice === "rock") ||
                    (player1Choice === "scissors" && player2Choice === "paper")
                ) {
                    result = `${room.players[player1Id]} wins!`;
                } else {
                    result = `${room.players[player2Id]} wins!`;
                }

                io.to(roomId).emit('gameResult', {
                    result,
                    player1: { name: room.players[player1Id], choice: player1Choice },
                    player2: { name: room.players[player2Id], choice: player2Choice }
                });

                // Reset choices for the next round
                room.choices = {};
            }
        }
    });

    // Handle player disconnect
    socket.on('disconnect', () => {
        console.log(`User disconnected: ${socket.id}`);
        const roomId = socket.roomId;
        if (roomId && rooms[roomId]) {
            const room = rooms[roomId];
            delete room.players[socket.id];
            delete room.choices[socket.id];
            room.playerCount--;

            if (room.playerCount > 0) {
                io.to(roomId).emit('playerLeft', { message: 'An opponent has left the game. Waiting for a new player...' });
                room.gameStarted = false;
            } else {
                delete rooms[roomId];
            }
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});