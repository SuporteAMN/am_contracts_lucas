import express from "express";
import cors from "cors";
import { userRepository } from "./repositories/userRepository.js"; // Rota de teste - remover depois.
import { userService } from "./services/userService.js";
import { authMiddleware } from "./middlewares/authMiddleware.js";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/health", (req, res) => {
  res.send("OK");
});

// Rota de teste para verificar a conexão com o banco - remover depois.
app.get("/users-test", async (req, res) => {
  const users = await userRepository.findAllPublic();
  res.json(users);
});

app.post("/users", async (req, res) => {
  const { name, email, password } = req.body;

  try {
    const user = await userService.createUser({ name, email, password });
    return res.status(201).json(user);
  } catch (error) {
    return res.status(400).json({ message: (error as Error).message });
  }
});

app.post("/login", async (req, res) => {
  const { email, password } = req.body;

  try {
    const result = await userService.login(email, password);
    return res.json(result);
  } catch (error) {
    return res.status(401).json({ message: (error as Error).message });
  }
});

app.get("/profile", authMiddleware, (req, res) => {
  return res.json({
    message: "Acesso autorizado",
    user: (req as any).user,
  });
});

const PORT = 3000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
