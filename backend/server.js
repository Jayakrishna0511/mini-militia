import express from "express";
import http from "http";
import { Server } from "socket.io";

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
  },
});

let players = {};
let bullets = [];
const MAP_WIDTH = 2000;
const MAP_HEIGHT = 2000;

io.on("connection", (socket) => {
  console.log("New player connected:", socket.id);

  // Player joins with a name
  socket.on("joinGame", (name) => {
    players[socket.id] = {
      id: socket.id,
      name,
      x: Math.random() * MAP_WIDTH,
      y: Math.random() * MAP_HEIGHT,
      angle: 0,
      kills: 0,
      deaths: 0,
      alive: true,
    };
    io.emit("updatePlayers", players);
  });

  // Player movement
  socket.on("move", (data) => {
    if (players[socket.id] && players[socket.id].alive) {
      players[socket.id].x = data.x;
      players[socket.id].y = data.y;
      players[socket.id].angle = data.angle;
      io.emit("updatePlayers", players);
    }
  });

  // Shooting
  socket.on("shoot", (bullet) => {
    if (players[socket.id] && players[socket.id].alive) {
      bullets.push({ ...bullet, ownerId: socket.id });
    }
  });

  // Handle disconnect
  socket.on("disconnect", () => {
    console.log("Player disconnected:", socket.id);
    delete players[socket.id];
    io.emit("updatePlayers", players);
  });
});

// Game Loop: check bullet collisions
setInterval(() => {
  let newBullets = [];
  for (let bullet of bullets) {
    bullet.x += Math.cos(bullet.angle) * 10;
    bullet.y += Math.sin(bullet.angle) * 10;

    // Check collision with players
    for (let id in players) {
      let p = players[id];
      if (p.alive && id !== bullet.ownerId) {
        let dx = bullet.x - p.x;
        let dy = bullet.y - p.y;
        if (Math.sqrt(dx * dx + dy * dy) < 20) {
          // Hit
          p.alive = false;
          p.deaths++;
          players[bullet.ownerId].kills++;

          // Respawn after 2 sec
          setTimeout(() => {
            p.x = Math.random() * MAP_WIDTH;
            p.y = Math.random() * MAP_HEIGHT;
            p.alive = true;
          }, 2000);
        }
      }
    }

    // Keep bullet inside map
    if (
      bullet.x >= 0 &&
      bullet.x <= MAP_WIDTH &&
      bullet.y >= 0 &&
      bullet.y <= MAP_HEIGHT
    ) {
      newBullets.push(bullet);
    }
  }
  bullets = newBullets;

  io.emit("updatePlayers", players);
  io.emit("updateBullets", bullets);
}, 1000 / 30);

server.listen(4000, () => {
  console.log("Game server running on http://localhost:4000");
});
