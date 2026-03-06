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

const PORT = 3000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
