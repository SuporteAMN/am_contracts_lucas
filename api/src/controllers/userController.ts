import { Request, Response } from "express";
import { userService } from "../services/userService.js";

export const userController = {
  async create(req: Request, res: Response) {
    try {
      const { name, email, password } = req.body;

      const user = await userService.createUser({ name, email, password });

      return res.status(201).json(user);
    } catch (error: any) {
      return res.status(400).json({
        message: error.message,
      });
    }
  },

  async listUsers(req: Request, res: Response) {
    try {
      const users = await userService.listUsers();
      return res.json(users);
    } catch (error: any) {
      return res.status(400).json({
        message: error.message,
      });
    }
  },
};
