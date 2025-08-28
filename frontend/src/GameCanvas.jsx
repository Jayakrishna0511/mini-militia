import React, { useRef, useEffect, useState } from "react";
import { io } from "socket.io-client";

const socket = io("https://mini-militia.onrender.com");
// const socket = io("http://localhost:4000");

// Mock socket for demo purposes
// const socket = {
//   id: "player1",
//   emit: (event, data) => console.log(`Emit ${event}:`, data),
//   on: (event, callback) => console.log(`Listen for ${event}`),
//   off: (event) => console.log(`Stop listening for ${event}`)
// };

const MAP_WIDTH = 2000;
const MAP_HEIGHT = 2000;

export default function GameCanvas({ name }) {
  const canvasRef = useRef(null);
  const [players, setPlayers] = useState({
    player1: { x: 400, y: 300, name: name, kills: 5, deaths: 2, alive: true, health: 100 },
    player2: { x: 600, y: 400, name: "Enemy1", kills: 3, deaths: 4, alive: true, health: 100 },
    player3: { x: 300, y: 500, name: "Enemy2", kills: 7, deaths: 1, alive: true, health: 100 }
  });
  const [bullets, setBullets] = useState([]);
  const [me, setMe] = useState({ x: 400, y: 300, angle: 0 });
  const [gameStats, setGameStats] = useState({
    killStreak: 0,
    totalKills: 5,
    accuracy: 78
  });

  // 🔹 Controls
  useEffect(() => {
    socket.emit("joinGame", name);

    socket.on("updatePlayers", (data) => setPlayers(data));
    socket.on("updateBullets", (data) => setBullets(data));

    return () => {
      socket.off("updatePlayers");
      socket.off("updateBullets");
    };
  }, [name]);

  useEffect(() => {
    const canvas = canvasRef.current;

    const handleKeys = (e) => {
      let speed = 5;
      let newMe = { ...me };

      if (e.key === "w" || e.key === "W") newMe.y -= speed;
      if (e.key === "s" || e.key === "S") newMe.y += speed;
      if (e.key === "a" || e.key === "A") newMe.x -= speed;
      if (e.key === "d" || e.key === "D") newMe.x += speed;

      setMe(newMe);
      socket.emit("move", newMe);
    };

    const handleMouse = (e) => {
      const rect = canvas.getBoundingClientRect();
      const angle = Math.atan2(
        e.clientY - rect.top - canvas.height / 2,
        e.clientX - rect.left - canvas.width / 2
      );
      setMe((m) => ({ ...m, angle }));
    };

    const handleClick = () => {
      const bullet = { x: me.x, y: me.y, angle: me.angle, speed: 10, owner: socket.id };
      setBullets((prev) => [...prev, bullet]);
      socket.emit("shoot", bullet);
    };

    window.addEventListener("keydown", handleKeys);
    canvas.addEventListener("mousemove", handleMouse);
    canvas.addEventListener("click", handleClick);

    return () => {
      window.removeEventListener("keydown", handleKeys);
      canvas.removeEventListener("mousemove", handleMouse);
      canvas.removeEventListener("click", handleClick);
    };
  }, [me]);

  // 🔹 Rendering & game loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    const drawPlayer = (p, isMe, camX, camY) => {
      const x = p.x - camX;
      const y = p.y - camY;

      // Shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
      ctx.beginPath();
      ctx.ellipse(x + 2, y + 22, 18, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Body gradient
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, 20);
      if (isMe) {
        gradient.addColorStop(0, "#00ff88");
        gradient.addColorStop(1, "#008844");
      } else {
        gradient.addColorStop(0, "#ff4444");
        gradient.addColorStop(1, "#881111");
      }
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(x, y, 20, 0, Math.PI * 2);
      ctx.fill();

      // Border
      ctx.strokeStyle = isMe ? "#ffffff" : "#ffaaaa";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Health bar background
      ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
      ctx.fillRect(x - 25, y - 35, 50, 6);

      // Health bar
      ctx.fillStyle = "#33ff33";
      ctx.fillRect(x - 24, y - 34, 48 * (p.health / 100), 4);

      // Name
      ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
      ctx.fillRect(x - 30, y - 48, 60, 16);
      ctx.fillStyle = isMe ? "#00ffaa" : "#ffffff";
      ctx.font = "bold 12px 'Courier New'";
      ctx.textAlign = "center";
      ctx.fillText(p.name, x, y - 38);
    };

    const drawBullet = (b, camX, camY) => {
      const x = b.x - camX;
      const y = b.y - camY;

      ctx.fillStyle = "yellow";
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
    };

    const updateBullets = () => {
      setBullets((prev) =>
        prev
          .map((b) => ({
            ...b,
            x: b.x + Math.cos(b.angle) * b.speed,
            y: b.y + Math.sin(b.angle) * b.speed
          }))
          .filter((b) => b.x > 0 && b.y > 0 && b.x < MAP_WIDTH && b.y < MAP_HEIGHT)
      );
    };

    const checkCollisions = () => {
      setBullets((prevBullets) => {
        const remaining = [];
        prevBullets.forEach((b) => {
          let hit = false;
          setPlayers((prevPlayers) => {
            const updated = { ...prevPlayers };
            for (let id in updated) {
              const p = updated[id];
              if (!p.alive || id === b.owner) continue;

              const dx = b.x - p.x;
              const dy = b.y - p.y;
              const dist = Math.sqrt(dx * dx + dy * dy);

              if (dist < 20) {
                hit = true;
                updated[id].health -= 20;
                if (updated[id].health <= 0) {
                  updated[id].alive = false;
                  updated[id].deaths += 1;
                  updated[b.owner].kills += 1;
                  updated[id].health = 100;
                  setTimeout(() => {
                    setPlayers((pp) => ({
                      ...pp,
                      [id]: { ...pp[id], alive: true, x: 200 + Math.random() * 800, y: 200 + Math.random() * 600 }
                    }));
                  }, 2000);
                }
              }
            }
            return updated;
          });
          if (!hit) remaining.push(b);
        });
        return remaining;
      });
    };

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const camX = me.x - canvas.width / 2;
      const camY = me.y - canvas.height / 2;

      for (let id in players) {
        const p = players[id];
        if (!p.alive) continue;
        drawPlayer(p, id === socket.id, camX, camY);
      }

      bullets.forEach((b) => drawBullet(b, camX, camY));

      updateBullets();
      checkCollisions();

      requestAnimationFrame(render);
    };

    render();
  }, [players, bullets, me, gameStats, name]);

  return (
    <div className="relative w-full h-screen bg-black">
      <canvas
        ref={canvasRef}
        width={1200}
        height={800}
        className="bg-black cursor-crosshair"
        style={{ display: "block", margin: "0 auto" }}
      />
    </div>
  );
}
