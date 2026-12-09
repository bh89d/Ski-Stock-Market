import express from "express";
import { getMarketClock } from "../controllers/marketController";
import { getGameFeed } from "../controllers/gameController";

const router = express.Router();

router.get("/clock", getMarketClock);
router.get("/feed", getGameFeed);

export default router;
