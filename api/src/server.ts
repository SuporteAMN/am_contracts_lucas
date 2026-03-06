import express from "express";
import cors from "cors";
import { userRepository } from "./repositories/userRepository.js";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/health", (req, res) => {
  res.send("OK");
});

app.get("/users-test", async (req, res) => {
  const users = await userRepository.findAll();
  res.json(users);
});

app.post("/users", async (req, res) => {
  const { name, email, password } = req.body;

  const existingUser = await userRepository.findByEmail(email);

  if (existingUser) {
    return res.status(409).json({ message: "E-mail já cadastrado" });
  }

  const user = await userRepository.create({
    name,
    email,
    passwordHash: password,
  });

  return res.status(201).json(user);
});

const PORT = 3000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
