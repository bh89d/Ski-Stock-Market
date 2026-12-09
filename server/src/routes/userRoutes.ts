import express from "express";
import { tokenVerification } from "../middlewares/authMiddleware";
import { getUserDetails } from "../controllers/userController";
import { getDashboard, updatePreferences } from "../controllers/gameController";

const Router = express.Router();

Router.get("/me", tokenVerification, getUserDetails);
Router.get("/dashboard", tokenVerification, getDashboard);
Router.patch("/preferences", tokenVerification, updatePreferences);

export default Router;
