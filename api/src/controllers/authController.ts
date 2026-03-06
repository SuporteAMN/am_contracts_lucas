import { Request, Response } from "express";
import { userService } from "../services/userService.js";

export const authController = {
  async login(req: Request, res: Response) {
    const { email, password } = req.body;
    try {
      const result = await userService.login(email, password);
      return res.json(result);
    } catch (error) {
      return res.status(401).json({ message: (error as Error).message });
    }
  },

  async getProfile(req: Request, res: Response) {
    return res.json({
      message: "Acesso autorizado",
      user: (req as any).user,
    });
  },
};
